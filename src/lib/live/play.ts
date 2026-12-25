import rules from "../../../rules/scoring.json";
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

/** The same once his game is over: above or below his projection, however close. Null only if he hit it exactly. */
export function resultOf(points: number, projected: number | null): Pace | null {
  if (projected === null || points === projected) return null;
  return points > projected ? "over" : "under";
}

/** The touchdowns in a scoring line. "TD" by itself is a defense's. */
export const TD_KINDS = ["Pass TD", "Rush TD", "Rec TD", "Ret TD", "TD"] as const;

/** How many of each kind a line has, in TD_KINDS order: "212 Pass Yds, 2 Pass TD, 1 Rush TD" is [2, 1, 0, 0, 0]. */
export function touchdownCounts(line: string | undefined): number[] {
  const parts = (line ?? "").split(", ").map((p) => /^(\d+) (.+)$/.exec(p));
  return TD_KINDS.map((k) => Number(parts.find((m) => m?.[2] === k)?.[1] ?? 0));
}

const { offense, defense } = rules;
const PLAYER_TD = [
  offense.passingTouchdown,
  offense.rushingTouchdown,
  offense.receivingTouchdown,
  offense.returnTouchdown,
  0,
];
const DEFENSE_TD = [0, 0, 0, defense.kickoffOrPuntReturnTouchdown, defense.touchdown];

/**
 * What the touchdowns he has now and didn't before are worth on their own (4 for a pass, 6 for a run or a
 * catch), without the yards that came with them. 0 with no new one.
 */
export function newTouchdownPoints(was: number[], now: number[], isDefense: boolean): number {
  const worth = isDefense ? DEFENSE_TD : PLAYER_TD;
  return now.reduce((sum, n, i) => sum + Math.max(0, n - (was[i] ?? 0)) * worth[i], 0);
}

/** A run, catch or completion this long gets a banner. */
export const BIG_YARDS = 20;

const BIG = [
  { by: "catch", box: /(\d+) rec, (-?\d+) yds/, yardsPerPoint: offense.receivingYardsPerPoint },
  { by: "run", box: /(\d+) car, (-?\d+) yds/, yardsPerPoint: offense.rushingYardsPerPoint },
  { by: "pass", box: /(\d+)\/\d+, (-?\d+) yds/, yardsPerPoint: offense.passingYardsPerPoint },
] as const;

export interface BigPlay {
  kind: "big";
  by: (typeof BIG)[number]["by"];
  yards: number;
  /** What the yards are worth. (A first down's half point comes later: ESPN posts those a few minutes behind.) */
  points: number;
}

/**
 * The 20-yard play between two readings of his box score ("4 tgt, 3 rec, 56 yds"), if there was one. Only
 * when exactly one catch, carry or completion came in: with two (a phone waking up, say), the yards could be
 * two short ones.
 */
export function bigPlayBetween(was: string | undefined, now: string | undefined): BigPlay | null {
  for (const { by, box, yardsPerPoint } of BIG) {
    const [n0, y0] = (box.exec(was ?? "")?.slice(1) ?? [0, 0]).map(Number);
    const [n1, y1] = (box.exec(now ?? "")?.slice(1) ?? [0, 0]).map(Number);
    const yards = y1 - y0;
    if (n1 - n0 === 1 && yards >= BIG_YARDS)
      return { kind: "big", by, yards, points: Math.round((yards / yardsPerPoint) * 100) / 100 };
  }
  return null;
}

export type Play =
  | {
      kind: "td" | "up" | "down";
      /** A touchdown: what the touchdown is worth. Anything else: how far his points moved. */
      points: number;
    }
  | BigPlay;

export interface Reading {
  points: number;
  line?: string;
  box?: string;
}

/** What one live update did for a player, or null if his points didn't move. */
export function playBetween(was: Reading, now: Reading, isDefense: boolean): Play | null {
  const td = newTouchdownPoints(touchdownCounts(was.line), touchdownCounts(now.line), isDefense);
  if (td > 0) return { kind: "td", points: td };
  const moved = Math.round((now.points - was.points) * 100) / 100;
  if (moved === 0) return null;
  // Not one that ended with him losing the ball and points for it.
  if (moved > 0) return bigPlayBetween(was.box, now.box) ?? { kind: "up", points: moved };
  return { kind: "down", points: moved };
}
