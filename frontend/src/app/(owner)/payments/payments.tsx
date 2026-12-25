"use client";
import { useState } from "react";
import { CheckCircle2, Wallet, Banknote, Smartphone, ReceiptText } from "lucide-react";
import { submit } from "../../actions";
import { day,nextDue,rupees,type MemberRecord } from "../members/types";
import { readableDate,methodLabel,totalReceived,type Receipt } from "./types";

export function MarkPaid({member,today}:{member:MemberRecord;today:string}){
  const terms=member.membership;
  const renewal=day(terms.due);
  const [paidOn,setPaidOn]=useState(today);
  const [due,setDue]=useState(nextDue(renewal>today?renewal:today,terms.plan.months));
  const [method,setMethod]=useState("");
  const [receipt,setReceipt]=useState<Receipt>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  if(receipt) return <section className="dir-card confirmation" role="status">
    <CheckCircle2 size={42}/><h1>Payment saved</h1>
    <p><strong>{rupees(receipt.amount)}</strong> received from {member.name} by {methodLabel(receipt.method)} on {readableDate(receipt.paidOn)}.</p>
    <p>Next fee due <strong>{readableDate(receipt.nextDue)}</strong></p>
    <div className="controls"><a className="cta" href={"/payments?member="+member.id}>View payment history</a><a href="/dashboard">Back to dashboard</a></div>
  </section>;
  return <>
    <h1>Mark paid</h1>
    <div className="pay-context"><Wallet/><div><strong>{member.name}</strong><small>{terms.plan.name} · {rupees(terms.fee)} due on {readableDate(renewal)}</small></div></div>
    {!member.active ? <p>This member is inactive. Reactivate their membership to record a renewal.</p> :
    <section className="dir-card"><form onSubmit={async e=>{
      e.preventDefault(); if(busy) return;
      const data=Object.fromEntries(new FormData(e.currentTarget));
      setBusy(true);setError("");
      try{setReceipt(await submit("/owner/members/"+member.id+"/payments",{...data,renewal,method}));}
      catch(err){setError((err as Error).message);}finally{setBusy(false);}
    }}>
      <label>Amount received (₹)<input name="amount" type="number" step=".01" min=".01" max="99999999.99" required defaultValue={terms.fee}/></label>
      <label>Payment date<input name="paidOn" type="date" min={day(terms.joined)} max={today} value={paidOn} required onChange={e=>{
        const date=e.target.value;setPaidOn(date);setDue(nextDue(renewal>date?renewal:date,terms.plan.months));
      }}/></label>
      <fieldset className="wide"><legend>How did they pay?</legend><div className="methods">{(["CASH","UPI"] as const).map(value=><label key={value}>
        <input type="radio" name="method" value={value} required checked={method===value} onChange={()=>setMethod(value)}/>
        {value==="CASH"?<Banknote size={20}/>:<Smartphone size={20}/>} {methodLabel(value)}</label>)}</div></fieldset>
      <label>Next fee due on<input name="nextDue" type="date" value={due} min={day(new Date(Date.parse(renewal>paidOn?renewal:paidOn)+86400000).toISOString())} onChange={e=>setDue(e.target.value)} required/>
        <small>Suggested from the plan duration. You can change this date.</small></label>
      <label>Reference or note (optional)<input name="reference" maxLength={120} placeholder="e.g. UPI transaction ID"/></label>
      <div className="wide confirm-box"><p>Confirm once you’ve received the cash or checked the UPI credit. This closes the renewal due on {readableDate(renewal)}.</p>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="cta">{busy?"Saving…":"Confirm payment received"}</button>
      </div>
    </form></section>}
  </>;
}

export function PaymentBook({receipts,member,today}:{receipts:Receipt[];member?:MemberRecord;today:string}){
  const [month,setMonth]=useState(member?"":today.slice(0,7));
  const [query,setQuery]=useState("");
  const filtered=receipts.filter(r=>r.paidOn.startsWith(month)&&r.member.name.toLowerCase().includes(query.trim().toLowerCase()));
  const total=(rows:Receipt[])=>rupees(String(totalReceived(rows)));
  return <>
    <div className="dir-head"><h1>{member?member.name+"’s payments":"Payments received"}</h1>
      {(!member || member.active) && <a className="cta" href={member?"/payments?record="+member.id:"/members?view=pay"}>Mark paid</a>}</div>
    <div className="summary">{[["Received today",total(receipts.filter(r=>day(r.paidOn)===today))],["This month",total(receipts.filter(r=>r.paidOn.startsWith(today.slice(0,7))))]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
    <section className="dir-card"><h2>Payment history</h2>
      <div className="toolbar"><label>Show payments<select value={month} onChange={e=>setMonth(e.target.value)}><option value="">All months</option>
        {Array.from(new Set([today.slice(0,7),...receipts.map(r=>r.paidOn.slice(0,7))])).sort().reverse().map(m=><option key={m} value={m}>{new Date(m+"-01").toLocaleDateString("en-IN",{month:"long",year:"numeric",timeZone:"UTC"})}</option>)}</select></label>
        {!member && <label>Find a member<input type="search" value={query} placeholder="Member name" onChange={e=>setQuery(e.target.value)}/></label>}</div>
      <p className="breakdown">Cash {total(filtered.filter(r=>r.method==="CASH"))} · UPI {total(filtered.filter(r=>r.method==="UPI"))}</p>
      {!filtered.length && <p>No payments match this view.</p>}
      {filtered.map(r=><details className="receipt" key={r.id}><summary><ReceiptText size={19}/><div><strong>{r.member.name}</strong><small>{readableDate(r.paidOn)} · {methodLabel(r.method)}</small></div><b>{rupees(r.amount)}</b></summary>
        <dl><div><dt>Plan</dt><dd>{r.planName}</dd></div><div><dt>Renewal paid for</dt><dd>{readableDate(r.renewal)}</dd></div>
        <div><dt>Next due after this payment</dt><dd>{readableDate(r.nextDue)}</dd></div>{r.reference && <div><dt>Reference or note</dt><dd>{r.reference}</dd></div>}</dl>
      </details>)}
    </section></>;
}
