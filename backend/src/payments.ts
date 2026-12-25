import { Router } from "express";
import { type PrismaClient } from "@prisma/client";
import { feeValid, uuid, validDay } from "./validation.ts";

const include = { member: { select: { name:true } } };
export function paymentRoutes(db:PrismaClient) {
  const router=Router();
  router.get("/payments", async (req,res)=>{
    const memberId=req.query.memberId;
    if (memberId !== undefined && (typeof memberId !== "string" || !uuid.test(memberId))) {
      return void res.status(400).json({error:"Choose a member from your gym."});
    }
    res.json(await db.payment.findMany({
      where:{gymId:res.locals.user.gymId,memberId},include,orderBy:[{paidOn:"desc"},{createdAt:"desc"}]
    }));
  });
  router.post("/members/:id/payments", async(req,res)=>{
    const gymId=res.locals.user.gymId;
    const memberId=req.params.id;
    const {amount,method,paidOn,renewal,nextDue,reference=""}=req.body??{};
    const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date());
    if (!feeValid(amount) || Number(amount)<=0 || !["CASH","UPI"].includes(method)) {
      return void res.status(400).json({error:"Enter the amount received and choose Cash or UPI."});
    }
    if (!validDay(paidOn) || paidOn>today || !validDay(renewal) || !validDay(nextDue) || nextDue<=renewal || nextDue<=paidOn) {
      return void res.status(400).json({error:"Check the dates. The next fee must be due after both the current renewal and the payment date."});
    }
    if(typeof reference!=="string" || reference.length>120) return void res.status(400).json({error:"Keep the reference under 121 characters."});
    const note=reference.trim()||null;
    const result=await db.$transaction(async tx=>{
      // Serialize confirmations with other confirmations and member edits.
      await tx.$queryRaw`SELECT id FROM members WHERE id=${memberId}::uuid AND gym_id=${gymId}::uuid FOR UPDATE`;
      const row=await tx.member.findUniqueOrThrow({where:{gymId_id:{gymId,id:memberId}},include:{membership:{include:{plan:true}}}});
      const previous=await tx.payment.findUnique({where:{gymId_memberId_renewal:{gymId,memberId,renewal:new Date(renewal)}},include});
      if(previous){
        const same=previous.amount.equals(String(amount)) && previous.method===method && previous.reference===note &&
          previous.nextDue.toISOString().startsWith(nextDue) && previous.paidOn.toISOString().startsWith(paidOn);
        if(same) return {status:200,body:previous};
        return {status:409,body:{error:"This renewal already has a payment. Check the member’s payment history."}};
      }
      const terms=row.membership;
      if(!row.active || !terms || !terms.due.toISOString().startsWith(renewal)) {
        return {status:409,body:{error:"The membership has changed. Reopen the member to check their current renewal."}};
      }
      if(paidOn<terms.joined.toISOString().slice(0,10)) return {status:400,body:{error:"Payment date must be on or after the joining date."}};
      const receipt=await tx.payment.create({data:{gymId,memberId,amount:String(amount),method,planName:terms.plan.name,reference:note,
        paidOn:new Date(paidOn),renewal:new Date(renewal),nextDue:new Date(nextDue)},include});
      await tx.membership.update({where:{gymId_memberId:{gymId,memberId}},data:{due:new Date(nextDue)}});
      return {status:201,body:receipt};
    });
    res.status(result.status).json(result.body);
  });
  return router;
}
