import {subscriptionAccess} from "./subscriptions.ts";
import { Router } from "express";
import { Prisma, type PrismaClient } from "@prisma/client";
import { rateLimit } from "express-rate-limit";
import { feeValid, text, uuid, validDay } from "./validation.ts";

const today = () => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date());
export function trialDates(start:string, days:number) {
  const last = new Date(start);
  last.setUTCDate(last.getUTCDate()+days-1);
  return {start,end:last.toISOString().slice(0,10)};
}

export function publicJoin(db:PrismaClient) {
  const router=Router();
  router.post("/:code", rateLimit({windowMs:60000,limit:30,message:{error:"Please try again in a minute."}}));
  router.route("/:code").get(join).post(join);
  async function join(req:import("express").Request,res:import("express").Response) {
    const code=String(req.params.code);
    const gym=uuid.test(code) && await db.gym.findFirst({
      where:{...subscriptionAccess(),joinCode:code}, select:{id:true,name:true,settings:true}
    });
    if(!gym) return void res.status(404).json({error:"Registration unavailable."});
    const dates=trialDates(today(),gym.settings?.trialDays??2);
    if(req.method==="GET") return void res.json({name:gym.name,...dates});
    const name=text(req.body?.name);
    const mobile=text(req.body?.mobile).replace(/[\s()-]/g,"").replace(/^(\+91|91|0)(?=\d{10}$)/,"");
    const optedIn=req.body?.optedIn??false;
    if(!name || name.length>100 || !/^[6-9]\d{9}$/.test(mobile) || typeof optedIn!=="boolean")
      return void res.status(400).json({error:"Enter your name and a valid Indian mobile number."});
    if(req.body.start!==dates.start || req.body.end!==dates.end)
      return void res.status(409).json({error:"Trial dates changed. Refresh to check your dates."});
    try {
      await db.member.create({data:{name,mobile,gymId:gym.id,
        trial:{create:{start:new Date(dates.start),end:new Date(dates.end)}},
        consent:{create:{optedIn}}
      }});
      res.status(201).json(dates);
    } catch(error) {
      if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2002")
        return void res.status(409).json({error:"This number is already registered. Please speak to reception."});
      throw error;
    }
  }
  return router;
}

export function ownerTrials(db:PrismaClient) {
  const router=Router();
  router.get("/trials",async (_req,res)=>{
    res.json(await db.trial.findMany({
      where:{member:{gymId:res.locals.user.gymId}},
      include:{member:{select:{name:true,mobile:true,consent:true}}},
      orderBy:{end:"desc"}
    }));
  });
  router.put("/trial-days",async(req,res)=>{
    const gymId=res.locals.user.gymId;
    const trialDays=req.body?.trialDays;
    if(!Number.isInteger(trialDays)||trialDays<1||trialDays>365)
      return void res.status(400).json({error:"Choose 1 to 365 free days."});
    res.json(await db.gymSettings.upsert({where:{gymId},create:{gymId,trialDays},update:{trialDays}}));
  });
  router.post("/trials/:id/convert",async(req,res)=>{
    const gymId=res.locals.user.gymId;
    const memberId=req.params.id;
    const {planId,amount,method,nextDue,paidOn}=req.body??{};
    if(!uuid.test(memberId)||typeof planId!=="string"||!uuid.test(planId)||!feeValid(amount)||Number(amount)<=0||
       !["UPI","CASH"].includes(method)||!validDay(nextDue)||paidOn!==today()||nextDue<=paidOn)
      return void res.status(400).json({error:"Check the plan, amount and dates. Payment must be recorded today."});
    const receipt=await db.$transaction(async tx=>{
      const plan=await tx.membershipPlan.findUniqueOrThrow({where:{gymId_id:{gymId,id:planId}}});
      const trial=await tx.trial.findFirstOrThrow({where:{memberId,member:{gymId}}});
      const changed=await tx.trial.updateMany({where:{memberId,convertedAt:null},data:{convertedAt:new Date()}});
      if(!changed.count) return null;
      await tx.membership.create({data:{gymId,memberId,planId,fee:String(amount),joined:trial.start,due:new Date(nextDue)}});
      return tx.payment.create({data:{gymId,memberId,amount:String(amount),method,paidOn:new Date(paidOn),
        renewal:new Date(paidOn),nextDue:new Date(nextDue),planName:plan.name}});
    });
    if(!receipt) return void res.status(409).json({error:"Already converted. Check payment history."});
    res.status(201).json(receipt);
  });
  return router;
}
