"use client";
import { useState } from "react";
import { submit } from "../../actions";
import { readableDate } from "../../(owner)/payments/types";

export default function Registration({gym,code}:{gym:{name:string;start:string;end:string};code:string}) {
  const [saved,setSaved]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  return <div className="p-6">
    <h2 className="text-xl font-bold">{saved?"You’re registered!":"Start your free trial"}</h2>
    <div className="my-5 grid grid-cols-2 gap-3 rounded-xl bg-emerald-50 p-4 text-sm">
      <p>First free day<br/><strong>{readableDate(gym.start)}</strong></p>
      <p>Last free day<br/><strong>{readableDate(gym.end)}</strong></p>
    </div>
    {saved ? <p>Show this screen at reception when you arrive.</p> :
      <form className="grid gap-5" onSubmit={async event=>{
        event.preventDefault();
        const data=new FormData(event.currentTarget);
        setBusy(true);
        try{
          await submit("/join/"+code,{name:data.get("name"),mobile:data.get("mobile"),optedIn:data.has("consent"),start:gym.start,end:gym.end});
          setSaved(true);
        }catch(e){setError((e as Error).message)}finally{setBusy(false)}
      }}>
        <label>Full name<input autoComplete="name" name="name" required maxLength={100}/></label>
        <label>Mobile number<input name="mobile" type="tel" autoComplete="tel" placeholder="10-digit Indian number" required/></label>
        <label className="flex items-start gap-3 font-normal"><input type="checkbox" name="consent" className="mt-1 size-5 shrink-0 accent-emerald-800"/>
          I’d like WhatsApp reminders about my trial and membership fees from {gym.name}. (Optional)</label>
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <button className="primary" disabled={busy}>{busy?"Registering…":"Start free trial"}</button>
      </form>}
  </div>;
}
