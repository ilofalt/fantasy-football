import rules from "../../../rules/scoring.json";
import { liveProjected } from "./progress";
import type { LiveEntry } from "./types";

// What makes a player's live points stand out: whether he's ahead of his projection, and what just
// happened to him from one live update to the next (src/components/beta/LivePlay.tsx shows both).

export type Pace = "over" | "under";

/**
 * Whether a player whose game is on is ahead of or behind his projection, by the clock: 6 points at
 * halftime on a 10-point projection is ahead. Null while he's about on pace (within a point, or a tenth
 * of a bigger projection), so nobody turns red for a quiet first drive. `under` widens the red side to that
 * share of his projection.
 */
export function paceOf(points: number, projected: number | null, left: number, under = 0.1): Pace | null {
  if (projected === null) return null;
  const ahead = liveProjected(points, projected, left) - projected;
  const close = Math.max(1, projected * 0.1);
  return ahead >= close ? "over" : ahead <= -Math.max(close, projected * under) ? "under" : null;
}

/**
 * The same once his game is over: above or below his projection. Above by any amount is over. Below is under
 * unless it's within `close` (a share of the projection: 0.15 lets him finish up to 15% short and still
 * count as having done about what he was projected). Null when he's neither.
 */
export function resultOf(points: number, projected: number | null, close = 0): Pace | null {
  if (projected === null || points === projected) return null;
  if (points > projected) return "over";
  return points < projected - projected * close ? "under" : null;
}

/**
 * Whether a whole team is ahead of or behind its pre-game projection: its projection now (points so far plus
 * what's still to play) against what it was projected before kickoff. Within a point either way it's on pace,
 * so a team doesn't flash red the moment its first starter takes the field. `close` widens the "under" side
 * to that share of the projection (0.15: up to 15% short is still about what it was projected).
 */
export function teamPaceOf(now: number, before: number, close = 0): Pace | null {
  const ahead = now - before;
  return ahead >= 1 ? "over" : ahead <= -Math.max(1, before * close) ? "under" : null;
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

/** A mistake that costs him points: a lost fumble, an interception thrown, a missed field goal or extra point. */
export type Blunder = "fumble" | "int" | "fg" | "xp";

/** How each shows in a scoring line ("1 Fum Lost", "2 FG Missed", "1 PAT Miss"), and what one costs, in BLUNDERS order. */
export const BLUNDERS: { what: Blunder; label: RegExp; points: number }[] = [
  { what: "fumble", label: /^Fum Lost$/, points: offense.fumbleLost },
  { what: "int", label: /^Int$/, points: offense.interception },
  // How long a miss was isn't in the line: the league charges the same at any distance.
  { what: "fg", label: /^FG Miss(ed)?$/, points: rules.kicker.fieldGoalMissed.at(-1)!.points },
  { what: "xp", label: /^PAT Miss(ed)?$/, points: rules.kicker.pointAfterMissed },
];

export interface BadPlay {
  kind: "bad";
  what: Blunder;
  /** What it cost (below 0). */
  points: number;
  /** How many of them he has now, which tells this one from his next. */
  count: number;
}

/**
 * How many of each mistake a line has, in BLUNDERS order: "212 Pass Yds, 2 Int, 1 Fum Lost" is [1, 2, 0, 0].
 * A defense's are all 0: its "Int" is one it made, which is good for it.
 */
export function blunderCounts(line: string | undefined, isDefense = false): number[] {
  const parts = isDefense ? [] : (line ?? "").split(", ").map((p) => /^(\d+) (.+)$/.exec(p));
  return BLUNDERS.map(({ label }) => parts.reduce((n, m) => (m && label.test(m[2]) ? n + Number(m[1]) : n), 0));
}

/** The newest mistake between two readings of his scoring line, if any. */
export function badPlayBetween(was: string | undefined, now: string | undefined, isDefense: boolean): BadPlay | null {
  const [n0, n1] = [blunderCounts(was, isDefense), blunderCounts(now, isDefense)];
  const i = n1.findIndex((n, k) => n > n0[k]);
  if (i < 0) return null;
  const { what, points } = BLUNDERS[i];
  return { kind: "bad", what, points: points * (n1[i] - n0[i]), count: n1[i] };
}

/** A 50+ yard touchdown or field goal, or a pick-six (LiveEntry.long): its own banner, above a touchdown's. */
export interface LongPlay {
  kind: "long";
  what: "td" | "fg" | "pick6";
  /** How long (a pick-six's isn't known). */
  yards: number | null;
  /** What it's worth, when it came in with its points: 0 when its distance came in after them. */
  points: number;
  /** How many of them he has now, which tells this one from his next. */
  count: number;
}

/** The newest long one between two readings, if any. */
export function longPlayBetween(was: LiveEntry["long"], now: LiveEntry["long"]): Omit<LongPlay, "points"> | null {
  const kinds = [
    ["td", now?.td?.length ?? 0, was?.td?.length ?? 0, now?.td?.at(-1)],
    ["pick6", now?.pick6 ?? 0, was?.pick6 ?? 0, null],
    ["fg", now?.fg?.length ?? 0, was?.fg?.length ?? 0, now?.fg?.at(-1)],
  ] as const;
  const hit = kinds.find(([, n, n0]) => n > n0);
  return hit ? { kind: "long", what: hit[0], yards: hit[3] ?? null, count: hit[1] } : null;
}

export type Play =
  | {
      kind: "td" | "up" | "down";
      /** A touchdown: what the touchdown is worth. Anything else: how far his points moved. */
      points: number;
    }
  | BigPlay
  | BadPlay
  | LongPlay;

export interface Reading {
  points: number;
  line?: string;
  box?: string;
  long?: LiveEntry["long"];
}

/** What one live update did for a player, or null if his points didn't move. */
export function playBetween(was: Reading, now: Reading, isDefense: boolean): Play | null {
  const td = newTouchdownPoints(touchdownCounts(was.line), touchdownCounts(now.line), isDefense);
  const moved = Math.round((now.points - was.points) * 100) / 100;
  // A long one shows over the touchdown it was (ESPN's play-by-play can bring its distance a little later).
  const long = longPlayBetween(was.long, now.long);
  if (long) return { ...long, points: Math.max(0, long.what === "fg" ? moved : td || moved) };
  if (td > 0) return { kind: "td", points: td };
  const bad = badPlayBetween(was.line, now.line, isDefense);
  if (bad) return bad;
  if (moved === 0) return null;
  // Not one that ended with him losing the ball and points for it.
  if (moved > 0) return bigPlayBetween(was.box, now.box) ?? { kind: "up", points: moved };
  return { kind: "down", points: moved };
}
