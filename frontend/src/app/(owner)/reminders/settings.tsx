"use client";
import {useState} from "react";
import {submit} from "../../actions";
export type LogRow={id:string;kind:string;state:string;reason:string|null;attempts:number;eventDate:string;member:{name:string;gym?:{name:string}}};
export type ReminderSettings={enabled:boolean;configured:boolean;qr:string|null;rows:LogRow[]};

export function ReminderList({rows,admin=false}:{rows:LogRow[];admin?:boolean}){
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  return <div>
    {message && <p role="alert">{message}</p>}
    {!rows.length && <p>{admin?"No reminders need attention.":"No reminders recorded yet."}</p>}
    {rows.map(r=><article key={r.id} className="border-t py-3">
      <strong>{r.member.name}</strong> {r.member.gym?.name}
      <p>{r.kind==="TRIAL"?"Trial invitation":"Renewal reminder"} · {r.eventDate.slice(0,10)} · {r.state.toLowerCase()}</p>
      {r.reason && <small>{r.reason}</small>}
      {admin && r.state==="FAILED" && r.attempts<3 && <button disabled={busy} onClick={async()=>{
        setBusy(true);try{await submit("/admin/reminders/"+r.id+"/retry",{});location.reload()}catch(e){setMessage((e as Error).message);setBusy(false)}
      }}>Retry if still eligible</button>}
    </article>)}
  </div>;
}

export function Settings({settings}:{settings:ReminderSettings}){
  const [qr,setQr]=useState(settings.qr??"");
  const [enabled,setEnabled]=useState(settings.enabled);
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  return <>
    <section className="dir-card my-4"><h2 className="text-xl font-bold">Scan to pay</h2>
      <p>Upload the UPI QR for your gym. Members receive this image with their reminder.</p>
      {qr && <img alt="Gym payment QR preview" width="180" src={"data:image/"+(qr.startsWith("iVBOR")?"png":"jpeg")+";base64,"+qr}/>}
      <label>Payment QR (PNG or JPEG, up to 1 MB)<input type="file" accept="image/png,image/jpeg" onChange={e=>{
        const file=e.target.files?.[0];if(!file)return;
        if(file.size>1024*1024){setNotice("Choose an image under 1 MB.");return}
        const reader=new FileReader();setBusy(true);reader.onload=()=>setQr(String(reader.result).split(",")[1]);reader.onerror=()=>setNotice("Image could not be read.");reader.onloadend=()=>setBusy(false);reader.readAsDataURL(file);
      }}/></label>
      <label className="my-3 flex items-center gap-2"><input className="w-auto" type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Enable reminders for this gym</label>
      <small>{settings.configured?"Daily check at 9 AM India time.":"Sending is paused until the platform admin configures WhatsApp."}</small>
      <button className="cta my-3" disabled={busy} onClick={async()=>{
        setBusy(true);try{await submit("/owner/reminders",{enabled,...(qr && {qr})},"PUT");setNotice("Reminder settings saved.")}catch(e){setNotice((e as Error).message)}finally{setBusy(false)}
      }}>Save reminder settings</button><p role="status">{notice}</p>
    </section>
    <section className="dir-card"><h2 className="text-xl font-bold">Recent reminders</h2><ReminderList rows={settings.rows}/></section>
  </>;
}
