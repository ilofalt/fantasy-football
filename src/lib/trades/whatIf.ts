import { standingsFrom } from "@/content/standings";
import type { HistoryGame } from "@/lib/history/types";
import { REGULAR_SEASON_WEEKS } from "@/lib/season/config";
import { findInWeek, splitPosition } from "@/lib/weekly/players";
import type { WeekData, WeeklyPlayer } from "@/lib/weekly/types";
import type { Trade, TradedPlayer } from "./types";

// "What if the trade never happened": each side's lineup, week by week, rebuilt without it, and what
// that would have done to his games, his record and his playoff seed.
//
// Everything a manager actually did stays. Without the trade, the players he got are gone and the
// players he gave up are back on his roster:
//  - a spot one of the players he got was starting in goes to the best-projected player who can play
//    it, from the players he gave up and his bench;
//  - a player he gave up also starts over one of his other starters when Yahoo projected him higher.
// Yahoo's projections pick the lineup (what a manager could see), the real points score it. Weeks
// count from the first lineups on file (Week 6) until he traded one of the players on, since the next
// trade takes it from there. Each trade is judged on its own: every other trade still happens.

export type Result = "W" | "L" | "T";

export interface WhatIfWeek {
  week: number;
  /** His score, as it was and without the trade. */
  actual: number;
  without: number;
  /** His game that week (none on a playoff bye). */
  opponent: string | null;
  oppActual: number | null;
  oppWithout: number | null;
  result: Result | null;
  /** Null when there's no game to compare: a bye, or a playoff game whose bracket would have been different. */
  resultWithout: Result | null;
  /** After the regular season. */
  postseason: boolean;
  /** Who'd have started instead of whom: "Stefon Diggs in for Ollie Gordon II". */
  changes: string[];
}

export interface WhatIfSide {
  manager: string;
  weeks: WhatIfWeek[];
  /** Why the comparison ends before the newest week, if it does. */
  stopped: string | null;
  /** Starting-lineup points the trade added; negative when it cost him. */
  pointsGained: number;
  /** Games won with it minus games won without it, regular season (a tie is half). */
  winsGained: number;
  /** Final regular-season record and seed, as they were and without the trade. */
  record: string;
  recordWithout: string;
  seed: number;
  seedWithout: number;
}

const FLEX = ["RB", "WR", "TE"];
const fits = (pos: string, slot: string) => (slot === "W/R/T" ? FLEX.includes(pos) : pos === slot);
const isStarter = (slot: string) => slot !== "BN" && slot !== "IR";
const round2 = (n: number) => Math.round(n * 100) / 100;
const resultOf = (mine: number, theirs: number): Result => (mine > theirs ? "W" : mine < theirs ? "L" : "T");
const value = (r: Result | null) => (r === "W" ? 1 : r === "T" ? 0.5 : 0);

interface Candidate {
  name: string;
  pos: string;
  proj: number;
  pts: number;
  gaveUp: boolean;
}

const fromFile = (p: WeeklyPlayer): Candidate => ({
  name: p.name,
  pos: p.position,
  proj: p.projected ?? 0,
  pts: p.points ?? 0,
  gaveUp: false,
});

/**
 * A player he gave up, in one week: his real points, and Yahoo's projection when he was on a roster.
 * On waivers he has none, so his average in the trade's weeks stands in for it.
 */
function gaveUpCandidate(p: TradedPlayer, idx: number, week: WeekData): Candidate {
  const { pos } = splitPosition(p.position);
  const pts = p.weeklyPointsSinceTrade[idx];
  const played = p.weeklyPointsSinceTrade.filter((v): v is number => v !== null);
  const average = played.length ? played.reduce((a, b) => a + b, 0) / played.length : 0;
  const line = findInWeek(week, p.name, p.position);
  return {
    name: p.name,
    pos,
    // A bye: nothing to start.
    proj: pts === null ? 0 : (line?.projected ?? average),
    pts: pts ?? 0,
    gaveUp: true,
  };
}

