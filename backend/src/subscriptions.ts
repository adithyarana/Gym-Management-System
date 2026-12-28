import { Router } from "express";
import { Prisma, type PrismaClient } from "@prisma/client";
import { feeValid, uuid, validDay } from "./validation.ts";

export const indiaDate = (now = new Date()) =>
  new Date(new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata"}).format(now));

export function subscriptionAccess(now = new Date()): Prisma.GymWhereInput {
  const date = indiaDate(now);
  return {active:true, OR:[{subscription:null}, {subscription:{startsOn:{lte:date}, endsOn:{gte:date}}}]};
}
export function withinSubscription(period: {startsOn:Date; endsOn:Date} | null) {
  const today = indiaDate();
  return !period || (period.startsOn <= today && period.endsOn >= today);
}

export function subscriptionRoutes(db:PrismaClient) {
  const router=Router();
  router.param("id",(_req,res,next,id)=>{
    if(!uuid.test(id)) return void res.status(404).json({error:"Gym not found."});
    next();
  });
  router.get("/overview",async(_req,res)=>{
    const month=indiaDate();
    month.setUTCDate(1);
    const end=new Date(month);end.setUTCMonth(end.getUTCMonth()+1);
    const [income,usage,members]=await Promise.all([
      db.subscriptionPayment.aggregate({where:{paidOn:{gte:month,lt:end}},_sum:{amount:true}}),
      db.reminder.groupBy({by:["gymId","state"],_count:true,_sum:{attempts:true}}),
      db.membership.groupBy({by:["gymId"],where:{member:{active:true}},_count:true})
    ]);
    res.json({received:income._sum.amount??"0",usage,members});
  });
  router.get("/:id",async(req,res)=>{
    const gym=await db.gym.findUnique({where:{id:req.params.id},select:{
      id:true,name:true,active:true,users:{select:{email:true}},subscription:true,
      subscriptionPayments:{orderBy:[{paidOn:"desc"},{createdAt:"desc"}]}
    }});
    if(!gym)return void res.status(404).json({error:"Gym not found."});
    res.json(gym);
  });

  router.put("/:id",async(req,res)=>{
    const gymId=req.params.id;
    const {startsOn,endsOn,revision}=req.body??{};
    if(!validDay(startsOn)||!validDay(endsOn)||endsOn<startsOn||!Number.isInteger(revision)||revision<0)
      return void res.status(400).json({error:"Choose valid subscription dates."});
    const result=await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT gym_id FROM gyms WHERE gym_id=${gymId}::uuid FOR UPDATE`;
      if(!await tx.gym.findUnique({where:{id:gymId}})) return 404;
      const current=await tx.gymSubscription.findUnique({where:{gymId}});
      if((current?.revision??0)!==revision) return 409;
      const dates={startsOn:new Date(startsOn),endsOn:new Date(endsOn)};
      await tx.gymSubscription.upsert({where:{gymId},create:{gymId,...dates},update:{...dates,revision:{increment:1}}});
      if(!withinSubscription(dates))await tx.session.deleteMany({where:{user:{gymId}}});
      return 200;
    });
    res.status(result).json(result===200?{saved:true}:{error:result===404?"Gym not found.":"Subscription changed. Refresh and review the dates."});
  });

  router.post("/:id/payments",async(req,res)=>{
    const gymId=req.params.id;
    const {requestId,revision,amount,method,paidOn,periodStart,periodEnd,reference=""}=req.body??{};
    if(typeof requestId!=="string"||!uuid.test(requestId)||!Number.isInteger(revision)||revision<0||
      !feeValid(amount)||Number(amount)<=0||!["CASH","UPI"].includes(method)||!validDay(paidOn)||
      paidOn>indiaDate().toISOString().slice(0,10)||!validDay(periodStart)||!validDay(periodEnd)||periodEnd<periodStart||
      typeof reference!=="string"||reference.length>120)
      return void res.status(400).json({error:"Check the amount, payment method, payment date and coverage dates."});
    const start=new Date(periodStart),end=new Date(periodEnd);
    const result=await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT gym_id FROM gyms WHERE gym_id=${gymId}::uuid FOR UPDATE`;
      const gym=await tx.gym.findUnique({where:{id:gymId},include:{subscription:true}});
      if(!gym)return {status:404,body:{error:"Gym not found."}};
      const prior=await tx.subscriptionPayment.findUnique({where:{gymId_requestId:{gymId,requestId}}});
      if(prior){
        const same=prior.amount.equals(String(amount))&&prior.method===method&&+prior.periodStart===+start&&+prior.periodEnd===+end&&
          +prior.paidOn===+new Date(paidOn)&&prior.reference===(reference.trim()||null);
        return same?{status:200,body:prior}:{status:409,body:{error:"Payment already saved with different details."}};
      }
      const sub=gym.subscription;
      if((sub?.revision??0)!==revision)return {status:409,body:{error:"Subscription changed. Refresh before recording this payment."}};
      const overlap=await tx.subscriptionPayment.findFirst({where:{gymId,periodStart:{lte:end},periodEnd:{gte:start}}});
      if(overlap)return {status:409,body:{error:"A payment already covers some of these dates."}};
      const next=sub?new Date(+sub.endsOn+86400000):null;
      if(sub && next && start>next && sub.endsOn>=indiaDate())
        return {status:400,body:{error:"Start the renewal the day after the current period ends to keep coverage continuous."}};
      const continuous=sub && next && start<=next && end>=new Date(+sub.startsOn-86400000);
      if(sub && !continuous && end<sub.startsOn)return {status:400,body:{error:"Choose the current or next subscription period."}};
      const dates={startsOn:continuous && sub.startsOn<start?sub.startsOn:start,endsOn:continuous && sub.endsOn>end?sub.endsOn:end};
      const receipt=await tx.subscriptionPayment.create({data:{gymId,requestId,amount:String(amount),method,paidOn:new Date(paidOn),
        periodStart:start,periodEnd:end,reference:reference.trim()||null,recordedBy:res.locals.user.id}});
      await tx.gymSubscription.upsert({where:{gymId},create:{gymId,...dates},update:{...dates,revision:{increment:1}}});
      return {status:201,body:receipt};
    });
    res.status(result.status).json(result.body);
  });
  return router;
}
