"use client";
import {Consent} from "../reminders/consent";
import { useState } from "react";
import { ArrowLeft, Download, Eye, Settings2 } from "lucide-react";
import { submit } from "../../actions";
import type { Gym } from "../../../services/session";
import {day,nextDue,rupees,type Plan} from "../members/types";
import {readableDate} from "../payments/types";

export type Trial={
  memberId:string;start:string;end:string;convertedAt:string|null;
  member:{name:string;mobile:string;consent:{optedIn:boolean}|null};
};

export default function TrialList({gym,trials,plans,image,url,today}:{
  gym:Gym;trials:Trial[];plans:Plan[];image:string;url:string;today:string;
}){
  const [filter,setFilter]=useState("All");
  const [search,setSearch]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [selected,setSelected]=useState<Trial>();
  const [plan,setPlan]=useState(plans[0]);
  const [error,setError]=useState("");
  const status=(t:Trial)=>t.convertedAt?"Joined":day(t.end)<today?"Expired":"Active";
  const visible=trials.filter(t=>(filter==="All" || status(t)===filter) &&
    (t.member.name+" "+t.member.mobile).toLowerCase().includes(search.trim().toLowerCase()));
  return <main className="directory trials">
    <a href="/dashboard" className="return"><ArrowLeft size={16}/>Dashboard</a>
    {selected ? <section className="dir-card">
      <h1>Start paid membership</h1>
      <p>{selected.member.name} · {selected.member.mobile}</p>
      <form onSubmit={async e=>{
        e.preventDefault();
        const data=Object.fromEntries(new FormData(e.currentTarget));
        setBusy(true);
        try{
          await submit("/owner/trials/"+selected.memberId+"/convert",{...data,paidOn:today});
          window.location.replace("/payments?member="+selected.memberId);
        }catch(e){setError((e as Error).message);setBusy(false)}
      }}>
        <label>Plan<select name="planId" value={plan.id} onChange={e=>setPlan(plans.find(p=>p.id===e.target.value)!)}>
          {plans.map(p=><option key={p.id} value={p.id}>{p.name} · {rupees(p.fee)}</option>)}</select></label>
        <label>Fee received today (₹)<input key={plan.id} type="number" name="amount" required min="0.01" step=".01" defaultValue={plan.fee}/></label>
        <label>Payment method<select name="method" required defaultValue=""><option value="">Choose method</option><option value="UPI">UPI</option><option value="CASH">Cash</option></select></label>
        <label>Next due date<input key={plan.id} name="nextDue" type="date" required defaultValue={nextDue(today,plan.months)}/></label>
        <p className="sm:col-span-2">Confirm after checking the payment. The amount received becomes the member’s regular fee.</p>
        {error && <p role="alert">{error}</p>}
        <button className="cta" disabled={busy}>Confirm payment received</button>
        <button type="button" disabled={busy} onClick={()=>setSelected(undefined)}>Cancel</button>
      </form>
    </section> : <>
      <h1>Free trials</h1>
      <section className="dir-card join-card" id="join-code" aria-labelledby="join-heading">
        <div className="qr-poster">
          <span>{gym.name}</span><h2 id="join-heading">Scan to join</h2>
          <img src={image} alt={"Registration QR for "+gym.name} width={240} height={240}/>
          <p>Open your phone camera to start your free trial.</p>
        </div>
        <div className="qr-tools"><h2>Registration QR</h2>
          <p>Show this code at reception or download it to print for your gym.</p>
          <div className="controls"><a className="cta rounded-xl" href={image} download="scan-to-join.png"><Download size={17}/>Download QR</a>
          <a className="preview-form" href={"/join/"+gym.joinCode}><Eye size={16}/>Preview form</a></div>
          {["localhost","127.0.0.1"].includes(new URL(url).hostname) && <small className="local-qr-note">Local preview. Set a phone-accessible join address before sharing or printing this QR.</small>}
          <details><summary><Settings2 size={16}/>Trial duration</summary>
          <form onSubmit={async e=>{
            e.preventDefault();
            const trialDays=Number(new FormData(e.currentTarget).get("days"));
            setBusy(true);
            try{await submit("/owner/trial-days",{trialDays},"PUT");setNotice("Saved for new registrations.")}
            catch(e){setNotice((e as Error).message)}finally{setBusy(false)}
          }}>
            <label>Free days<input type="number" name="days" min="1" max="365" required defaultValue={gym.settings?.trialDays??2}/></label>
            <button disabled={busy}>Save duration</button>
          </form><small role="status">{notice}</small></details>
        </div>
      </section>
      <section className="dir-card"><h2>Trial registrations</h2>
        <div className="toolbar"><label>Search<input type="search" placeholder="Name or mobile" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <label>Status<select value={filter} onChange={e=>setFilter(e.target.value)}>{["All","Active","Expired","Joined"].map(s=><option key={s}>{s}</option>)}</select></label></div>
        {!visible.length && <p>{trials.length?"No matching trials.":"New registrations will appear here."}</p>}
        {visible.map(t=><article key={t.memberId}>
          <div><strong>{t.member.name} · {status(t)}</strong><small>{t.member.mobile}</small>
          <small>{readableDate(t.start)} – {readableDate(t.end)}</small></div>
          <Consent id={t.memberId} initial={!!t.member.consent?.optedIn}/>
          {t.convertedAt?<a href={"/members?id="+t.memberId}>View member</a>:plans.length?
            <button onClick={()=>{setPlan(plans[0]);setError("");setSelected(t);window.scrollTo(0,0)}}>Mark paid</button>:
            <a href="/members?view=add">Create a plan first</a>}
        </article>)}
      </section>
    </>}
  </main>;
}
