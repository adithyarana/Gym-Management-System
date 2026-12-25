import { redirect } from "next/navigation";
import type { Trial } from "../trials/trial-list";
import type { Receipt } from "../payments/types";
import type { MemberRecord } from "../members/types";
import { currentAccount, readApi } from "../../../services/session";
import OwnerDashboard from "./owner-dashboard";
import "@fontsource-variable/manrope/index.css";
import "./dashboard.css";

export default async function Dashboard() {
  const user = await currentAccount("GYM_OWNER");
  if (!user?.gym) redirect("/login");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [records,receipts,trials] = await Promise.all([readApi<MemberRecord[]>("/owner/members"),readApi<Receipt[]>("/owner/payments"),readApi<Trial[]>("/owner/trials")]);
  if (!trials || !records || !receipts) redirect("/login");
  return <OwnerDashboard trials={trials} receipts={receipts} records={records} gym={user.gym} today={today} />;
}
