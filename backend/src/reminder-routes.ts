import express,{Router} from "express";
import {createHmac,timingSafeEqual} from "node:crypto";
import type {PrismaClient} from "@prisma/client";
import {configuration,qrType,retryReminder} from "./reminders.ts";
import {uuid} from "./validation.ts";

export function reminderSettings(db:PrismaClient) {
  const router=Router();
  router.get("/reminders",async(_req,res)=>{
    const gymId=res.locals.user.gymId;
    const settings=await db.reminderSettings.findUnique({where:{gymId}});
    const rows=await db.reminder.findMany({where:{gymId},orderBy:{updatedAt:"desc"},take:50,include:{member:{select:{name:true}}}});
    res.json({enabled:settings?.enabled??false,qr:settings?.qr??null,configured:!!configuration(),rows});
  });
  router.put("/reminders",async(req,res)=>{
    const gymId=res.locals.user.gymId;
    const {qr,enabled}=req.body??{};
    if(typeof enabled!=="boolean" || (qr!==undefined && (typeof qr!=="string" ||
      qr.length>1400000 || !qrType(Buffer.from(qr,"base64"))))) return void res.status(400).json({error:"Choose a PNG or JPEG under 1 MB."});
    const saved=await db.reminderSettings.findUnique({where:{gymId},select:{qr:true}});
    if(enabled && !qr && !saved?.qr) return void res.status(400).json({error:"Upload a Scan to pay QR first."});
    await db.reminderSettings.upsert({where:{gymId},create:{gymId,qr,enabled},update:{qr,enabled}});
    res.json({saved:true});
  });
  router.patch("/members/:id/whatsapp",async(req,res)=>{
    if(!uuid.test(req.params.id)||typeof req.body?.optedIn!=="boolean") return void res.status(400).json({error:"Invalid consent."});
    const optedIn=req.body.optedIn;
    await db.member.update({where:{gymId_id:{gymId:res.locals.user.gymId,id:req.params.id}},data:{
      consent:{upsert:{create:{optedIn},update:{optedIn,recordedAt:new Date()}}}
    }});
    res.json({optedIn});
  });
  return router;
}
export function adminReminders(db:PrismaClient) {
  const router=Router();
  router.get("/",async(_req,res)=>res.json(await db.reminder.findMany({
    where:{state:{in:["FAILED","UNKNOWN"]}},take:100,orderBy:{updatedAt:"desc"},
    include:{member:{select:{name:true,gym:{select:{name:true}}}}}
  })));
  router.post("/:id/retry",async(req,res)=>{
    if(!uuid.test(req.params.id)||!await retryReminder(db,req.params.id)) return void res.status(409).json({error:"Retry unavailable. Check configuration, status and attempt limit."});
    res.json({checked:true});
  });
  return router;
}

export function whatsappWebhook(db:PrismaClient) {
  const router=Router();
  router.get("/",(req,res)=>{
    if(!process.env.WHATSAPP_VERIFY_TOKEN || req.query["hub.mode"]!=="subscribe" ||
      req.query["hub.verify_token"]!==process.env.WHATSAPP_VERIFY_TOKEN || typeof req.query["hub.challenge"]!=="string") return void res.sendStatus(403);
    res.type("text").send(req.query["hub.challenge"]);
  });
  router.post("/",express.raw({type:"application/json",limit:"1mb"}),async(req,res)=>{
    const secret=process.env.WHATSAPP_APP_SECRET;
    if(!secret || !Buffer.isBuffer(req.body)) return void res.sendStatus(403);
    const expected=Buffer.from("sha256="+createHmac("sha256",secret).update(req.body).digest("hex"));
    const signature=Buffer.from(req.get("x-hub-signature-256")??"");
    if(signature.length!==expected.length || !timingSafeEqual(signature,expected)) return void res.sendStatus(403);
    let payload;
    try{payload=JSON.parse(req.body.toString())}catch{return void res.sendStatus(400);}
    for(const entry of payload.entry??[]) for(const change of entry.changes??[]) {
      if(change.value?.metadata?.phone_number_id!==process.env.WHATSAPP_PHONE_NUMBER_ID) continue;
      for(const status of change.value.statuses??[]) {
        if(typeof status.id!=="string" || !["sent","delivered","read","failed"].includes(status.status)) continue;
        const [id,n]=String(status.biz_opaque_callback_data??"").split(".");
        const key=uuid.test(id)&&Number.isSafeInteger(Number(n))?{id,attempts:Number(n)}:{providerId:status.id};
        const state=status.status==="failed"?"FAILED":status.status==="sent"?"ACCEPTED":"DELIVERED";
        await db.reminder.updateMany({where:{...key,state:{in:["SENDING","UNKNOWN","ACCEPTED"]}},data:{
          providerId:status.id,state,reason:state==="FAILED"?"Meta delivery failure (code "+(Number(status.errors?.[0]?.code)||"unknown")+").":null
        }});
      }
    }
    res.sendStatus(200);
  });
  return router;
}
