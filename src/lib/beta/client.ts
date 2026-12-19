import type { LivePoints } from "@/lib/live/types";
import type { BetaPlayer, BetaSeed, BetaView } from "./types";

export type BetaResponse = { view: BetaView; error?: undefined } | { view?: undefined; error: string };

const UNAVAILABLE = "The beta isn't available right now.";

async function request(path: string, init?: RequestInit): Promise<BetaResponse> {
  try {
    const res = await fetch(`/api/beta/${path}`, {
      credentials: "same-origin",
      ...init,
      headers: init?.body ? { "content-type": "application/json" } : undefined,
    });
    const data = await res.json();
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : UNAVAILABLE };
    return { view: data as BetaView };
  } catch {
    return { error: UNAVAILABLE };
  }
}

export const fetchBeta = () => request("state");
/** Every change goes through here, e.g. act("add", { player, dropId }). */
export const act = (action: string, body: Record<string, unknown> = {}) =>
  request(action, { method: "POST", body: JSON.stringify(body) });

async function json<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    return res.ok ? ((await res.json()) as T) : fallback;
  } catch {
    return fallback;
  }
}

export type PoolPlayer = BetaPlayer & { status?: string };
/** Every NFL player to pick from (public/beta/players.json, made by `npm run beta:players`). */
export const loadPool = () => json<PoolPlayer[]>("/beta/players.json", []);
export const loadSeed = () => json<BetaSeed | null>("/beta/seed.json", null);
export const loadLive = () => json<LivePoints | null>("/data/live-points.json", null);
