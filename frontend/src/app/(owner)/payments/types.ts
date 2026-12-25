export type Receipt = {
  id:string; memberId:string; member:{name:string}; amount:string; method:"CASH"|"UPI";
  paidOn:string; renewal:string; nextDue:string; planName:string; reference:string|null;
};
export const readableDate = (date:string) => new Date(date).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
export const methodLabel = (method:Receipt["method"]) => method==="CASH"?"Cash":"UPI";
export function totalReceived(rows:Receipt[]) {
  return rows.reduce((paise,r)=>paise+Math.round(Number(r.amount)*100),0)/100;
}
