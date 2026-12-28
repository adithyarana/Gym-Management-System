import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type Gym = { subscription: {startsOn:string;endsOn:string}|null; joinCode:string; id: string; name: string; active: boolean; settings: { trialDays: number } | null };
export type ListedGym = Gym & { users: { email: string }[] };
type Account = { role: "SUPER_ADMIN" | "GYM_OWNER"; email: string; gym: Gym | null };

export async function readApi<T>(path: string, options: {allowMissing?:boolean} = {}): Promise<T | null> {
  const token = (await cookies()).get("gym_session")?.value;
  if (!token) return null;
  const response = await fetch((process.env.API_URL ?? "http://127.0.0.1:5000") + "/api" + path, {
    headers: { cookie: "gym_session=" + encodeURIComponent(token) }, cache: "no-store",
  });
  if (response.status === 401 || (options.allowMissing && response.status === 404)) return null;
  if (!response.ok) throw new Error("Cannot load your account.");
  return response.json();
}

export async function currentAccount(role?: Account["role"]) {
  const user = await readApi<Account>("/auth/me");
  if (!user) return null;
  if (user.role !== role) redirect(user.role === "SUPER_ADMIN" ? "/admin" : "/dashboard");
  return user;
}
