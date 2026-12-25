import { Dumbbell } from "lucide-react";
import { currentAccount } from "../../services/session";
import { Credentials } from "../actions";

export default async function Login() {
  await currentAccount();
  return (
    <main className="grid min-h-svh grid-rows-[auto_1fr] bg-white lg:grid-cols-2 lg:grid-rows-1">
      <section className="relative isolate flex flex-col overflow-hidden bg-[#103a31] px-7 py-8 text-white sm:p-12 lg:p-[5vw]">
        <div className="flex items-center gap-3 text-2xl font-bold tracking-tight">
          <Dumbbell className="size-11 rounded-xl bg-lime-300 p-2 text-[#103a31]" /> Gym Desk
        </div>
        <div className="mt-[12vh] hidden lg:block">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-lime-300">Gym management</p>
          <h2 className="mt-5 text-[5vw] leading-[1.04] font-bold tracking-[-.055em]">Your gym.<br />One workspace.</h2>
        </div>
        <svg aria-hidden="true" viewBox="-260 -260 520 520" className="absolute -z-10 -right-12 -top-14 w-52 -rotate-30 lg:top-auto lg:-bottom-[23vw] lg:-right-[9vw] lg:w-[53vw]">
          {[232,202,172,142,112,82].map((r,i) => <circle key={r} r={r} fill="none" stroke="#baff6c" strokeWidth="18" opacity={1-i*.12} strokeDasharray={r*1.35+" "+r*.2208} />)}
        </svg>
      </section>
      <section className="flex items-center justify-center px-6 py-12 max-lg:self-start">
        <div className="w-full max-w-sm">
          <h1 className="text-4xl font-bold tracking-tight">Welcome back</h1>
          <p className="mt-3 mb-9 text-[#59706a]">Sign in to manage your gym.</p>
          <Credentials />
        </div>
      </section>
    </main>
  );
}
