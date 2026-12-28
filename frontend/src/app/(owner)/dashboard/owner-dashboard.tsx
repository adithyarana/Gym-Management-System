"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { QrCode, ArrowRight, Bell, CalendarDays, CalendarClock, CircleAlert, Plus, Search, Timer, Users, X, type LucideIcon } from "lucide-react";
import { readableDate, methodLabel, totalReceived, type Receipt } from "../payments/types";
import { dueDays, type MemberRecord } from "../members/types";
import type { Gym } from "../../../services/session";
import { Collections, Mix } from "./charts";
import { dateLabel, money } from "./format";
import type { Trial } from "../trials/trial-list";

const filters = ["Upcoming dues", "Overdue fees", "Ending trials"] as const;
const initials = (name:string) => name.split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase();

type LiveRow = { name:string; trial:boolean; due:number; id?:string; planName?:string; fee?:number };
function Rows({ rows, today }: { rows: LiveRow[]; today: string }) {
  return <ul>{rows.map((m,i) => {
    const day = m.due;
    const label = day === 0 ? "Today" : day === 1 ? "Tomorrow" : day === -1 ? "Yesterday" : dateLabel(today, day);
    return <li className="person" key={i}>
      <span className={"avatar a"+(i%5)}>{initials(m.name)}</span>
      <div><b>{m.id ? <a href={"/members?id="+m.id}>{m.name}</a> : m.name}</b><small>{m.trial ? "Free trial" : m.planName}</small></div>
      {<span className={"tag "+(day<0?"late":m.trial?"trial":"soon")}>
        {day<0 ? -day + (day===-1?" day late":" days late") : (m.trial?"Ends ":"Due ")+label.toLowerCase()}</span>}
      {!m.trial && <b>{money(m.fee ?? 0)}</b>}
      {m.id && <a className="text-emerald-800 font-bold" href={"/payments?record="+m.id}>Mark paid</a>}
    </li>;
  })}</ul>;
}

