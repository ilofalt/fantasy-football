import { liveProjected } from "./progress";

// What makes a player's live points stand out: whether he's ahead of his projection, and what just
// happened to him from one live update to the next (src/components/beta/LivePlay.tsx shows both).

export type Pace = "over" | "under";

/**
 * Whether a player whose game is on is ahead of or behind his projection, by the clock: 6 points at
 * halftime on a 10-point projection is ahead. Null while he's about on pace (within a point, or a tenth
 * of a bigger projection), so nobody turns red for a quiet first drive.
 */
export function paceOf(points: number, projected: number | null, left: number): Pace | null {
  if (projected === null) return null;
  const ahead = liveProjected(points, projected, left) - projected;
  const close = Math.max(1, projected * 0.1);
  return ahead >= close ? "over" : ahead <= -close ? "under" : null;
}

/** Touchdowns in a scoring line: "212 Pass Yds, 2 Pass TD, 1 Rush TD" is 3. A defense's are "1 TD" and "1 Ret TD". */
export function touchdowns(line: string | undefined): number {
  return [...(line ?? "").matchAll(/(\d+) (?:\w+ )?TD\b/g)].reduce((n, m) => n + Number(m[1]), 0);
}

export interface Play {
  kind: "td" | "up" | "down";
  /** Fantasy points it was worth. */
  delta: number;
}

/** What one live update did for a player, or null if his points didn't move. */
export function playBetween(was: { points: number; tds: number }, now: { points: number; tds: number }): Play | null {
  const delta = Math.round((now.points - was.points) * 100) / 100;
  if (delta === 0) return null;
  if (delta < 0) return { kind: "down", delta };
  return { kind: now.tds > was.tds ? "td" : "up", delta };
}
