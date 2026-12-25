export async function getHealth() {
  const base = process.env.API_URL ?? "http://127.0.0.1:5000";
  try {
    const response = await fetch(new URL("/api/health", base), {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    const data = await response.json();
    if (response.ok && data.status === "ok" && data.database === "connected") {
      return { api: true, database: true };
    }
    if (response.status === 503 && data.database === "unavailable") {
      return { api: true, database: false };
    }
  } catch {
    // Render the diagnostic page even when the API is offline.
  }
  return { api: false, database: null };
}
