import { Activity, Database, Dumbbell, Monitor, RefreshCw, Server } from "lucide-react";
import { getHealth } from "../../services/health";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { api, database } = await getHealth();
  const services = [
    { name: "Next.js frontend", icon: Monitor, ready: true },
    { name: "Express API", icon: Server, ready: api },
    { name: "PostgreSQL via Prisma", icon: Database, ready: database },
  ];

  return (
    <main className="mx-auto max-w-xl px-4 py-10 sm:py-24">
      <header className="mb-6 flex items-center gap-3 text-lg font-bold tracking-tight">
        <Dumbbell className="size-10 rounded-xl bg-lime-300 p-2" />
        Gym membership
      </header>
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
        <div className="bg-[#123b34] p-6 text-white sm:p-9">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-lime-300">
            <Activity size={18} /> System status
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            {database ? "All systems online" : api ? "Database unavailable" : "API unavailable"}
          </h1>
        </div>
        <ul className="divide-y divide-gray-100 px-5 sm:px-9">
          {services.map(({ name, icon: Icon, ready }) => (
            <li key={name} className="flex items-center gap-3 py-5 text-sm font-medium">
              <Icon size={19} className="shrink-0" />
              {name}
              <span className={`ml-auto shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${ready ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
                {ready === null ? "Unknown" : ready ? "Online" : "Offline"}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <a href="/status" className="mx-auto mt-5 flex min-h-11 w-fit items-center gap-2 text-sm font-semibold hover:underline">
        <RefreshCw size={16} /> Check again
      </a>
    </main>
  );
}