export default function OwnerDashboard({ subscriptionCard, gym, today, records, receipts, trials }: { subscriptionCard:React.ReactNode; trials:Trial[]; receipts:Receipt[]; records:MemberRecord[]; gym: Gym; today: string }) {
  const router = useRouter();
  const [panel, setPanel] = useState("");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState(0);

  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const all:LiveRow[] = records.filter(m=>m.active).map(m=>({ id:m.id, name:m.name, planName:m.membership.plan.name, fee:Number(m.membership.fee), trial:false, due:dueDays(m,today) }));
  const upcoming = all.filter(m=>m.due >= 0 && m.due < 7).sort((a,b)=>a.due-b.due);
  const late = all.filter(m=>m.due < 0);
  const active = trials.filter(t=>!t.convertedAt && t.end.slice(0,10)>=today);
  const ending:LiveRow[] = active.map(t=>({
    name:t.member.name,trial:true,due:(Date.parse(t.end)-Date.parse(today))/86400000
  })).filter(t=>t.due<=1).sort((a,b)=>a.due-b.due);
  const groups = [upcoming,late,ending];
  const stats: [string,LucideIcon,number,string][] = [
    ["Total members",Users,records.length,"Members"],
    ["Active trials",Timer,active.length,"Trials"],
    ["Upcoming dues",CalendarClock,upcoming.length,"Upcoming dues"],
    ["Overdue fees",CircleAlert,late.length,"Overdue fees"],
  ];

  const lists: Record<string,LiveRow[]> = {
    "Needs attention": [...late,...upcoming.filter(m=>!m.due),],
  };
  const list = lists[panel];
  const results = list?.filter(row=>row.name.toLowerCase().includes(query.trim().toLowerCase()));
  function open(name: string) {
    const links:Record<string,string> = {"Trials":"/trials","Ending trials":"/trials","Payments":"/payments","Members":"/members","Search members":"/members","Add member":"/members?view=add","Upcoming dues":"/members?filter=Upcoming","Overdue fees":"/members?filter=Overdue"};
    if (links[name]) { router.push(links[name]); return; }
    setQuery("");
    setPanel(name);
  }
  useEffect(()=>{
    if (!panel) return;
    dialog.current?.showModal();
    if (list) search.current?.focus({preventScroll:true});
    // Focus once per panel, preserving input focus while searching.
  },[panel]);
  return <div className="desk">
      <main>
        <div className="between intro">
          <div><div className="title"><h1>Dashboard</h1></div>
            <p><CalendarDays size={15}/>{dateLabel(today,0,true)}</p>
          </div>
          <button className="attention-button" aria-label="View follow-ups" onClick={()=>open("Needs attention")}><Bell size={20}/></button>
        </div>
        <div className="dashboard-actions">
          <a className="join-action" href="/trials?view=qr#join-code">
            <span className="qr-tile"><QrCode size={32}/></span><div><strong>Show join QR</strong><small>Let a new member scan to register</small></div><ArrowRight size={20}/>
          </a>
          <button className="add" onClick={()=>open("Add member")}><Plus size={18}/>Add member</button>
          <a className="record-action" href="/members?view=pay">Record payment <ArrowRight size={16}/></a>
        </div>
        <div className="stats">
          {stats.map(([label,Icon,count,view],i)=><button key={label} className={"box stat s"+i} onClick={()=>open(view)}>
            <div><span><Icon size={20}/></span>{label}</div>
            <div className="between"><strong>{count}</strong></div>
          </button>)}
        </div>
        <div className="tiles">
          <Collections today={today} receipts={receipts}/>
          <Mix records={records}/>
          <section className="box follow">
            <div className="between"><h2>Follow-ups</h2><button onClick={()=>open(filters[tab])}>View all <ArrowRight size={15}/></button></div>
            <div className="tabs">{filters.map((f,i)=><button key={f} onClick={()=>setTab(i)} aria-pressed={tab===i}>
              {["Upcoming","Overdue","Ending trials"][i]} <span>{groups[i].length}</span></button>)}</div>
            {groups[tab].length ? <Rows rows={groups[tab].slice(0,4)} today={today}/> : <p className="py-5">No matching members.</p>}
          </section>
          <section className="box recent">
            <div className="between"><h2>Recent payments</h2><button onClick={()=>open("Payments")}>View all <ArrowRight size={15}/></button></div>
            <p className="py-2 text-sm">Today <b>{money(totalReceived(receipts.filter(r=>r.paidOn.startsWith(today))))}</b> · This month <b>{money(totalReceived(receipts.filter(r=>r.paidOn.startsWith(today.slice(0,7)))))}</b></p>
            {receipts.slice(0,5).map(r=><div className="person" key={r.id}><span className="avatar">{initials(r.member.name)}</span><div><a href={"/payments?member="+r.memberId}><b>{r.member.name}</b></a><small>{readableDate(r.paidOn)} · {methodLabel(r.method)}</small></div><b className="paid">{money(Number(r.amount))}</b></div>)}
            {!receipts.length && <p className="py-3">Your first confirmed payment will appear here.</p>}
            <a className="text-emerald-800 font-bold" href="/members?view=pay">Mark paid →</a>
          </section>
        </div>
        {subscriptionCard}
      </main>
    <dialog ref={dialog} aria-labelledby="panel-title" onClose={()=>setPanel("")} onClick={e=>{if(e.target === dialog.current) dialog.current.close();}}>
      <div className="inside">
        <div className="between"><h2 id="panel-title">{panel}</h2>
          <button aria-label="Close" onClick={()=>dialog.current?.close()}><X size={22}/></button>
        </div>
        {results && <>
          <p>{results.length} results · Overdue or due today</p>
          <input ref={search} type="search" aria-label="Filter by name" placeholder="Search by name" value={query} onChange={e=>setQuery(e.target.value)}/>
          <div className="scroll">{results.length ? <Rows rows={results} today={today}/> : <p>No matching records</p>}</div>
        </>}
      </div>
    </dialog>
  </div>;
}
