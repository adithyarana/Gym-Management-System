"use client";
import {useState} from "react";
import {submit} from "../../actions";
export function Consent({id,initial}:{id:string;initial:boolean}){
  const [enabled,setEnabled]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  return <div><button disabled={busy} onClick={async()=>{
    if(!enabled && !confirm("Has this member agreed to WhatsApp trial and fee reminders from this gym?"))return;
    setBusy(true);try{await submit("/owner/members/"+id+"/whatsapp",{optedIn:!enabled},"PATCH");setEnabled(!enabled);setError("")}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }}>{enabled?"Turn off WhatsApp reminders":"Record WhatsApp consent"}</button>{error && <small role="alert">{error}</small>}</div>;
}
