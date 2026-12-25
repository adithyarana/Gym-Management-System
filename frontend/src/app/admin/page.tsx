import {ReminderList,type LogRow} from "../(owner)/reminders/settings";
import { redirect } from "next/navigation";
import { currentAccount, readApi, type ListedGym } from "../../services/session";
import { Credentials, AccountAction } from "../actions";
import { Workspace } from "../workspace";

export default async function Admin() {
  if (!await currentAccount("SUPER_ADMIN")) redirect("/login");
  const gyms = await readApi<ListedGym[]>("/admin/gyms");
  if (!gyms) redirect("/login");
  const failures=await readApi<LogRow[]>("/admin/reminders");
  return <Workspace title="Manage gyms">
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
      <section className="panel">
        <h2 className="mb-6 text-xl font-bold">New gym and owner</h2>
        <Credentials create />
      </section>
      <section className="panel">
        <h2 className="mb-4 text-xl font-bold">Registered gyms ({gyms.length})</h2>
        {!gyms.length && <p>Create your first gym to give its owner access.</p>}
        {gyms.map(gym => <article key={gym.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 py-4">
          <div className="min-w-0 wrap-anywhere">
            <h3 className="font-bold">{gym.name}</h3>
            <p className="text-sm text-slate-600">{gym.users.map(user => user.email).join(", ")}</p>
            <p className={gym.active ? "text-emerald-700" : "text-red-700"}>{gym.active ? "Active" : "Suspended"}</p>
          </div>
          <AccountAction gym={{ id: gym.id, active: gym.active }} />
        </article>)}
      </section>
    </div>
    <section className="panel mt-6"><h2 className="text-xl font-bold">Reminders needing attention</h2><ReminderList rows={failures??[]} admin/></section>
  </Workspace>;
}
