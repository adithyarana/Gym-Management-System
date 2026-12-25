import {redirect} from "next/navigation";
import {readApi} from "../../../services/session";
import {todayInIndia,type Plan} from "../members/types";
import TransferPanel from "./transfer-panel";
import "../members/members.css";
import "./reports.css";

export default async function Reports(){
  const plans=await readApi<Plan[]>("/owner/plans");
  if(!plans)redirect("/login");
  return <main className="directory reports"><h1>Import &amp; reports</h1>
    <TransferPanel plans={plans.map(p=>p.name)} month={todayInIndia().slice(0,7)}/>
  </main>;
}
