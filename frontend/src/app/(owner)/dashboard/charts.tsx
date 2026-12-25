import { useState } from "react";
import { ArrowUpRight, ArrowDownRight, ChevronDown } from "lucide-react";
import type { Receipt } from "../payments/types";
import { colours, dateLabel, money } from "./format";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function path(values: number[], max: number) {
  const step = 600 / (values.length - 1);
  const y = (i: number) => 160 - values[i] / max * 160;
  return values.slice(1).reduce((line, _, i) => {
    const mid = step * (i + 0.5);
    return line + ` C ${mid} ${y(i)}, ${mid} ${y(i+1)}, ${step*(i+1)} ${y(i+1)}`;
  }, "M 0 " + y(0));
}

export function Collections({ today, receipts }: { today: string; receipts:Receipt[] }) {
  const [days, setDays] = useState(7);
  const [cursor, setCursor] = useState<number | null>(null);
  const dailyPaise = Array<number>(60).fill(0);
  for (const receipt of receipts) {
    const index=59+(Date.parse(receipt.paidOn.slice(0,10))-Date.parse(today))/86400000;
    if(index>=0 && index<60) dailyPaise[index]+=Math.round(Number(receipt.amount)*100);
  }
  const totals=dailyPaise.map(value=>value/100);
  const values = totals.slice(-days);
  const total = sum(values);
  const previous=sum(totals.slice(-days*2,-days));
  const change=previous ? (total/previous-1)*100 : 0;
  const scale = Math.max(4,Math.ceil(Math.max(...values) / 4) * 4);
  const line = path(values, scale);
  const focus = cursor ?? days - 1;
  return <section className="box collections">
    <div className="between">
      <h2>Fee collections</h2>
      <div className="period">
        <select aria-label="Collection period" value={days} onChange={e => { setDays(Number(e.target.value)); setCursor(null); }}>
          {[7,14,30].map(d => <option key={d} value={d}>Last {d} days</option>)}
        </select><ChevronDown size={15}/>
      </div>
    </div>
    <div className="chart-total"><strong>{money(total)}</strong>
      {previous>0 && <><span className={change >= 0 ? "gain" : "loss"}>
        {change >= 0 ? <ArrowUpRight size={15}/> : <ArrowDownRight size={15}/>}
        {Math.abs(change).toFixed(1)}%
      </span><small>vs previous {days} days</small></>}
    </div>
    <div className="plot" onPointerLeave={() => setCursor(null)}>
      {[0,1,2,3,4].map(n => <div key={n} className="grid-line" style={{ bottom: n*25+"%" }}>
        <span>{money(scale*n/4)}</span></div>)}
      <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden>
        <defs><linearGradient id="area" x2="0" y2="1">
          <stop stopColor="#1abd89" stopOpacity=".32"/><stop offset="1" stopColor="#1abd89" stopOpacity=".015"/>
        </linearGradient></defs>
        <path d={line+" V160 H0 Z"} fill="url(#area)" />
        <path d={line} stroke="#0e9873" strokeWidth="3" vectorEffect="non-scaling-stroke" fill="none" />
      </svg>
      <div className="marker" style={{left: (100*focus/(days-1))+"%", height: values[focus]/scale*100+"%"}}>
        {cursor !== null && <b style={{transform: focus < days/3 ? "none" : focus > days*0.65 ? "translateX(-100%)" : "translateX(-50%)"}}>
          {dateLabel(today,focus-days+1)} · {money(values[focus])}</b>}
      </div>
      <div className="ticks">{Array.from({length:7}, (_,i) =>
        <span key={i}>{dateLabel(today,Math.round(i*(days-1)/6)-days+1)}</span>)}</div>
      <input type="range" aria-label="Daily collections" min={0} max={days-1} value={focus}
        aria-valuetext={dateLabel(today,focus-days+1)+" "+money(values[focus])}
        onChange={e=>setCursor(Number(e.target.value))} onBlur={()=>setCursor(null)}
        onPointerMove={e => {
          const box = e.currentTarget.getBoundingClientRect();
          setCursor(Math.max(0,Math.min(days-1,Math.round((e.clientX-box.left)/box.width*(days-1)))));
        }} />
    </div>
  </section>;
}

export function Mix({ records }: { records: import("../members/types").MemberRecord[] }) {
  const members=records.filter(m=>m.active);
  const plans=Array.from(new Map(members.map(m=>[m.membership.planId,m.membership.plan.name])).entries());
  const counts = plans.map(([id]) => members.filter(m=>m.membership.planId === id).length);
  return <section className="box mix">
    <h2>Membership plans</h2>
    <div className="mix-content">
      <div className="donut">
        <svg viewBox="0 0 120 120" aria-hidden>
          {counts.map((n,i) => <circle key={i} cx="60" cy="60" r="50" fill="none" stroke={colours[i % colours.length]} strokeWidth="15" pathLength="100"
            strokeDasharray={`${Math.max(0.1,n/members.length*100-0.85)} 100`} strokeDashoffset={-sum(counts.slice(0,i))/members.length*100} />)}
        </svg>
        <div><strong>{members.length}</strong>Active members</div>
      </div>
      <div className="legend">
        {!members.length && <a href="/members?view=add">Add your first member</a>}
        {plans.map(([id,name],i)=><button key={id} onClick={()=>window.location.assign("/members?filter=Active&plan="+id)}>
          <i style={{background:colours[i % colours.length]}}/>{name}<b>{counts[i]}</b></button>)}
      </div>
    </div>
  </section>;
}
