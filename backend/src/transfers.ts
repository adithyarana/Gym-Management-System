import {Router,type Response} from "express";
import ExcelJS from "exceljs";
import {createHash,randomUUID} from "node:crypto";
import {Prisma,type PrismaClient} from "@prisma/client";
import {headers,ImportError,readSheet,reviewRows,sheet} from "./spreadsheets.ts";

async function download(res:Response,book:ExcelJS.Workbook,name:string){
  res.attachment(name+".xlsx").send(Buffer.from(await book.xlsx.writeBuffer()));
}
export function transfers(db:PrismaClient){
  const router=Router();
  router.get("/import/template",async(_req,res)=>{
    const book=new ExcelJS.Workbook();
    const ws=sheet(book,"Members",headers);
    ws.getColumn(2).numFmt="@";
    ws.getColumn(5).numFmt="yyyy-mm-dd";ws.getColumn(6).numFmt="yyyy-mm-dd";
    const guide=sheet(book,"Instructions",["Column","How to fill it"]);
    guide.getColumn(2).width=75;
    for(const pair of [["Name","Full member name"],["Mobile","Indian mobile number"],["Plan","Use a plan from the list below"],["Fee","Membership fee in rupees, without currency symbols"],["Joining Date","YYYY-MM-DD or an Excel date"],["Next Due Date","YYYY-MM-DD or an Excel date"]])guide.addRow(pair);
    guide.addRow([]);guide.addRow(["Available plans","Default fee (INR)"]);
    for(const p of await db.membershipPlan.findMany({where:{gymId:res.locals.user.gymId},orderBy:{name:"asc"}}))guide.addRow([p.name,Number(p.fee)]);
    await download(res,book,"gym-member-template");
  });
  router.post("/import/:action",async(req,res)=>{
    const gymId=res.locals.user.gymId;
    const action=req.params.action;
    if(action!=="preview"&&action!=="confirm")return void res.sendStatus(404);
    try{
      const lines=await readSheet(req.body?.format,req.body?.file);
      const [plans,registered]=await Promise.all([
        db.membershipPlan.findMany({where:{gymId},select:{id:true,name:true}}),
        db.member.findMany({where:{gymId},select:{mobile:true}})
      ]);
      const rows=reviewRows(lines,plans,new Set(registered.map(m=>m.mobile)));
      const valid=rows.filter(r=>!r.errors.length);
      const version=createHash("sha256").update(JSON.stringify([gymId,rows])).digest("hex");
      if(action==="preview")return void res.json({rows,version,valid:valid.length});
      if(req.body.version!==version) return void res.status(409).json({error:"The file or gym records changed. Preview again before importing."});
      if(!valid.length)return void res.status(400).json({error:"No valid rows to import."});
      const records=valid.map(r=>({...r,id:randomUUID()}));
      await db.$transaction([
        db.member.createMany({data:records.map(r=>({id:r.id,gymId,name:r.name,mobile:r.mobile}))}),
        db.membership.createMany({data:records.map(r=>({gymId,memberId:r.id,planId:r.planId!,fee:r.fee,joined:new Date(r.joined),due:new Date(r.due)}))})
      ]);
      res.status(201).json({imported:records.length,skipped:rows.length-records.length});
    }catch(e){
      if(e instanceof ImportError)return void res.status(400).json({error:e.message});
      if(e instanceof Prisma.PrismaClientKnownRequestError && ["P2002","P2003"].includes(e.code))
        return void res.status(409).json({error:"Gym records changed. Preview again."});
      throw e;
    }
  });
  router.get("/reports/monthly",async(req,res)=>{
    const month=req.query.month;
    if(typeof month!=="string" || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month))return void res.status(400).json({error:"Select a month."});
    const start=new Date(month+"-01");const end=new Date(start);end.setUTCMonth(end.getUTCMonth()+1);
    const payments=await db.payment.findMany({where:{gymId:res.locals.user.gymId,paidOn:{gte:start,lt:end}},include:{member:{select:{name:true,mobile:true}}},orderBy:[{paidOn:"asc"},{id:"asc"}]});
    const book=new ExcelJS.Workbook();
    const summary=sheet(book,"Summary",["Month","Cash (INR)","UPI (INR)","Total received (INR)","Payments"]);
    const total=(method:string)=>payments.filter(p=>p.method===method).reduce((s,p)=>s+Math.round(Number(p.amount)*100),0);
    const cash=total("CASH"),upi=total("UPI");
    summary.addRow([month,cash/100,upi/100,(cash+upi)/100,payments.length]);
    const ws=sheet(book,"Payments",["Member name","Mobile","Plan","Amount (INR)","Method","Payment date","Next due date","Reference or notes"]);
    for(const p of payments)ws.addRow([p.member.name,p.member.mobile,p.planName,Number(p.amount),p.method,p.paidOn,p.nextDue,p.reference??""]);
    ws.getColumn(6).numFmt="yyyy-mm-dd";ws.getColumn(7).numFmt="yyyy-mm-dd";
    await download(res,book,"payments-"+month);
  });
  router.get("/reports/outstanding",async(_req,res)=>{
    const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date());
    const rows=await db.membership.findMany({where:{gymId:res.locals.user.gymId,member:{active:true},due:{lte:new Date(today)}},
      include:{member:{select:{name:true,mobile:true}},plan:{select:{name:true}}},orderBy:{due:"asc"}});
    const book=new ExcelJS.Workbook();
    const ws=sheet(book,"Outstanding",["Member name","Mobile","Plan","Fee due (INR)","Due date","Days overdue"]);
    for(const r of rows)ws.addRow([r.member.name,r.member.mobile,r.plan.name,Number(r.fee),r.due,(Date.parse(today)-r.due.getTime())/86400000]);
    ws.getColumn(5).numFmt="yyyy-mm-dd";
    await download(res,book,"outstanding-"+today);
  });
  return router;
}
