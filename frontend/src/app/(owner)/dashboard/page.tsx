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
  const [records,receipts,trials,paymentQr] = await Promise.all([readApi<MemberRecord[]>("/owner/members"),readApi<Receipt[]>("/owner/payments"),readApi<Trial[]>("/owner/trials"),readApi<{image:string|null}>("/subscription/payment-qr")]);
  if (!trials || !records || !receipts) redirect("/login");
  const end = user.gym.subscription?.endsOn.slice(0,10);
  const days = end ? (Date.parse(end)-Date.parse(today))/86400000 : null;
  const expiry = end && new Date(end).toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
  const subscriptionCard = <section className="box mb-4 p-4">
    <h2>Gym Desk subscription</h2>
    <p className="mt-2">{end ? <>Renew by <strong>{expiry}</strong> · {days===0?"Expires today":days===1?"Expires tomorrow":days+" days until expiry"}</> : "Your renewal date has not been set yet."}</p>
    <details className="mt-3">
      <summary className="cursor-pointer font-bold text-emerald-800">Monthly payment · ₹1,000</summary>
      {paymentQr?.image ? <div className="mt-3">
        <p>Scan this UPI QR to pay for your gym’s subscription.</p>
        <img src={paymentQr.image} alt="Platform UPI QR for the monthly gym subscription" width={220} height={220} className="my-2 max-w-full object-contain"/>
        <a href={paymentQr.image} download="gym-desk-payment-qr" className="font-bold text-emerald-800 underline">Save payment QR</a>
      </div> : <p className="mt-3">Contact the platform admin for payment details.</p>}
      <p className="mt-2 text-sm">Your renewal date updates after the platform admin confirms your payment.</p>
    </details>
  </section>;
  return <OwnerDashboard subscriptionCard={subscriptionCard} trials={trials} receipts={receipts} records={records} gym={user.gym} today={today} />;
}
