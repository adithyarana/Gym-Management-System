import { trialDates } from "../src/trials.ts";
import ExcelJS from "exceljs";
import {headers} from "../src/spreadsheets.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app.ts";
import { authRoutes } from "../src/auth.ts";
import { passwordHash } from "../src/credentials.ts";

test("gym isolation, permissions and session revocation", { skip: !process.env.TEST_DATABASE_URL }, async t => {
  const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL });
  const server = createApp(async () => {}, authRoutes(db, crypto.randomUUID())).listen(0, "127.0.0.1");
  const run = crypto.randomUUID();
  const email = (name: string) => name + run + "@example.invalid";
  const password = crypto.randomUUID();
  const names = ["A" + run, "B" + run, "duplicate" + run];
  t.after(async () => {
    server.close();
    await db.payment.deleteMany({where:{member:{gym:{name:{in:names}}}}});
    await db.membership.deleteMany({ where: { member: { gym: { name: { in: names } } } } });
    await db.user.deleteMany({ where: { email: { in: ["admin", "a", "b"].map(email) } } });
    await db.gym.deleteMany({ where: { name: { in: names } } });
    await db.$disconnect();
  });
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const api = `http://127.0.0.1:${address.port}/api`;
  async function request(path: string, cookie = "", data?: object, status = 200, method = data ? "POST" : "GET") {
    const response = await fetch(api + path, {
      method, headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(data),
    });
    assert.equal(response.status, status, path + " returned " + response.status);
    return response;
  }
  async function login(name: string) {
    const result = await request("/auth/login", "", { email: email(name), password });
    const set = result.headers.get("set-cookie")!;
    assert.match(set, /HttpOnly/);
    return set.split(";")[0];
  }
  await db.user.create({ data: { email: email("admin"), role: "SUPER_ADMIN", passwordHash: await passwordHash(password) } });
  await request("/auth/me", "", undefined, 401);
  await request("/auth/login", "", { email: email("admin"), password: crypto.randomUUID() }, 401);
  const admin = await login("admin");
  const create = async (i: number, owner: string, status = 201) =>
    (await request("/admin/gyms", admin, { name: names[i], email: email(owner), password }, status)).json();
  const a = await create(0, "a");
  const b = await create(1, "b");
  assert.notEqual(a.id, b.id);
  await create(2, "a", 409);
  assert.equal(await db.gym.count({ where: { name: names[2] } }), 0);
  const first = await login("a");
  const second = await login("b");
  assert.equal((await (await request("/gym?gym_id=" + b.id, first)).json()).id, a.id);
  assert.equal((await (await request("/gym", second)).json()).id, b.id);
  const planData = { name:"Monthly", months:1, fee:"1000" };
  const plan = await (await request("/owner/plans", first, planData, 201)).json();
  const otherPlan = await (await request("/owner/plans", second, planData, 201)).json();
  const join = "/join/" + a.joinCode;
  const dates = await (await request(join)).json();
  const form = { ...dates, name:"New trial", mobile:"9876543201", optedIn:true };
  await request(join,"",form,201);
  await request(join,"",{...form,mobile:"+91 9876543201"},409);
  await request("/owner/trial-days",first,{trialDays:3},200,"PUT");
  const changedDates = await (await request(join)).json();
  assert.equal(changedDates.end, trialDates(dates.start,3).end);
  const [trial] = await (await request("/owner/trials",first)).json();
  assert.equal(trial.member.consent.optedIn,true);
  assert.equal(trial.end.slice(0,10),dates.end);
  assert.deepEqual(await (await request("/owner/trials",second)).json(),[]);
  assert.deepEqual(await (await request("/owner/members",first)).json(),[]);
  const convert = "/owner/trials/"+trial.memberId+"/convert";
  const conversion = {planId:plan.id,amount:"1000",paidOn:dates.start,nextDue:trialDates(dates.start,31).end,method:"CASH"};
  await request(convert,second,{...conversion,planId:otherPlan.id},404);
  await request(convert,first,{...conversion,planId:otherPlan.id},404);
  const data = { name:"Test member", mobile:"+91 98765 43210", planId:plan.id, fee:"950.50", joined:"2026-12-01", due:"2027-01-01" };
  const member = await (await request("/owner/members", first, data, 201)).json();
  const path = "/owner/members/" + member.id;
  assert.equal(member.mobile, "9876543210");
  await request("/owner/members", first, {...data,mobile:"9876543210"},409);
  await request("/owner/members", second, data,404);
  await request("/owner/members", second, {...data,planId:otherPlan.id},201);
  await request(path,second,undefined,404);
  await request(path,second,{active:false},404,"PATCH");
  await request(path,second,{...data,planId:otherPlan.id},404,"PUT");
  await request("/owner/plans/"+plan.id,second,planData,404,"PUT");
  await request(path,first,{...data,due:"2026-11-30"},400,"PUT");
  await request(path,first,{...data,name:"Updated"},200,"PUT");
  await request("/owner/plans/"+plan.id,first,{...planData,fee:"1600"},200,"PUT");
  assert.equal((await (await request(path,first)).json()).membership.fee,"950.5");
  const paymentPath = path + "/payments";
  const payment = { renewal:data.due, nextDue:"2027-02-01", paidOn:"2026-12-01", method:"UPI", amount:"950.50", reference:"Test reference" };
  await request(paymentPath,second,payment,404);
  await request(paymentPath,first,{...payment,nextDue:data.due},400);
  const submissions = await Promise.all([1,2].map(()=>fetch(api+paymentPath,{
    method:"POST",headers:{cookie:first,"Content-Type":"application/json"},body:JSON.stringify(payment)
  })));
  assert.deepEqual(submissions.map(r=>r.status).sort(),[200,201]);
  const receipts = await Promise.all(submissions.map(r=>r.json()));
  assert.equal(receipts[0].id,receipts[1].id);
  await request(paymentPath,first,{...payment,amount:"900"},409);
  await request(path,first,{...data,expectedDue:data.due},409,"PUT");
  assert.equal((await (await request(path,first)).json()).membership.due.slice(0,10),payment.nextDue);
  assert.deepEqual(await (await request("/owner/payments?memberId="+member.id,second)).json(),[]);
  const cash = {...payment,method:"CASH",renewal:payment.nextDue,nextDue:"2027-03-01"};
  await request(paymentPath,first,cash,201);
  assert.equal((await (await request("/owner/payments",first)).json()).length,2);
  await request(path,first,{active:false},200,"PATCH");
  assert.equal((await (await request("/owner/members",first)).json())[0].active,false);
  async function workbook(path:string,cookie:string){
    const response=await request(path,cookie);
    const book=new ExcelJS.Workbook();
    await book.xlsx.load(await response.arrayBuffer());
    return book;
  }
  const template=await workbook("/owner/import/template",first);
  const ws=template.getWorksheet("Members")!;
  ws.addRow(["Imported Test","9987654321","Monthly",550,new Date("2025-01-01"),new Date("2025-02-01")]);
  ws.addRow(["Duplicate","9987654321","Monthly",550,"2025-01-01","2025-02-01"]);
  ws.addRow(["Existing","9876543210","Monthly",550,"2025-01-01","2025-02-01"]);
  ws.addRow(["Invalid","9987654322","Unknown",-1,"2025-02-30","2025-01-01"]);
  const upload={format:"xlsx",file:Buffer.from(await template.xlsx.writeBuffer()).toString("base64")};
  const preview=await (await request("/owner/import/preview",first,upload)).json();
  assert.equal(preview.valid,1);assert.equal(preview.rows.length,4);
  assert.equal(await db.member.count({where:{gymId:a.id,mobile:"9987654321"}}),0);
  const confirm={...upload,version:preview.version};
  await request("/owner/import/confirm",second,confirm,409);
  assert.deepEqual(await (await request("/owner/import/confirm",first,confirm,201)).json(),{imported:1,skipped:3});
  await request("/owner/import/confirm",first,confirm,409);
  const imported=await db.member.findFirstOrThrow({where:{gymId:a.id,mobile:"9987654321"},include:{consent:true,payments:true}});
  assert.equal(imported.consent,null);assert.equal(imported.payments.length,0);
  const csv={format:"csv",file:Buffer.from(headers.join(",")+'\n"Sample, CSV",+91 9987654323,Monthly,200,10-10-2025,10-11-2025').toString("base64")};
  const csvPreview=await (await request("/owner/import/preview",second,csv)).json();
  assert.equal(csvPreview.valid,1);assert.equal(csvPreview.rows[0].joined,"2025-10-10");
  await request("/owner/import/confirm",second,{...csv,version:csvPreview.version},201);
  const report=await workbook("/owner/reports/monthly?month=2026-12",first);
  const summary=report.getWorksheet("Summary")!.getRow(2);
  assert.deepEqual([2,3,4,5].map(i=>summary.getCell(i).value),[950.5,950.5,1901,2]);
  assert.equal(report.getWorksheet("Payments")!.rowCount,3);
  assert.equal((await workbook("/owner/reports/monthly?month=2026-12",second)).getWorksheet("Payments")!.rowCount,1);
  const dues=(await workbook("/owner/reports/outstanding",first)).getWorksheet("Outstanding")!;
  assert.equal(dues.rowCount,2);assert.equal(dues.getCell("B2").value,"9987654321");
  await request(convert,first,conversion,201);
  await request(convert,first,conversion,409);
  assert.equal((await (await request("/owner/payments?memberId="+trial.memberId,first)).json()).length,1);
  assert.equal((await (await request("/owner/members/"+trial.memberId,first)).json()).membership.due.slice(0,10),conversion.nextDue);
  await request("/admin/gyms", first, undefined, 403);
  await request("/admin/gyms/" + b.id, first, { active: false }, 403, "PATCH");
  await request("/admin/gyms/" + a.id, admin, { active: false }, 200, "PATCH");
  await request("/auth/me", first, undefined, 401);
  await request("/auth/login", "", { email: email("a"), password }, 401);
  await request("/admin/gyms/" + a.id, admin, { active: true }, 200, "PATCH");
  await request("/auth/me", first, undefined, 401);
  await request("/auth/me", second);
  await request("/auth/logout", second, {}, 204);
  await request("/auth/me", second, undefined, 401);
});

test("trial includes registration day",()=>{
  assert.equal(trialDates("2026-12-10",2).end,"2026-12-11");
  assert.equal(trialDates("2026-12-31",2).end,"2027-01-01");
  assert.equal(trialDates("2026-12-10",1).end,"2026-12-10");
});