/** One manager's starters in one week without the trade, and how the score moves. */
function lineupWithout(
  players: WeeklyPlayer[],
  got: Set<string>,
  gaveUp: Candidate[],
): { delta: number; changes: string[] } {
  const starters = players.filter((p) => isStarter(p.slot));
  const slots = starters.map((p) => p.slot);
  const lineup: (Candidate | null)[] = starters.map((p) => (got.has(p.name) ? null : fromFile(p)));
  const onRoster = new Set(players.map((p) => p.name));
  const pool: Candidate[] = [
    // A player he gave up who's back on his roster anyway is already counted there.
    ...gaveUp.filter((c) => !onRoster.has(c.name)),
    ...players.filter((p) => p.slot === "BN" && !got.has(p.name)).map(fromFile),
  ];
  const take = (c: Candidate) => pool.splice(pool.indexOf(c), 1);

  // The spots the players he got were starting in: position spots first, then the flex.
  const open = lineup.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  open.sort((a, b) => Number(slots[a] === "W/R/T") - Number(slots[b] === "W/R/T"));
  for (const i of open) {
    const best = pool.filter((c) => fits(c.pos, slots[i])).sort((a, b) => b.proj - a.proj)[0];
    if (best) {
      lineup[i] = best;
      take(best);
    }
  }
  // A player he gave up who was projected higher than one of his starters plays instead.
  for (const g of pool.filter((c) => c.gaveUp).sort((a, b) => b.proj - a.proj)) {
    const worst = lineup
      .map((c, i) => ({ c, i }))
      .filter(({ c, i }) => c && !c.gaveUp && fits(g.pos, slots[i]))
      .sort((a, b) => a.c!.proj - b.c!.proj)[0];
    if (worst && g.proj > worst.c!.proj) lineup[worst.i] = g;
  }

  const actual = starters.reduce((s, p) => s + (p.points ?? 0), 0);
  const without = lineup.reduce((s, c) => s + (c?.pts ?? 0), 0);
  const changes = starters.flatMap((p, i) =>
    lineup[i]?.name === p.name ? [] : [`${lineup[i]?.name ?? "Nobody"} in for ${p.name}`],
  );
  return { delta: without - actual, changes };
}

/** The first week after `side` traded one of the players it got in `trade` on to someone else, if it did. */
function tradedOn(
  trade: Trade,
  manager: string,
  got: string[],
  all: readonly Trade[],
): { week: number; text: string } | null {
  const start = trade.weeksCounted[0];
  let first: { week: number; text: string } | null = null;
  for (const t of all) {
    if (t.id === trade.id || !(t.weeksCounted[0] > start)) continue;
    const from = t.sides.find((s) => s.manager === manager);
    const to = t.sides.find((s) => s.manager !== manager);
    if (!from || !to) continue;
    const moved = to.received.find((p) => got.includes(p.name));
    if (moved && (!first || t.weeksCounted[0] < first.week))
      first = {
        week: t.weeksCounted[0],
        text: `Through Week ${t.weeksCounted[0] - 1}: ${manager} traded ${moved.name} to ${to.manager} after that.`,
      };
  }
  return first;
}

