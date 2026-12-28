"use client";
import Link from "next/link";
import {useState} from "react";
import {labelDate,status,type AdminGym,type Overview} from "./billing";

export function GymList({gyms,overview,today}:{gyms:AdminGym[];overview:Overview;today:string}){
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("All");
  const listed=gyms.filter(gym=>{
    const text=[gym.name,...gym.users.map(u=>u.email)].join(" ").toLowerCase();
    return text.includes(search.trim().toLowerCase()) && (filter==="All" ||
      (filter==="Suspended"?!gym.active:status(gym.subscription,today)===filter));
  });
  return <section className="panel">
    <h2 className="text-xl font-bold">Gym accounts</h2>
    <div className="my-4 grid gap-3 sm:grid-cols-2">
      <label>Find a gym<input type="search" placeholder="Gym or owner email" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <label>Show<select className="mt-2 block w-full rounded-xl border p-3.5" value={filter} onChange={e=>setFilter(e.target.value)}>
        {["All","Active","Expired","Scheduled","Not set","Suspended"].map(s=><option key={s}>{s}</option>)}</select></label>
    </div>
    <small>{listed.length} of {gyms.length} gyms</small>
    {listed.map(gym=>{
      const usage=overview.usage.filter(row=>row.gymId===gym.id);
      const attempts=usage.reduce((sum,row)=>sum+(row._sum.attempts??0),0);
      const delivered=usage.find(row=>row.state==="DELIVERED")?._count??0;
      return <article key={gym.id} className="mt-4 border-t pt-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 wrap-anywhere"><h3 className="text-lg font-bold">{gym.name}</h3><small>{gym.users.map(u=>u.email).join(", ")}</small></div>
          <span className="rounded-lg bg-slate-100 px-3 py-1 text-sm">{!gym.active?"Suspended · ":""}{status(gym.subscription,today)}</span>
        </div>
        <p className="mt-2">{gym.subscription?"Access through "+labelDate(gym.subscription.endsOn):"Subscription dates have not been set."}</p>
        <small>{overview.members.find(row=>row.gymId===gym.id)?._count??0} active members · {attempts} reminder attempts · {delivered} delivered</small>
        <Link className="mt-3 block w-fit font-bold text-emerald-800 underline" href={"/admin/gyms/"+gym.id}>Manage subscription</Link>
      </article>;
    })}
  </section>;
}
