import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {once} from "node:events";
import {PrismaClient} from "@prisma/client";
import {eventDay,runReminders,configuration} from "../src/reminders.ts";
import {createApp} from "../src/app.ts";
import {whatsappWebhook} from "../src/reminder-routes.ts";

test("India calendar day drives the trial and renewal windows",()=>{
  const now=new Date("2026-12-11T18:30:00Z");
  assert.equal(eventDay("TRIAL",now).toISOString().slice(0,10),"2026-12-11");
  assert.equal(eventDay("RENEWAL",now).toISOString().slice(0,10),"2026-12-14");
  assert.equal(configuration({WHATSAPP_ENABLED:"false"}),null);
});

test("reminder reservations, QR templates, opt-out and delivery callbacks",{
  skip:!process.env.REMINDER_TEST_DATABASE_URL
},async t=>{
  const db=new PrismaClient({datasourceUrl:process.env.REMINDER_TEST_DATABASE_URL});
  // Run this whole-database job only in the dedicated disposable test schema.
  assert.match(new URL(process.env.REMINDER_TEST_DATABASE_URL!).searchParams.get("schema")??"",/^reminder_test_[a-z0-9]+$/);
  const qr="iVBORw0KGgo=";
  const gym=await db.gym.create({data:{name:"Example gym",reminderSettings:{create:{enabled:true,qr}},
    plans:{create:{name:"Monthly",months:1,fee:1000}}},include:{plans:true}});
  t.after(async()=>{await db.membership.deleteMany({where:{gymId:gym.id}});await db.gym.delete({where:{id:gym.id}});await db.$disconnect()});
  const now=()=>new Date("2026-12-12T04:00:00Z");
  for(let i=0;i<6;i++){
    const member=await db.member.create({data:{gymId:gym.id,name:"Member "+i,mobile:"987654320"+i,
      consent:{create:{optedIn:i!==2}},active:i!==4}});
    if(i===0 || i===5) await db.trial.create({data:{memberId:member.id,start:new Date("2026-12-10"),end:new Date("2026-12-11"),convertedAt:i===5?now():null}});
    else await db.membership.create({data:{gymId:gym.id,memberId:member.id,planId:gym.plans[0].id,
      fee:1000,joined:now(),due:new Date(i===3?"2026-12-15":"2026-12-14")}});
  }
  const cfg={base:"https://example.invalid",token:"fake",trial:"trial_name",renewal:"renewal_name",language:"en"};
  const messages:any[]=[];
  const fake:typeof fetch=async(url,options)=>{
    if(String(url).endsWith("/media")){
      assert(options?.body instanceof FormData);
      return Response.json({id:"qr-id"});
    }
    const data=JSON.parse(String(options?.body));
    messages.push(data);
    if(data.to.endsWith("1")) throw new Error("connection lost");
    return Response.json({messages:[{id:"wa-test"}]});
  };
  await Promise.all([runReminders(db,cfg,fake,now),runReminders(db,cfg,fake,now)]);
  await runReminders(db,cfg,fake,now);
  assert.equal(messages.length,2);
  assert.deepEqual(messages.map(m=>m.template.name).sort(),["renewal_name","trial_name"]);
  assert(messages.every(m=>m.template.components[0].parameters[0].image.id==="qr-id"));
  assert.equal(await db.reminder.count({where:{state:"UNKNOWN"}}),1);

  process.env.WHATSAPP_PHONE_NUMBER_ID="123";
  process.env.WHATSAPP_APP_SECRET="test-only";
  const app=createApp(async()=>{},undefined,whatsappWebhook(db)).listen(0,"127.0.0.1");
  t.after(()=>app.close());await once(app,"listening");
  const address=app.address();assert(address && typeof address!=="string");
  const url="http://127.0.0.1:"+address.port+"/api/whatsapp/webhook";
  const body=JSON.stringify({entry:[{changes:[{value:{metadata:{phone_number_id:"123"},statuses:[{id:"wa-test",status:"delivered"}]}}]}]});
  const signature="sha256="+createHmac("sha256","test-only").update(body).digest("hex");
  for(const [sig,status] of [["bad",403],[signature,200]] as const){
    assert.equal((await fetch(url,{method:"POST",body,headers:{"content-type":"application/json","x-hub-signature-256":sig}})).status,status);
  }
  assert.equal(await db.reminder.count({where:{state:"DELIVERED"}}),1);
});
