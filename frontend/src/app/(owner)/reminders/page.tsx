import {redirect} from "next/navigation";
import {readApi} from "../../../services/session";
import {Settings,type ReminderSettings} from "./settings";
import "../members/members.css";

export default async function Reminders(){
  const settings=await readApi<ReminderSettings>("/owner/reminders");
  if(!settings) redirect("/login");
  return <main className="directory"><h1>WhatsApp reminders</h1><Settings settings={settings}/></main>;
}
