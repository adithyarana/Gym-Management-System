export type Subscription={ startsOn:string; endsOn:string; revision:number };
export type Receipt={ id:string; amount:string; method:string; paidOn:string; periodStart:string; periodEnd:string;reference:string|null };
export type AdminGym={ id:string; name:string; active:boolean; users:{email:string}[]; subscription:Subscription|null };
export type Overview={ received:string; usage:{gymId:string;state:string;_count:number;_sum:{attempts:number}}[];members:{gymId:string;_count:number}[] };
export function status(sub:Subscription|null,today:string){
  if(!sub)return "Not set";
  if(sub.startsOn.slice(0,10)>today)return "Scheduled";
  if(sub.endsOn.slice(0,10)<today)return "Expired";
  return "Active";
}
export function labelDate(value:string){
  return new Date(value).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
}
