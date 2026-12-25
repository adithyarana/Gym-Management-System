import { redirect } from "next/navigation";
import { currentAccount, readApi } from "../../../services/session";
import { type MemberRecord, type Plan, todayInIndia } from "./types";
import Directory from "./directory";
import "@fontsource-variable/manrope/index.css";
import "./members.css";

export default async function Members({searchParams}: { searchParams:Promise<{view?:string;filter?:string;plan?:string;id?:string}> }) {
  const user=await currentAccount("GYM_OWNER");
  if (!user?.gym) redirect("/login");
  const [members,plans,params]=await Promise.all([readApi<MemberRecord[]>("/owner/members"),readApi<Plan[]>("/owner/plans"),searchParams]);
  if(!members || !plans) redirect("/login");
  return <Directory key={JSON.stringify(params)} initial={members} plans={plans} today={todayInIndia()} params={params}/>;
}
