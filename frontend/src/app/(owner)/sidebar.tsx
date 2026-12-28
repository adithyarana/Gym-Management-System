"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { FileSpreadsheet, MessageCircle, CalendarClock, CircleAlert, Dumbbell, House, Ellipsis, QrCode, Search, Settings2, Timer, Users, Wallet, X } from "lucide-react";
import type { Gym } from "../../services/session";
import { AccountAction } from "../actions";

const links = [
  { label:"Dashboard", path:"/dashboard", icon:House },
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
  const qrView = useSearchParams().get("view") === "qr" && pathname === "/trials";
  useEffect(()=>{ closeMenu(); },[pathname,filter,qrView]);

  const tabs = [
    {label:"Home",href:"/dashboard",icon:House},
    {label:"Members",href:"/members",icon:Users},
    {label:"Join QR",href:"/trials?view=qr#join-code",icon:QrCode},
    {label:"Payments",href:"/payments",icon:Wallet}
  ];
  const moreActive = !qrView && !tabs.some(tab=>tab.href===pathname);
  return <>
    <header className="owner-top">
      <Link href="/dashboard" className="owner-identity"><Dumbbell aria-hidden="true"/><span>{gym.name}</span></Link>
      <Link className="owner-search" href="/members" aria-label="Find a member"><Search size={18}/> Find a member</Link>
      <button className="account-chip" aria-label="Gym account" onClick={()=>dialog.current?.showModal()}><Settings2 size={20}/></button>
    </header>
    <nav className="owner-dock" aria-label="Main navigation">
      {tabs.map(({label,href,icon:Icon})=>{
        const current=label==="Join QR"?qrView:pathname===href;
        return <Link key={label} href={href} aria-current={current?"page":undefined}>
          <i><Icon size={21}/></i>{label}
        </Link>;
      })}
      <button aria-haspopup="dialog" aria-controls="owner-menu" aria-expanded={expanded} data-current={moreActive||expanded}
        onClick={()=>{drawer.current?.showModal();setExpanded(true)}}><i><Ellipsis size={22}/></i>More</button>
    </nav>
    <dialog className="owner-drawer" id="owner-menu" ref={drawer} aria-labelledby="menu-heading" onClose={()=>setExpanded(false)}
      onClick={e=>{if(e.target===drawer.current)closeMenu()}}>
      <div className="menu-inner">
        <div className="drawer-heading"><h2 id="menu-heading">Gym menu</h2>
          <button autoFocus onClick={closeMenu} aria-label="Close menu"><X size={20}/></button>
        </div>
        <nav aria-label="Gym tools">
          {links.map(({label,path,filter:target,icon:Icon})=><Link key={label} href={target?path+"?filter="+target:path}
            aria-current={pathname===path && !qrView && (target?filter===target:path!=="/members"||!filter)?"page":undefined}
            onClick={closeMenu}><Icon size={20}/>{label}</Link>)}
        </nav>
        <button className="menu-account" onClick={()=>{closeMenu();dialog.current?.showModal()}}><Settings2 size={18}/> Gym account</button>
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
