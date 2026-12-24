import type { LivePoints } from "../../src/lib/live/types";

// ESPN's scoring for the week, the same data/live-points.json the Matchups tab uses (the scoreboard Lambda
// writes it every few seconds while games are on). The beta reads it to score the week automatically.
// Cached for 10 seconds.
// If it can't be read, nothing is scored this time and the next request tries again.

const ORIGIN = process.env.SITE_ORIGIN || "https://ff.isaiahofalt.com";
const TTL_MS = 10_000;

let cache: { at: number; live: LivePoints | null } | null = null;

export async function getLive(now = Date.now()): Promise<LivePoints | null> {
  if (cache && now - cache.at < TTL_MS) return cache.live;
  try {
    const res = await fetch(`${ORIGIN}/data/live-points.json`, { signal: AbortSignal.timeout(6_000) });
    if (!res.ok) throw new Error(String(res.status));
    const live = (await res.json()) as LivePoints;
    cache = { at: now, live };
    return live;
  } catch {
    return cache?.live ?? null;
  }
}