/** Both sides of one trade, as they were and without it. */
export function whatIf(
  trade: Trade,
  all: readonly Trade[],
  weeks: readonly WeekData[],
  games: readonly HistoryGame[],
  season: number,
): [WhatIfSide, WhatIfSide] {
  const byWeek = new Map(weeks.map((w) => [w.week, w]));
  const perSide = trade.sides.map((side, s) => {
    const other = trade.sides[1 - s];
    const got = side.received.map((p) => p.name);
    const stop = tradedOn(trade, side.manager, got, all);
    const deltas = new Map<number, { delta: number; changes: string[] }>();
    trade.weeksCounted.forEach((wk, idx) => {
      const week = byWeek.get(wk);
      const team = week?.teams.find((t) => t.manager === side.manager);
      if (!week || !team || (stop && wk >= stop.week)) return;
      const gaveUp = other.received.map((p) => gaveUpCandidate(p, idx, week));
      deltas.set(wk, lineupWithout(team.players, new Set(got), gaveUp));
    });
    return { manager: side.manager, stop, deltas };
  });

  const scoreOf = (manager: string, wk: number) =>
    byWeek.get(wk)?.teams.find((t) => t.manager === manager)?.points ?? null;
  const deltaOf = (manager: string, wk: number) =>
    perSide.find((p) => p.manager === manager)?.deltas.get(wk)?.delta ?? 0;

  // The regular season without the trade: both teams' scores move in the weeks compared.
  const without = games.map((g) =>
    g.year !== season || g.type !== "regular"
      ? g
      : { ...g, aScore: round2(g.aScore + deltaOf(g.a, g.week)), bScore: round2(g.bScore + deltaOf(g.b, g.week)) },
  );
  const table = standingsFrom(games as HistoryGame[], season).rows;
  const tableWithout = standingsFrom(without, season).rows;
  const line = (rows: typeof table, manager: string) => {
    const i = rows.findIndex((r) => r.manager === manager);
    const r = rows[i];
    return { seed: i + 1, record: r ? (r.ties ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins}-${r.losses}`) : "" };
  };

  // A different seed for either team means different playoff games, so those can't be compared.
  const sameBracket = trade.sides.every((s) => line(table, s.manager).seed === line(tableWithout, s.manager).seed);

  const sides = perSide.map(({ manager, stop, deltas }): WhatIfSide => {
    const list: WhatIfWeek[] = [...deltas.entries()]
      .sort(([a], [b]) => a - b)
      .map(([wk, { delta, changes }]) => {
        const actual = scoreOf(manager, wk) ?? 0;
        const postseason = wk > REGULAR_SEASON_WEEKS;
        const pair = byWeek.get(wk)?.matchups.find((m) => m.includes(manager));
        const opponent = pair ? (pair[0] === manager ? pair[1] : pair[0]) : null;
        const oppActual = opponent ? scoreOf(opponent, wk) : null;
        const comparable = oppActual !== null && (!postseason || sameBracket);
        const oppWithout = comparable ? round2(oppActual + deltaOf(opponent!, wk)) : null;
        const mine = round2(actual + delta);
        return {
          week: wk,
          actual,
          without: mine,
          opponent,
          oppActual,
          oppWithout,
          result: oppActual === null ? null : resultOf(actual, oppActual),
          resultWithout: oppWithout === null ? null : resultOf(mine, oppWithout),
          postseason,
          changes,
        };
      });
    const regular = list.filter((w) => !w.postseason);
    const now = line(table, manager);
    const then = line(tableWithout, manager);
    return {
      manager,
      weeks: list,
      stopped: stop?.text ?? null,
      pointsGained: round2(list.reduce((s, w) => s + w.actual - w.without, 0)),
      winsGained: regular.reduce((s, w) => s + value(w.result) - value(w.resultWithout), 0),
      record: now.record,
      recordWithout: then.record,
      seed: now.seed,
      seedWithout: then.seed,
    };
  });
  return [sides[0], sides[1]];
}

const wins = (n: number) => {
  const v = Math.abs(n);
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ${v === 1 ? "win" : "wins"}`;
};

/** Worth it or not, for one side: games first, then points. `short` is for the list of trades. */
export function verdictOf(s: WhatIfSide): { text: string; short: string; tone: "good" | "bad" | "even" } {
  if (s.winsGained > 0)
    return { text: `Worth it: ${wins(s.winsGained)} more`, short: `worth it, +${wins(s.winsGained)}`, tone: "good" };
  if (s.winsGained < 0)
    return {
      text: `Not worth it: cost him ${wins(s.winsGained)}`,
      short: `not worth it, −${wins(s.winsGained)}`,
      tone: "bad",
    };
  if (s.pointsGained >= 5)
    return { text: "Helped, but didn't change a game", short: "helped, no games changed", tone: "even" };
  if (s.pointsGained <= -5)
    return { text: "Hurt, but didn't change a game", short: "hurt, no games changed", tone: "even" };
  return { text: "Made no difference", short: "no difference", tone: "even" };
}
