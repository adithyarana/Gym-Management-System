import {transfers} from "./transfers.ts";
import { ownerTrials } from "./trials.ts";
import { Router } from "express";
import { Prisma, type PrismaClient } from "@prisma/client";

import { uuid, text, feeValid, validDay } from "./validation.ts";
import { paymentRoutes } from "./payments.ts";
const details = { consent:true, membership: { include: { plan: true } } };

export function memberRoutes(db: PrismaClient) {
  const router = Router();
  router.param("id", (_req,res,next,id) => {
    if (!uuid.test(id)) return void res.status(404).json({ error: "Record not found." });
    next();
  });
  router.use(transfers(db));
  router.use(ownerTrials(db));
  router.use(paymentRoutes(db));
  router.get("/plans", async (_req,res) => {
    res.json(await db.membershipPlan.findMany({ where: { gymId: res.locals.user.gymId }, orderBy: { months:"asc" } }));
  });
  router.post("/plans", savePlan);
  router.put("/plans/:id", savePlan);
  async function savePlan(req: import("express").Request, res: import("express").Response) {
    const gymId = res.locals.user.gymId;
    const name = text(req.body?.name);
    const months = Number(req.body?.months);
    const fee = req.body?.fee;
    if (!name || name.length > 80 || !Number.isInteger(months) || months < 1 || months > 120 || !feeValid(fee)) {
      return void res.status(400).json({ error: "Enter a plan name, duration (1–120 months) and valid fee." });
    }
    const data = { name, months, fee: String(fee) };
    const id = req.params.id as string | undefined;
    const plan = id ? await db.membershipPlan.update({where:{gymId_id:{gymId,id}},data})
      : await db.membershipPlan.create({data:{...data,gymId}});
    res.status(id ? 200 : 201).json(plan);
  }
  router.get("/members", async (_req,res) => {
    res.json(await db.member.findMany({where:{gymId:res.locals.user.gymId,membership:{isNot:null}},include:details,orderBy:{name:"asc"}}));
  });
  router.get("/members/:id", async (req,res) => {
    res.json(await db.member.findUniqueOrThrow({where:{gymId_id:{gymId:res.locals.user.gymId,id:req.params.id},membership:{isNot:null}},include:details}));
  });
  router.patch("/members/:id", async (req,res) => {
    if (typeof req.body?.active !== "boolean") return void res.status(400).json({error:"Choose an account status."});
    res.json(await db.member.update({where:{gymId_id:{gymId:res.locals.user.gymId,id:req.params.id},membership:{isNot:null}},data:{active:req.body.active},include:details}));
  });
  router.post("/members", saveMember);
  router.put("/members/:id", saveMember);
  async function saveMember(req: import("express").Request,res: import("express").Response) {
    const gymId = res.locals.user.gymId;
    const id = req.params.id as string | undefined;
    const name = text(req.body?.name);
    const mobile = text(req.body?.mobile).replace(/[\s()-]/g,"").replace(/^(\+91|91|0)(?=\d{10}$)/,"");
    const {planId, fee, joined, due} = req.body ?? {};
    if (!name || name.length > 100 || !/^[6-9]\d{9}$/.test(mobile) || typeof planId !== "string" || !uuid.test(planId) ||
      !feeValid(fee) || !validDay(joined) || !validDay(due) || due < joined) {
      return void res.status(400).json({error:"Check the name, Indian mobile number, plan, fee and dates. Renewal must be on or after joining."});
    }
    const member = await db.$transaction(async tx => {
      await tx.membershipPlan.findUniqueOrThrow({where:{gymId_id:{gymId,id:planId}}});
      const row = id ? await tx.member.update({where:{gymId_id:{gymId,id},membership:{isNot:null}},data:{name,mobile}})
        : await tx.member.create({data:{gymId,name,mobile}});
      if (id) {
        const latest = await tx.payment.findFirst({where:{gymId,memberId:id},orderBy:{renewal:"desc"}});
        const current = await tx.membership.findUnique({where:{memberId:id}});
        if ((latest && new Date(due) <= latest.renewal) ||
            (req.body.expectedDue && current?.due.toISOString().slice(0,10) !== req.body.expectedDue)) {
          throw Object.assign(new Error("The renewal date has changed. Reopen the member before editing."),{status:409});
        }
      }
      const terms = {planId,fee:String(fee),joined:new Date(joined),due:new Date(due)};
      await tx.membership.upsert({where:{gymId_memberId:{gymId,memberId:row.id}},create:{gymId,memberId:row.id,...terms},update:terms});
      return tx.member.findUniqueOrThrow({where:{gymId_id:{gymId,id:row.id}},include:details});
    });
    res.status(id ? 200 : 201).json(member);
  }
  const errors: import("express").ErrorRequestHandler = (error,req,res,next) => {
    if (error.status === 409) return void res.status(409).json({error:error.message});
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return void res.status(409).json({error:req.path.startsWith("/plans") ? "This plan name already exists." : "This mobile number already belongs to a member in your gym."});
      if (error.code === "P2025") return void res.status(404).json({error:"Record not found in your gym."});
    }
    next(error);
  };
  router.use(errors);
  return router;
}
