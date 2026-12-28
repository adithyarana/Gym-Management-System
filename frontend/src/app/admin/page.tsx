import {PlatformQr} from "./platform-qr";
import {GymList} from "./gym-list";
import {status,type Overview,type AdminGym} from "./billing";
import {todayInIndia,rupees} from "../(owner)/members/types";
import {ReminderList,type LogRow} from "../(owner)/reminders/settings";
import { redirect } from "next/navigation";
import { currentAccount, readApi } from "../../services/session";
import { Credentials } from "../actions";
import { Workspace } from "../workspace";

export default async function Admin() {
  if (!await currentAccount("SUPER_ADMIN")) redirect("/login");
  const [gyms,overview,failures,qr]=await Promise.all([
    readApi<AdminGym[]>("/admin/gyms"),readApi<Overview>("/admin/subscriptions/overview"),readApi<LogRow[]>("/admin/reminders"),readApi<{image:string|null}>("/subscription/payment-qr")
  ]);
  if(!gyms||!overview||!failures)redirect("/login");
  const today=todayInIndia();
  const active=gyms.filter(g=>g.active && status(g.subscription,today)==="Active").length;
  const expired=gyms.filter(g=>status(g.subscription,today)==="Expired").length;
  return <Workspace title="Platform administration">
    <a href="#subscription-payment-qr" className="mb-5 inline-block font-bold text-emerald-800 underline">Manage payment QR</a>
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Object.entries({"Registered gyms":gyms.length,"Active subscriptions":active,"Expired subscriptions":expired,
        "Subscription fees this month":rupees(overview.received)}).map(([label,value])=><section key={label} className="rounded-2xl bg-[#163e33] p-4 text-white">
        <small>{label}</small><p className="text-2xl font-bold">{value}</p></section>)}
    </div>
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
      <section className="panel">
        <h2 className="mb-6 text-xl font-bold">New gym and owner</h2>
        <Credentials create />
      </section>
      <GymList gyms={gyms} overview={overview} today={today}/>
    </div>
    <PlatformQr initialImage={qr?.image??null}/>
    <section className="panel mt-6"><h2 className="text-xl font-bold">Reminders needing attention</h2><ReminderList rows={failures??[]} admin/></section>
  </Workspace>;
}
