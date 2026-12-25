import { redirect, notFound } from "next/navigation";
import { currentAccount, readApi } from "../../../services/session";
import { todayInIndia, type MemberRecord } from "../members/types";
import { PaymentBook, MarkPaid } from "./payments";
import type { Receipt } from "./types";
import { ArrowLeft } from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "../members/members.css";
import "./payments.css";

export default async function Payments({searchParams}:{searchParams:Promise<{member?:string;record?:string}>}){
  const owner=await currentAccount("GYM_OWNER");
  if(!owner?.gym) redirect("/login");
  const params=await searchParams;
  const id=params.record??params.member;
  if(id && !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) notFound();
  const members=await readApi<MemberRecord[]>("/owner/members");
  if(!members) redirect("/login");
  const member=members.find(m=>m.id===id);
  if(id && !member) notFound();
  const receipts=await readApi<Receipt[]>("/owner/payments"+(id?"?memberId="+id:""));
  if(!receipts) redirect("/login");
  const today=todayInIndia();
  return <main className="directory pay">
    <a className="return" href={member?"/members?id="+id:"/dashboard"}><ArrowLeft size={16}/>{member?"Member profile":"Dashboard"}</a>
    {params.record && member ? <MarkPaid member={member} today={today}/> : <PaymentBook receipts={receipts} member={member} today={today}/>}
  </main>;
}
