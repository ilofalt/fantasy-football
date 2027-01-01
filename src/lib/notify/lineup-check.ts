import { isOutStatus, leagueDay } from "@/lib/beta/engine";
import { eliminated, knockedOut, onBye, rulesOf } from "@/lib/beta/rules";
import type { BetaState } from "@/lib/beta/types";

// The lineup check (Isaiah, Dec 2026: "one lineup check push about 2 hours before each game day's first kickoff,
// listing everything wrong"): on each day with NFL games, 2 hours before the day's first kickoff, every manager
// whose lineup has something wrong that he can still fix hears what it is: a starting spot left empty, or a
// starter who won't play (on a bye, listed as Out, or in Second Season, his NFL team out of the playoffs). One
// push for all of it, and none for a lineup that's fine. For the beta and Second Season, where lineups are set
// in the app; the league site's are set on Yahoo.

/** How long before a game day's first kickoff the check goes out. */
export const LINEUP_CHECK_MS = 2 * 60 * 60 * 1000;

/** The week's NFL games by team, each with its kickoff (ISO). A team that isn't in it isn't playing. */
export type WeekGames = Readonly<Record<string, { start: string }>>;

/** Something wrong with a lineup: an empty starting spot, or a starter who won't play. */
export interface LineupIssue {
  kind: "empty" | "bye" | "out" | "gone";
  slot: string;
  /** The player in the spot (none for an empty one). */
  name?: string;
}

/** "2027-01-03": a day in league time (Mountain). */
const dayOf = (ms: number) => {
  const { y, m, d } = leagueDay(ms);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/**
 * The game day whose check is due now, if any: its first kickoff is no more than 2 hours off and hasn't come
 * yet. `day` names it, so each one goes out once.
 */
export function dueCheck(games: WeekGames, now: number): { day: string; first: number } | null {
  const first = new Map<string, number>();
  for (const g of Object.values(games)) {
    const at = Date.parse(g.start);
    if (!Number.isFinite(at)) continue;
    const day = dayOf(at);
    first.set(day, Math.min(first.get(day) ?? Infinity, at));
  }
  for (const [day, at] of first) if (now >= at - LINEUP_CHECK_MS && now < at) return { day, first: at };
  return null;
}

/** The league's week of NFL games: Second Season's round, or the regular season's week from the schedule. */
export function gamesOf(
  state: BetaState,
  schedule: { season: number; weeks: Record<string, WeekGames> },
): WeekGames | null {
  if (state.ss) return state.ss.games?.[String(state.week)] ?? null;
  return schedule.season === state.season ? (schedule.weeks[String(state.week)] ?? null) : null;
}

/**
 * What's wrong with a manager's lineup that he can still fix: every starting spot left empty, and every starter
 * whose game hasn't kicked off who won't play. `statusOf` is his injury report listing. In the order My Team's
 * spots go, empty spots first.
 */
export function lineupIssues(
  state: BetaState,
  manager: string,
  games: WeekGames,
  statusOf: (name: string) => string | undefined,
  now: number,
): LineupIssue[] {
  const team = state.teams[manager];
  if (!team) return [];
  const { starterSlots } = rulesOf(state);
  const starting = team.roster.filter((r) => r.slot !== "BN" && r.slot !== "IR");
  const out: LineupIssue[] = [];
  const open = new Map<string, number>();
  for (const slot of starterSlots) open.set(slot, (open.get(slot) ?? 0) + 1);
  for (const r of starting) open.set(r.slot, (open.get(r.slot) ?? 0) - 1);
  for (const [slot, n] of open) for (let i = 0; i < n; i++) out.push({ kind: "empty", slot });
  for (const r of starting) {
    const game = games[r.team];
    // His game has started: he can't be moved.
    if (game && Date.parse(game.start) <= now) continue;
    if (state.ss && eliminated(state, r)) out.push({ kind: "gone", slot: r.slot, name: r.name });
    else if (state.ss ? onBye(state, r) : !game) out.push({ kind: "bye", slot: r.slot, name: r.name });
    else if (isOutStatus(statusOf(r.name))) out.push({ kind: "out", slot: r.slot, name: r.name });
  }
  return out;
}

/** Whose lineups are checked: everyone in the beta; in Second Season, once the 7 are picked, everyone still in. */
export const checkedManagers = (state: BetaState): string[] =>
  state.ss && (!state.ss.cut || state.ss.done) ? [] : Object.keys(state.teams).filter((m) => !knockedOut(state, m));

/** One issue in a few words, as My Team's problem bar says it: "Kelce is Out", "Empty FLEX", "Nacua on a bye". */
export function issueText(x: LineupIssue): string {
  const last = (x.name ?? "").split(" ").slice(1).join(" ") || x.name || "";
  switch (x.kind) {
    case "empty":
      return `Empty ${x.slot === "W/R/T" ? "FLEX" : x.slot}`;
    case "bye":
      return `${last} on a bye`;
    case "gone":
      return `${last}'s team is out of the playoffs`;
    default:
      return `${last} is Out`;
  }
}

/** "11:00 AM", in league time. */
export const kickoffTime = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-US", { timeZone: "America/Denver", hour: "numeric", minute: "2-digit" });
