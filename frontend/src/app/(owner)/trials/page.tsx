import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { currentAccount,readApi } from "../../../services/session";
import { todayInIndia,type Plan } from "../members/types";
import TrialList, {type Trial} from "./trial-list";
import "@fontsource-variable/manrope/index.css";
import "../members/members.css";
import "./trials.css";

export default async function Trials(){
  const user=await currentAccount("GYM_OWNER");
  if(!user?.gym) redirect("/login");
  const [trials,plans]=await Promise.all([readApi<Trial[]>("/owner/trials"),readApi<Plan[]>("/owner/plans")]);
  if(!trials||!plans) redirect("/login");
  const url=new URL("/join/"+user.gym.joinCode,process.env.JOIN_BASE_URL||"http://localhost:3000");
  const image=await QRCode.toDataURL(url.href,{width:768,margin:4});
  return <TrialList gym={user.gym} trials={trials} plans={plans} image={image} url={url.href} today={todayInIndia()}/>;
}
