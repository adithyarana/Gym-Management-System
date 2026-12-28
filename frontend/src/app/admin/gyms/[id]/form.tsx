"use client";
import {useState,type FormEvent} from "react";
import {submit} from "../../../actions";
import {nextDue} from "../../../(owner)/members/types";
import type {AdminGym} from "../../billing";

function shift(date:string,days:number){
  const value=new Date(date);
  if(!Number.isFinite(+value))return "";
  value.setUTCDate(value.getUTCDate()+days);
  return value.toISOString().slice(0,10);
}
export default function BillingForm({gym,today,requestId}:{gym:AdminGym;today:string;requestId:string}){
  const sub=gym.subscription;
  const end=sub?.endsOn.slice(0,10);
  const initialStart=end && end>=today?shift(end,1):today;
  const [start,setStart]=useState(initialStart);
  const [through,setThrough]=useState(shift(nextDue(initialStart,1),-1));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function save(event:FormEvent<HTMLFormElement>,payment:boolean){
    event.preventDefault();
    if(busy)return;
    const values=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);setError("");
    try{
      await submit("/admin/subscriptions/"+gym.id+(payment?"/payments":""),{...values,requestId,revision:sub?.revision??0},payment?"POST":"PUT");
      window.location.reload();
    }catch(e){setError((e as Error).message);setBusy(false)}
  }
  return <section className="panel">
    <h2 className="text-xl font-bold">Record a subscription payment</h2>
    <p className="my-3">Confirm the amount received from the gym and the dates it covers.</p>
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={e=>save(e,true)}>
      <label>Amount received (₹)<input name="amount" type="number" defaultValue="1000" min=".01" max="99999999.99" step=".01" required/></label>
      <label>Payment method<select className="mt-2 block w-full rounded-xl border p-3.5" name="method" required defaultValue=""><option value="">Choose a method</option><option value="UPI">UPI</option><option value="CASH">Cash</option></select></label>
      <label>Payment date<input type="date" name="paidOn" max={today} defaultValue={today} required/></label>
      <label>Reference or note (optional)<input name="reference" maxLength={120}/></label>
      <label>Coverage starts<input type="date" name="periodStart" value={start} required onChange={e=>{setStart(e.target.value);setThrough(shift(nextDue(e.target.value,1),-1))}}/></label>
      <label>Last day covered<input type="date" name="periodEnd" min={start} value={through} onChange={e=>setThrough(e.target.value)} required/></label>
      <button className="primary" disabled={busy}>Confirm payment received</button>
    </form>
    <details className="mt-6 border-t pt-4"><summary className="cursor-pointer font-bold">Set or adjust access dates</summary>
      <p className="my-3">Use for onboarding or a date correction. This changes access without recording a payment.</p>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={e=>save(e,false)}>
        <label>Start date<input name="startsOn" type="date" defaultValue={sub?.startsOn.slice(0,10)??today} required/></label>
        <label>Last day of access<input name="endsOn" type="date" defaultValue={end??shift(nextDue(today,1),-1)} required/></label>
        <button className="primary" disabled={busy}>Save access dates</button>
      </form>
    </details>
    {error && <p role="alert" className="mt-3 text-red-800">{error}</p>}
  </section>;
}
