import type { UsageReport } from "./types";

/** The commissioner's usage report, or an error to show. */
export async function fetchUsage(): Promise<{ report: UsageReport; error?: undefined } | { report?: undefined; error: string }> {
  try {
    const res = await fetch("/api/usage", { credentials: "same-origin" });
    const data = await res.json();
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : "Usage isn't available right now." };
    return { report: data as UsageReport };
  } catch {
    return { error: "Usage isn't available right now." };
  }
}

/** Counts a page load or a minute in view on one site. Never throws: usage is best effort. */
export function pingUsage(site: "main" | "beta", body: { visit?: boolean; minute?: boolean }) {
  try {
    fetch("/api/usage", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ site, ...body }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // No fetch (tests) or the request couldn't start.
  }
}
