import {randomUUID} from "node:crypto";
import {notFound,redirect} from "next/navigation";
import Link from "next/link";
import {Workspace} from "../../../workspace";
import {AccountAction} from "../../../actions";
import {readApi,currentAccount} from "../../../../services/session";
import {todayInIndia,rupees} from "../../../(owner)/members/types";
import {type AdminGym,type Receipt,status,labelDate} from "../../billing";
import BillingForm from "./form";

export default async function GymBilling({params}:{params:Promise<{id:string}>}){
  if(!await currentAccount("SUPER_ADMIN"))redirect("/login");
  const {id}=await params;
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))notFound();
  const gym=await readApi<AdminGym & {subscriptionPayments:Receipt[]}>("/admin/subscriptions/"+id,{allowMissing:true});
  if(!gym)notFound();
  const today=todayInIndia();
  return <Workspace title={gym.name}>
    <Link className="font-bold text-emerald-800" href="/admin">← All gyms</Link>
    <section className="panel my-5 flex flex-wrap items-center justify-between gap-5">
      <div><h2 className="font-bold">{gym.active?"Gym enabled":"Gym suspended"} · Subscription {status(gym.subscription,today).toLowerCase()}</h2>
      <p>{gym.users.map(u=>u.email).join(", ")}</p>
      {gym.subscription && <small>{labelDate(gym.subscription.startsOn)} through {labelDate(gym.subscription.endsOn)}</small>}</div>
      <AccountAction gym={gym}/>
    </section>
    <BillingForm gym={gym} today={today} requestId={randomUUID()}/>
    <section className="panel mt-5"><h2 className="text-xl font-bold">Subscription payment history</h2>
      {!gym.subscriptionPayments.length && <p className="mt-3">No subscription payments recorded.</p>}
      {gym.subscriptionPayments.map(p=><article key={p.id} className="mt-4 border-t pt-4">
        <strong>{rupees(p.amount)} · {p.method}</strong> · Received {labelDate(p.paidOn)}
        <p>Coverage from {labelDate(p.periodStart)} through {labelDate(p.periodEnd)}</p>
        {p.reference && <small className="break-words">{p.reference}</small>}
      </article>)}
    </section>
  </Workspace>;
}
