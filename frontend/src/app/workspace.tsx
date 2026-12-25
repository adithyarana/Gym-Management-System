import { Dumbbell } from "lucide-react";
import { AccountAction } from "./actions";

export function Workspace({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-4 pb-10 sm:px-8">
    <header className="flex items-center justify-between py-6">
      <div className="flex items-center gap-3 text-xl font-bold tracking-tight">
        <Dumbbell className="size-10 rounded-xl bg-lime-300 p-2" />Gym Desk
      </div>
      <AccountAction />
    </header>
    <h1 className="my-7 text-3xl font-bold tracking-tight wrap-anywhere">{title}</h1>
    {children}
  </main>;
}
