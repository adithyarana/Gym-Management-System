"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { FileSpreadsheet, MessageCircle, CalendarClock, CircleAlert, Dumbbell, LayoutGrid, Menu, Settings2, Timer, Users, Wallet, X } from "lucide-react";
import type { Gym } from "../../services/session";
import { AccountAction } from "../actions";

const links = [
  { label:"Dashboard", path:"/dashboard", icon:LayoutGrid },
  { label:"Members", path:"/members", icon:Users },
  { label:"Trials", path:"/trials", icon:Timer },
  { label:"Payments", path:"/payments", icon:Wallet },
  { label:"Reminders", path:"/reminders", icon:MessageCircle },
  { label:"Import & reports", path:"/reports", icon:FileSpreadsheet },
  { label:"Upcoming dues", path:"/members", filter:"Upcoming", icon:CalendarClock },
  { label:"Overdue fees", path:"/members", filter:"Overdue", icon:CircleAlert },
];

export default function OwnerSidebar({ gym, email }: { gym:Gym; email:string }) {
  const pathname = usePathname();
  const filter = useSearchParams().get("filter");
  const dialog = useRef<HTMLDialogElement>(null);

  const drawer = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const closeMenu = () => drawer.current?.close();
  useEffect(()=>{
    const desktop = window.matchMedia("(min-width: 701px)");
    const onResize = () => { if(desktop.matches) closeMenu(); };
    desktop.addEventListener("change",onResize);
    return () => desktop.removeEventListener("change",onResize);
  },[]);
  useEffect(()=>{ closeMenu(); },[pathname,filter]);

  const navigation = (<>    <nav aria-label="Owner navigation">
      {links.map(({ label, path, filter:targetFilter, icon:Icon }) => {
        const active = pathname === path && (path !== "/members" ||
          (targetFilter ? filter === targetFilter : filter !== "Upcoming" && filter !== "Overdue"));
        return <Link onClick={closeMenu} key={label} href={targetFilter ? path + "?filter=" + targetFilter : path}
          aria-current={active ? "page" : undefined} aria-label={label} title={label}>
          <Icon size={20} aria-hidden="true"/><span>{label}</span>
        </Link>;
      })}
    </nav>
    <button className="owner-account" aria-label="Gym account" onClick={()=>{
      closeMenu();
      dialog.current?.showModal();
    }}>
      <Settings2 size={20} aria-hidden="true"/><span>Account</span>
    </button>
  </>);

  return <>
    <header className="owner-mobile-bar">
      <button type="button" aria-label="Open navigation" aria-haspopup="dialog" aria-controls="owner-menu" aria-expanded={expanded}
        onClick={()=>{drawer.current?.showModal();setExpanded(true);}}><Menu size={23}/></button>
      <span>{gym.name}</span><Dumbbell className="app-mark" size={35} aria-hidden="true"/>
    </header>
    <aside className="owner-sidebar owner-desktop-nav">
      <Link href="/dashboard" className="owner-brand" aria-label="Gym Desk home">
        <Dumbbell size={36} aria-hidden="true"/><span>Gym Desk</span>
      </Link>
      {navigation}
    </aside>
    <dialog className="owner-drawer" id="owner-menu" ref={drawer} aria-label="Navigation menu" onClose={()=>setExpanded(false)}
      onClick={e=>{if(e.target===drawer.current) closeMenu();}}>
      <div className="owner-sidebar">
        <div className="drawer-heading"><div className="owner-brand"><Dumbbell size={36}/><span>Gym Desk</span></div>
          <button autoFocus onClick={closeMenu} aria-label="Close navigation"><X size={20}/></button>
        </div>
        {navigation}
      </div>
    </dialog>
    <dialog className="owner-account-dialog" ref={dialog} aria-labelledby="owner-account-heading">
      <div className="owner-account-title">
        <h2 id="owner-account-heading">Gym account</h2>
        <button onClick={()=>dialog.current?.close()} aria-label="Close"><X size={21}/></button>
      </div>
      <dl>
        <div><dt>Gym</dt><dd>{gym.name}</dd></div>
        <div><dt>Owner email</dt><dd>{email}</dd></div>
        <div><dt>Gym ID</dt><dd>{gym.id}</dd></div>
        <div><dt>Trial duration</dt><dd>{gym.settings ? gym.settings.trialDays + " days" : "Unconfigured"}</dd></div>
      </dl>
      <AccountAction/>
    </dialog>
  </>;
}
