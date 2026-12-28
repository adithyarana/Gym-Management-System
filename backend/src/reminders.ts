import {subscriptionAccess} from "./subscriptions.ts";
import cron from "node-cron";
import { Prisma, type PrismaClient, type Reminder, type ReminderKind } from "@prisma/client";

export function configuration(env = process.env) {
  if (env.WHATSAPP_ENABLED !== "true") return null;
  const { WHATSAPP_ACCESS_TOKEN:token, WHATSAPP_PHONE_NUMBER_ID:phone, WHATSAPP_GRAPH_VERSION:version,
    WHATSAPP_TRIAL_TEMPLATE:trial, WHATSAPP_RENEWAL_TEMPLATE:renewal, WHATSAPP_LANGUAGE:language }=env;
  if (!token || !phone || !/^\d+$/.test(phone) || !version || !/^v\d+\.\d+$/.test(version) ||
      !trial || !renewal || !language || !env.WHATSAPP_APP_SECRET || !env.WHATSAPP_VERIFY_TOKEN) return null;
  return { token, base:`https://graph.facebook.com/${version}/${phone}`, trial, renewal, language };
}
type Config=NonNullable<ReturnType<typeof configuration>>;
export function eventDay(kind:ReminderKind,now=new Date()) {
  const date=new Date(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(now));
  date.setUTCDate(date.getUTCDate()+(kind==="TRIAL"?-1:2));
  return date;
}
function eligible(kind:ReminderKind, eventDate:Date,now:Date):Prisma.MemberWhereInput {
  return {active:true, gym:{...subscriptionAccess(now),reminderSettings:{enabled:true}}, consent:{optedIn:true},
    ...(kind==="TRIAL" ? {trial:{end:eventDate,convertedAt:null},membership:null,payments:{none:{}}}
      : {membership:{due:eventDate},payments:{none:{renewal:eventDate}}})};
}
export function qrType(data:Buffer) {
  if (data.subarray(0,8).equals(Buffer.from("89504e470d0a1a0a","hex"))) return "image/png";
  if (data.subarray(0,3).equals(Buffer.from([255,216,255]))) return "image/jpeg";
  return null;
}

// A timeout after submitting a message is ambiguous. Reserve the event and never automatically replay it.
async function dispatch(db:PrismaClient,log:Reminder,cfg:Config,send:typeof fetch,now:()=>Date) {
  const finish=(state:"SKIPPED"|"FAILED"|"UNKNOWN",reason:string)=>db.reminder.updateMany({
    where:{id:log.id,state:"SENDING",attempts:log.attempts},data:{state,reason}
  });
  const lookup=()=>db.member.findFirst({where:{id:log.memberId,gymId:log.gymId,...eligible(log.kind,log.eventDate,now())},
    include:{membership:true,gym:{include:{reminderSettings:true}}}});
  const current=()=>eventDay(log.kind,now()).getTime()===log.eventDate.getTime();
  let member=await lookup();
  if (!member || !current()) return finish("SKIPPED","No longer eligible.");
  const headers={Authorization:"Bearer "+cfg.token};
  const qr=member.gym.reminderSettings?.qr;
  if(!qr) return finish("FAILED","Upload the gym’s payment QR.");
  let mediaId:string;
  try {
    const bytes=Buffer.from(qr,"base64");
    const mime=qrType(bytes);
    if(!mime) return finish("FAILED","Invalid gym QR image.");
    const form=new FormData();
    form.set("messaging_product","whatsapp");
    form.set("type",mime);
    form.set("file",new Blob([bytes],{type:mime}),mime==="image/png"?"payment.png":"payment.jpg");
    const response=await send(cfg.base+"/media",{method:"POST",headers,body:form,signal:AbortSignal.timeout(15000)});
    const data=await response.json();
    if(!response.ok || !data.id) return finish("FAILED","QR upload rejected (HTTP "+response.status+").");
    mediaId=data.id;
  } catch {return finish("FAILED","QR upload failed before message submission.");}
  member=await lookup();
  if(!member || !current() || member.gym.reminderSettings?.qr!==qr) return finish("SKIPPED","Eligibility or QR changed.");
  const values=[member.name,member.gym.name];
  if(log.kind==="RENEWAL" && member.membership) values.push("₹"+member.membership.fee.toString(),
    log.eventDate.toLocaleDateString("en-IN",{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"}));
  let providerId:string;
  try {
    const response=await send(cfg.base+"/messages",{method:"POST",headers:{...headers,"Content-Type":"application/json"},
      body:JSON.stringify({messaging_product:"whatsapp",to:"91"+member.mobile,type:"template",
        biz_opaque_callback_data:log.id+"."+log.attempts,
        template:{name:log.kind==="TRIAL"?cfg.trial:cfg.renewal,language:{code:cfg.language},components:[
          {type:"header",parameters:[{type:"image",image:{id:mediaId}}]},
          {type:"body",parameters:values.map(text=>({type:"text",text}))}
        ]}}),signal:AbortSignal.timeout(15000)});
    const data=await response.json();
    if(!response.ok) return finish(response.status>=500||response.status===408?"UNKNOWN":"FAILED",
      "Meta rejected submission (HTTP "+response.status+", code "+(Number(data.error?.code)||"unknown")+").");
    providerId=data.messages?.[0]?.id;
    if(!providerId) return finish("UNKNOWN","No message ID returned.");
  }catch{return finish("UNKNOWN","Submission outcome unknown. Check Meta before further action.");}
  await db.reminder.updateMany({where:{id:log.id,state:"SENDING",attempts:log.attempts},data:{state:"ACCEPTED",providerId}});
}

export async function runReminders(db:PrismaClient,cfg=configuration(),send=fetch,now=()=>new Date()) {
  if(!cfg) return;
  await db.reminder.updateMany({where:{state:"SENDING",updatedAt:{lt:new Date(now().getTime()-3600000)}},
    data:{state:"UNKNOWN",reason:"Processing interrupted. Check Meta for delivery."}});
  for(const kind of ["TRIAL","RENEWAL"] as const) {
    const eventDate=eventDay(kind,now());
    const members=await db.member.findMany({where:eligible(kind,eventDate,now()),select:{id:true,gymId:true}});
    for(const member of members) {
      let log:Reminder;
      try {log=await db.reminder.create({data:{kind,eventDate,memberId:member.id,gymId:member.gymId}});}
      catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError && e.code==="P2002") continue;throw e;}
      await dispatch(db,log,cfg,send,now);
    }
  }
}
export async function retryReminder(db:PrismaClient,id:string) {
  const cfg=configuration();
  if(!cfg) return false;
  const row=await db.reminder.updateManyAndReturn({where:{id,state:"FAILED",attempts:{lt:3}},
    data:{state:"SENDING",reason:null,providerId:null,attempts:{increment:1}}});
  if(!row[0]) return false;
  await dispatch(db,row[0],cfg,fetch,()=>new Date());
  return true;
}
export function reminderCron(db:PrismaClient) {
  return cron.schedule("0 9 * * *",async()=>{
    try{await runReminders(db)}catch{console.error("Daily WhatsApp reminder run failed.");}
  },{timezone:"Asia/Kolkata",noOverlap:true});
}
