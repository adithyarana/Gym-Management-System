"use client";
import {Consent} from "../reminders/consent";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ChevronRight, Plus, Search, Users } from "lucide-react";
import { submit } from "../../actions";
import { day, dueDays, nextDue, rupees, type MemberRecord, type Plan } from "./types";

export default function Directory({initial,plans:initialPlans,today,params}:{
  initial:MemberRecord[];plans:Plan[];today:string;params:{view?:string;filter?:string;plan?:string;id?:string}
}) {
  const pickingPayment = params.view==="pay";
  const [members,setMembers]=useState(initial);
  const [plans,setPlans]=useState(initialPlans);
  const [view,setView]=useState(params.id && initial.some(m=>m.id===params.id) ? "profile" : params.view==="add" ? "add" : "list");
  const [id,select]=useState(params.id ?? "");
  const member=members.find(m=>m.id===id);
  const [editingPlan,setEditingPlan]=useState<Plan>();
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState(params.filter ?? (pickingPayment ? "Active" : "All"));
  const [planFilter,setPlanFilter]=useState(params.plan ?? "");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [planId,setPlanId]=useState(initialPlans[0]?.id ?? "");
  const [joined,setJoined]=useState(today);
  const [fee,setFee]=useState(initialPlans[0]?.fee ?? "");
  const [due,setDue]=useState(nextDue(today,initialPlans[0]?.months ?? 1));
  function goto(screen:string){setError("");setView(screen)}
  function memberForm(record?:MemberRecord) {
    const terms=record?.membership, plan=terms?.plan ?? plans[0];
    select(record?.id ?? "");setPlanId(plan?.id ?? "");setFee(terms?.fee ?? plan?.fee ?? "");
    setJoined(terms ? day(terms.joined) : today);setDue(terms ? day(terms.due) : nextDue(today,plan?.months ?? 1));
    goto(record?"edit":"add");
  }
  function updateMember(row:MemberRecord) {
    setMembers(prev=>[...prev.filter(m=>m.id!==row.id),row]);select(row.id);goto("profile");
  }
  async function run(action:()=>Promise<void>) {
    setBusy(true);setError("");
    try {await action()} catch(e){setError((e as Error).message)} finally {setBusy(false)}
  }
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.currentTarget));
    await run(async()=>{
      if(view==="planForm"){
        const row:Plan=await submit("/owner/plans"+(editingPlan?"/"+editingPlan.id:""),data,editingPlan?"PUT":"POST");
        setPlans(prev=>[...prev.filter(p=>p.id!==row.id),row]);setPlanId(row.id);setFee(row.fee);setDue(nextDue(today,row.months));goto("plans");
      }else{
        const edit=view==="edit";
        if(edit && member) data.expectedDue=day(member.membership.due);
        updateMember(await submit("/owner/members"+(edit?"/"+id:""),data,edit?"PUT":"POST"));
      }
    });
  }
  const digits=query.replace(/[\s()-]/g,"").replace(/^(\+91|91|0)(?=\d{10}$)/,"");
  const visible=members.filter(m=>{
    const days=dueDays(m,today);
    return (!pickingPayment || m.active) && (m.name.toLowerCase().includes(query.trim().toLowerCase()) || (/^\d+$/.test(digits) && m.mobile.includes(digits))) &&
      (!planFilter || m.membership.planId===planFilter) &&
      (filter==="All" || (filter==="Inactive" ? !m.active : m.active && (filter==="Active" || (filter==="Overdue" ? days<0 : days>=0 && days<7))));
  }).sort((a,b)=>a.membership.due.localeCompare(b.membership.due)||a.name.localeCompare(b.name));
  const titles:Record<string,string>={list:pickingPayment?"Who paid?":"Members",profile:member?.name??"Member",add:"Add member",edit:"Edit member",plans:"Membership plans",planForm:editingPlan?"Edit plan":"New membership plan"};
  return <main className="directory">
    <a href="/dashboard" className="return"><ArrowLeft size={16}/>Dashboard</a>
    <div className="dir-head"><h1>{titles[view]}</h1>
      {pickingPayment ? <a href="/payments">Cancel</a> : view==="list" ? <button className="cta" onClick={()=>memberForm()}><Plus size={16}/>Add member</button> :
        <button disabled={busy} onClick={()=>goto("list")}>Members list</button>}</div>
    <section className="dir-card">
    {error && <p role="alert">{error}</p>}
    {view==="list" && <>
      {pickingPayment && <p>Select the member whose payment you received.</p>}
      <div className="toolbar"><label><Search size={16}/>Search<input type="search" value={query} placeholder="Name or mobile" onChange={e=>setQuery(e.target.value)}/></label>
      {!pickingPayment && <label>Status<select value={filter} onChange={e=>setFilter(e.target.value)}>{["All","Active","Upcoming","Overdue","Inactive"].map(s=><option key={s}>{s}</option>)}</select></label>}
      <label>Plan<select value={planFilter} onChange={e=>setPlanFilter(e.target.value)}><option value="">All plans</option>{plans.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
      <div className="dir-head"><small>{visible.length} members · By next due date</small>{!pickingPayment && <button onClick={()=>goto("plans")}>Manage plans</button>}</div>
      {visible.map(m=><div className="member-line" key={m.id}><button className="row" onClick={()=>{if(pickingPayment) window.location.assign("/payments?record="+m.id); else {select(m.id);goto("profile")}}}>
        <Users size={20}/><div><strong>{m.name}</strong><small>{m.mobile} · {m.membership.plan.name}</small></div>
        <div><b>{rupees(m.membership.fee)}</b><small>{!m.active?"Inactive":"Due "+day(m.membership.due)}</small></div><ChevronRight size={16}/></button>
        {!pickingPayment && m.active && <a href={"/payments?record="+m.id}>Mark paid</a>}</div>)}
      {!visible.length && <p>{members.length?"No matching members.":"Add your first member to start tracking renewals."}</p>}
    </>}
    {view==="profile" && member && <>
      <Consent key={member.id} id={member.id} initial={!!member.consent?.optedIn}/>
      <dl>{Object.entries({"Mobile":member.mobile,"Status":member.active?"Active":"Inactive","Plan":member.membership.plan.name,"Membership fee":rupees(member.membership.fee),"Joined":day(member.membership.joined),"Next due":day(member.membership.due)}).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="controls">{member.active && <a className="cta rounded-lg" href={"/payments?record="+member.id}>Mark paid</a>}<a href={"/payments?member="+member.id}>Payment history</a><button disabled={busy} onClick={()=>memberForm(member)}>Edit member</button>
      <button disabled={busy} onClick={()=>run(async()=>updateMember(await submit("/owner/members/"+member.id,{active:!member.active},"PATCH")))}>{member.active?"Mark inactive":"Reactivate"}</button></div>
    </>}
    {view==="plans" && <>
      <div className="controls"><button className="cta" onClick={()=>{setEditingPlan(undefined);goto("planForm")}}>Create plan</button><button onClick={()=>memberForm()}>Add member</button></div>
      {plans.map(p=><button className="row" key={p.id} onClick={()=>{setEditingPlan(p);goto("planForm")}}><div><strong>{p.name}</strong><small>{p.months} months · {rupees(p.fee)}</small></div><span>Edit</span></button>)}
      {!plans.length && <p>Create a plan with a duration and fee for this gym.</p>}
    </>}
    {view==="planForm" && <form onSubmit={save}><label>Plan name<input name="name" defaultValue={editingPlan?.name} maxLength={80} required/></label>
      <label>Duration in months<input name="months" type="number" min="1" max="120" defaultValue={editingPlan?.months??1} required/></label>
      <label>Default fee (₹)<input name="fee" type="number" min="0" max="99999999.99" step=".01" defaultValue={editingPlan?.fee} required/></label>
      <button disabled={busy} className="cta">Save plan</button></form>}
    {(view==="edit" || view==="add") && (plans.length ? <form onSubmit={save}>
      <label>Member name<input name="name" defaultValue={view==="edit"?member?.name:""} maxLength={100} required/></label>
      <label>Mobile number<input name="mobile" type="tel" defaultValue={view==="edit"?member?.mobile:""} required/></label>
      <label>Membership plan<select name="planId" value={planId} onChange={e=>{const p=plans.find(p=>p.id===e.target.value)!;setPlanId(p.id);setFee(p.fee);setDue(nextDue(joined,p.months))}}>{plans.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>Membership fee (₹)<input name="fee" type="number" step=".01" min="0" max="99999999.99" required value={fee} onChange={e=>setFee(e.target.value)}/></label>
      <label>Joining date<input name="joined" type="date" required value={joined} onChange={e=>{setJoined(e.target.value);setDue(nextDue(e.target.value,plans.find(p=>p.id===planId)!.months))}}/></label>
      <label>Next due date<input name="due" type="date" min={joined} required value={due} onChange={e=>setDue(e.target.value)}/></label>
      <button disabled={busy} className="cta">Save member</button></form> : <><p>Create your first membership plan to add a member.</p><button className="cta" onClick={()=>{setEditingPlan(undefined);goto("planForm")}}>Create plan</button></>)}
    </section></main>;
}
