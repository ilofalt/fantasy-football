import type { HistoryGame } from "./types";

// Schedule Swap (League → Schedule Swap): what a manager's record would have been with someone else's
// schedule. Each week he keeps his own score and plays whoever the other manager played that week. In the
// week the two of them played each other, he plays the other manager instead (the usual rule, since he
// can't play himself). A manager with his own schedule gets his real record.

export type Result = "W" | "L" | "T";

export interface SwapWeek {
  week: number;
  opponent: string;
  /** His own score that week. */
  pf: number;
  pa: number;
  result: Result;
  /** How his real game that week went. */
  actual: Result;
}

export interface SwapRecord {
  w: number;
  l: number;
  t: number;
  weeks: SwapWeek[];
}

export interface SwapSeason {
  managers: string[];
  /** Each week's scores and pairings, by manager. */
  weeks: { week: number; score: Record<string, number>; opponent: Record<string, string> }[];
}

/** A season's regular-season weeks through `lastWeek`, ready to swap. */
export function swapSeason(games: readonly HistoryGame[], season: number, lastWeek: number): SwapSeason {
  const byWeek = new Map<number, SwapSeason["weeks"][number]>();
  const managers = new Set<string>();
  for (const g of games) {
    if (g.year !== season || g.type !== "regular" || g.week > lastWeek) continue;
    let w = byWeek.get(g.week);
    if (!w) byWeek.set(g.week, (w = { week: g.week, score: {}, opponent: {} }));
    w.score[g.a] = g.aScore;
    w.score[g.b] = g.bScore;
    w.opponent[g.a] = g.b;
    w.opponent[g.b] = g.a;
    managers.add(g.a);
    managers.add(g.b);
  }
  return { managers: [...managers], weeks: [...byWeek.values()].sort((a, b) => a.week - b.week) };
}

const resultOf = (pf: number, pa: number): Result => {
  const d = Math.round((pf - pa) * 100);
  return d > 0 ? "W" : d < 0 ? "L" : "T";
};

/** `manager`'s record with `schedule`'s opponents. */
export function swapRecord(season: SwapSeason, manager: string, schedule: string): SwapRecord {
  const rec: SwapRecord = { w: 0, l: 0, t: 0, weeks: [] };
  for (const { week, score, opponent } of season.weeks) {
    const theirs = opponent[schedule];
    const mine = opponent[manager];
    if (theirs === undefined || mine === undefined) continue;
    const opp = theirs === manager ? schedule : theirs;
    const pf = score[manager];
    const pa = score[opp];
    const result = resultOf(pf, pa);
    if (result === "W") rec.w++;
    else if (result === "L") rec.l++;
    else rec.t++;
    rec.weeks.push({ week, opponent: opp, pf, pa, result, actual: resultOf(pf, score[mine]) });
  }
  return rec;
}

/** "8-6", or "8-5-1" with a tie. */
export const recordText = (r: { w: number; l: number; t: number }) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`;

/** Wins, with a tie as half a win: what a record is ranked by. */
export const winsOf = (r: { w: number; t: number }) => r.w + r.t / 2;
