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

export interface Swing {
  manager: string;
  schedule: string;
  real: SwapRecord;
  swapped: SwapRecord;
  /** Wins gained (negative: lost) by the swap. */
  diff: number;
}

export interface ScheduleEffect {
  schedule: string;
  /** The wins the other teams would gain with it, on average (negative: lose). */
  average: number;
  better: number;
  worse: number;
  /** Whom it helps most (easiest) or hurts most (toughest). */
  most: Swing;
}

export interface Extremes {
  /** Every swap tied for the biggest gain, the most lopsided record first. */
  boost: Swing[];
  /** Every swap tied for the biggest loss, the most lopsided record first. */
  drop: Swing[];
  easiest: ScheduleEffect;
  toughest: ScheduleEffect;
}

/** The most lopsided swaps and schedules of a season, or null with fewer than two teams. */
export function extremes(season: SwapSeason): Extremes | null {
  const { managers } = season;
  if (managers.length < 2) return null;
  const real = Object.fromEntries(managers.map((m) => [m, swapRecord(season, m, m)]));
  const swings: Swing[] = [];
  for (const manager of managers)
    for (const schedule of managers) {
      if (manager === schedule) continue;
      const swapped = swapRecord(season, manager, schedule);
      swings.push({ manager, schedule, real: real[manager], swapped, diff: winsOf(swapped) - winsOf(real[manager]) });
    }
  const top = Math.max(...swings.map((s) => s.diff));
  const bottom = Math.min(...swings.map((s) => s.diff));
  // A tie goes to the most striking record: the best one a boost makes, the worst one a drop leaves.
  const boost = swings.filter((s) => s.diff === top).sort((a, b) => winsOf(b.swapped) - winsOf(a.swapped));
  const drop = swings.filter((s) => s.diff === bottom).sort((a, b) => winsOf(a.swapped) - winsOf(b.swapped));
  const effects = managers.map((schedule) => {
    const with_ = swings.filter((s) => s.schedule === schedule);
    return {
      schedule,
      average: with_.reduce((t, s) => t + s.diff, 0) / with_.length,
      better: with_.filter((s) => s.diff > 0).length,
      worse: with_.filter((s) => s.diff < 0).length,
      swings: with_,
    };
  });
  const effect = (e: (typeof effects)[number], pick: (a: Swing, b: Swing) => number): ScheduleEffect => ({
    schedule: e.schedule,
    average: e.average,
    better: e.better,
    worse: e.worse,
    most: [...e.swings].sort(pick)[0],
  });
  const byAverage = [...effects].sort((a, b) => b.average - a.average);
  return {
    boost,
    drop,
    easiest: effect(byAverage[0], (a, b) => b.diff - a.diff),
    toughest: effect(byAverage[byAverage.length - 1], (a, b) => a.diff - b.diff),
  };
}
