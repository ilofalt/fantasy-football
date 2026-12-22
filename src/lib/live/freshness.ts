import type { LivePoints } from "./types";

// How fresh the live points are, in a line for the matchups page: "Live points updated 40s ago", or a
// warning when ESPN is behind. The scoreboard Lambda writes the file every minute while a game is on;
// a game ESPN didn't answer for keeps its last points and says when they're from (LiveGame.pointsAt).

/** Older than this while a game is on, the whole file is behind (the Lambda or ESPN's scoreboard is stuck). */
export const BEHIND_MS = 3 * 60_000;

export type Freshness = { level: "ok" | "slow" | "behind"; text: string };

export function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return `${h} hr ${m % 60 ? `${m % 60} min ` : ""}ago`;
}

const time = (s: string | undefined) => Date.parse(s ?? "") || 0;

/** Null when no game is on (nothing is changing, so there's nothing to say). */
export function freshness(live: LivePoints | null | undefined, now: number): Freshness | null {
  if (!live) return null;
  const on = Object.values(live.games).filter((g) => g.state === "in");
  if (!on.length) return null;
  const updated = time(live.updatedAt);
  if (now - updated > BEHIND_MS)
    return {
      level: "behind",
      text: `Live points haven't updated since ${ago(now - updated)}. They'll catch up when ESPN answers.`,
    };
  // Each held game once (both teams carry the mark), oldest points first.
  const held = new Map<string, number>();
  for (const [team, g] of Object.entries(live.games)) {
    if (g.state !== "in" || !g.pointsAt) continue;
    const pair = [team, g.opp ?? ""].sort().join("–").replace(/–$/, "");
    held.set(pair, time(g.pointsAt));
  }
  if (held.size) {
    const [[pair, at]] = [...held].sort((a, b) => a[1] - b[1]);
    const more = held.size > 1 ? ` and ${held.size - 1} more game${held.size > 2 ? "s" : ""}` : "";
    return { level: "slow", text: `ESPN is slow on ${pair}${more}: those points are from ${ago(now - at)}.` };
  }
  return { level: "ok", text: `Live points updated ${ago(now - updated)}` };
}
