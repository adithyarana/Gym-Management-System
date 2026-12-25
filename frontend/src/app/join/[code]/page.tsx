import { notFound } from "next/navigation";
import { Dumbbell } from "lucide-react";
import Registration from "./registration";

export default async function Join({params}:{params:Promise<{code:string}>}) {
  const {code}=await params;
  if(!/^[a-f0-9-]{36}$/i.test(code)) notFound();
  const response=await fetch((process.env.API_URL??"http://127.0.0.1:5000")+"/api/join/"+code,{cache:"no-store"});
  if(!response.ok) return <p className="p-8 text-center">Registration is unavailable. Please contact reception.</p>;
  const gym=await response.json();
  return <main className="mx-auto max-w-md p-4 sm:py-12">
    <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
      <header className="bg-[#103a31] p-6 text-white">
        <Dumbbell className="mb-5 size-11 rounded-xl bg-lime-300 p-2 text-[#103a31]"/>
        <h1 className="text-3xl font-bold wrap-anywhere">{gym.name}</h1>
      </header>
      <Registration gym={gym} code={code}/>
    </section>
  </main>;
}
