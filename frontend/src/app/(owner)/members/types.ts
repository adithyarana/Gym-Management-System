export type Plan = { id: string; name: string; months: number; fee: string };
export type MemberRecord = {
  consent:{optedIn:boolean}|null;
  id: string; name: string; mobile: string; active: boolean;
  membership: { plan: Plan; planId: string; fee: string; joined: string; due: string };
};
export const day = (date:string) => date.slice(0,10);
export const rupees = (value:string) => "₹" + Number(value).toLocaleString("en-IN");
export const todayInIndia = () => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date());
export function dueDays(member: MemberRecord,today: string) {
  return (Date.parse(day(member.membership.due))-Date.parse(today))/86400000;
}
export function nextDue(start:string, months:number) {
  const date=new Date(start+"T00:00:00Z");
  if(!Number.isFinite(+date)) return "";
  const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+months+1,0));
  last.setUTCDate(Math.min(date.getUTCDate(),last.getUTCDate()));
  return day(last.toISOString());
}
