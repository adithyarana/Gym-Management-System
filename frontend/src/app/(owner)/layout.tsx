import { redirect } from "next/navigation";
import { currentAccount } from "../../services/session";
import OwnerSidebar from "./sidebar";
import "@fontsource-variable/manrope/index.css";
import "./shell.css";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const owner = await currentAccount("GYM_OWNER");
  if (!owner?.gym) redirect("/login");

  return <div className="owner-shell">
    <OwnerSidebar gym={owner.gym} email={owner.email}/>
    <div className="owner-content">{children}</div>
  </div>;
}
