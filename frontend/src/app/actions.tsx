"use client";

import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LogOut } from "lucide-react";

export async function submit(path: string, data: object, method = "POST") {
  const response = await fetch("/api" + path, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  }).catch(() => null);
  if (!response) throw new Error("Connection failed. Please try again.");
  if (response.status === 401 && path !== "/auth/login") window.location.replace("/login");
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || "Service unavailable. Please try again.");
  return body;
}

export function Credentials({ create = false }: { create?: boolean }) {
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form className="grid gap-5" onSubmit={async event => {
      event.preventDefault();
      setBusy(true);
      setError("");
      try {
        const result = await submit(create ? "/admin/gyms" : "/auth/login",
          Object.fromEntries(new FormData(event.currentTarget)));
        window.location.replace(create || result.role === "SUPER_ADMIN" ? "/admin" : "/dashboard");
      } catch (e) {
        setError((e as Error).message);
        setBusy(false);
      }
    }}>
      {create && <label>Gym name<input name="name" maxLength={100} required placeholder="Fitness Zone" /></label>}
      <label>{create ? "Owner email" : "Email address"}
        <input name="email" type="email" required maxLength={254} autoComplete="username" placeholder="you@example.com" />
      </label>
      <div>
        <label htmlFor="password">{create ? "Owner password" : "Password"}</label>
        <div className="relative">
          <input id="password" name="password" type={visible ? "text" : "password"} required
            minLength={create ? 12 : undefined} autoComplete={create ? "new-password" : "current-password"}
            placeholder={create ? "At least 12 characters" : "Enter your password"} style={{ paddingRight: 48 }} />
          <button type="button" className="absolute right-0 inset-y-0 px-4 text-slate-500"
            aria-label={visible ? "Hide password" : "Show password"} onClick={() => show(!visible)}>
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="primary">
        {busy ? "Please wait…" : create ? "Create gym" : "Sign in"}<ArrowRight size={19} />
      </button>
    </form>
  );
}

export function AccountAction({ gym }: { gym?: { id: string; active: boolean } }) {
  const [busy, setBusy] = useState(false);
  return <button disabled={busy} className="flex items-center gap-2 rounded-xl border border-black/15 bg-white px-4 py-3 text-sm font-bold"
    onClick={async () => {
      if (gym?.active && !confirm("Suspend this gym and sign its owners out?")) return;
      setBusy(true);
      try {
        if (gym) await submit("/admin/gyms/" + gym.id, { active: !gym.active }, "PATCH");
        else await submit("/auth/logout", {});
        window.location.replace(gym ? "/admin" : "/login");
      } catch (e) {
        alert((e as Error).message);
        setBusy(false);
      }
    }}>{gym ? gym.active ? "Suspend" : "Activate" : <><LogOut size={16} />Sign out</>}</button>;
}
