import type { BracketGame, PostseasonBracket } from "@/content/postseason";
import type { HistoryGame } from "@/lib/history/types";
import { seedingOf, weekScore } from "./engine";
import { bracketByes, bracketPairs, ROUNDS } from "./rules";
import { LAST_WEEK, REGULAR_SEASON_WEEKS, type BetaState, type Bracket } from "./types";

// The whole season's schedule, Week 1 through 17, in one place. Weeks the beta has games for come from the
// beta. Weeks played on Yahoo before the beta started come from the league history. Postseason weeks not set
// up yet show the bracket's placeholders ("Lowest remaining seed"), with the seeds filled in once known.

export interface ScheduleSide {
  /** The manager, or null while the bracket hasn't decided who plays here. */
  manager: string | null;
  /** What to call this side while it's undecided, e.g. "Semifinal winner" or "3 seed". */
  label: string;
  /** Final score, or null if the game isn't final. */
  score: number | null;
}

export interface ScheduleGame {
  week: number;
  sides: [ScheduleSide, ScheduleSide];
  bracket?: Bracket;
  /** A placement game: the place the winner takes. */
  place?: number;
  /** Where the game lives: the beta's own games, Yahoo's (before the beta), or not set up yet. */
  source: "beta" | "yahoo" | "tbd";
}

export interface ScheduleWeek {
  week: number;
  kind: "regular" | "postseason";
  games: ScheduleGame[];
  /** Managers with no game this week (playoff and Toilet Bowl byes). Empty while the week has placeholders. */
  byes: string[];
}

/** Second Season: a spot nobody has won yet, "Noah or Ray" while it's down to two. */
export const openSpot = (side: readonly string[]) => (side.length === 2 ? side.join(" or ") : "To be decided");

const BRACKET_OF: Record<HistoryGame["type"], Bracket | undefined> = {
  regular: undefined,
  playoff: "playoffs",
  consolation: "toiletbowl",
};

export function seasonSchedule(
  state: BetaState,
  yahooGames: readonly HistoryGame[],
  brackets: { playoffs: PostseasonBracket; toiletbowl: PostseasonBracket },
): ScheduleWeek[] {
  const managers = Object.keys(state.teams);
  // Second Season: its four rounds, from its bracket.
  if (state.ss)
    return ROUNDS.map(({ week }) => {
      const games = bracketPairs(state, week)
        .filter(([a, b]) => a.length && b.length)
        .map((pair): ScheduleGame => {
          const known = pair.every((side) => side.length === 1);
          const sides = pair.map((side) =>
            side.length === 1
              ? { manager: side[0], label: side[0], score: weekScore(state, week, side[0]) }
              : { manager: null, label: openSpot(side), score: null },
          );
          return { week, source: known ? "beta" : "tbd", sides: sides as [ScheduleSide, ScheduleSide] };
        });
      return { week, kind: "regular", games, byes: bracketByes(state, week) };
    });
  const seeded = seedingOf(state);
  // Seeds only mean something once the regular season is over.
  const seedReady =
    Object.values(state.teams).every((t) => t.base.w + t.base.l + t.base.t >= REGULAR_SEASON_WEEKS) ||
    state.week > REGULAR_SEASON_WEEKS;
  const bySeed = (seed: number) => (seedReady ? (seeded.find((t) => t.seed === seed)?.manager ?? null) : null);
  const weeks: ScheduleWeek[] = [];

  for (let week = 1; week <= LAST_WEEK; week++) {
    const kind = week <= REGULAR_SEASON_WEEKS ? "regular" : "postseason";
    let games: ScheduleGame[] = [];
    const beta = state.matchups[String(week)];
    const yahoo = yahooGames.filter((g) => g.year === state.season && g.week === week);
    if (beta?.length) {
      games = beta.map(([a, b, bracket, place]) => ({
        week,
        source: "beta",
        ...(bracket ? { bracket } : {}),
        ...(place ? { place } : {}),
        sides: [
          { manager: a, label: a, score: weekScore(state, week, a) },
          { manager: b, label: b, score: weekScore(state, week, b) },
        ],
      }));
    } else if (yahoo.length) {
      games = yahoo.map((g) => {
        const bracket = BRACKET_OF[g.type];
        return {
          week,
          source: "yahoo",
          ...(bracket ? { bracket } : {}),
          sides: [
            { manager: g.a, label: g.a, score: g.aScore },
            { manager: g.b, label: g.b, score: g.bScore },
          ],
        };
      });
    } else if (kind === "postseason") {
      for (const key of ["playoffs", "toiletbowl"] as const) {
        const round = brackets[key].rounds.find((r) => r.week === week);
        for (const g of round?.games ?? []) games.push(placeholder(week, key, g, bySeed));
        for (const g of brackets[key].placement ?? [])
          if (g.week === week) games.push({ ...placeholder(week, key, g, bySeed), place: g.place });
      }
    }
    const playing = new Set(games.flatMap((g) => g.sides.map((s) => s.manager)));
    const settled = games.every((g) => g.sides.every((s) => s.manager));
    const byes = games.length && settled ? managers.filter((m) => !playing.has(m)) : [];
    weeks.push({ week, kind, games, byes });
  }
  return weeks;
}

function placeholder(
  week: number,
  bracket: Bracket,
  g: BracketGame,
  bySeed: (seed: number) => string | null,
): ScheduleGame {
  const side = (slot: BracketGame["slots"][number]): ScheduleSide => {
    if ("label" in slot) return { manager: null, label: slot.label, score: null };
    const manager = bySeed(slot.seed);
    return { manager, label: manager ?? `${slot.seed} seed`, score: null };
  };
  return { week, bracket, source: "tbd", sides: [side(g.slots[0]), side(g.slots[1])] };
}

/** One manager's game in a week, with them on the first side, or null for a bye or a week not set up. */
export function gameFor(week: ScheduleWeek, manager: string): ScheduleGame | null {
  for (const g of week.games) {
    if (g.sides[0].manager === manager) return g;
    if (g.sides[1].manager === manager) return { ...g, sides: [g.sides[1], g.sides[0]] };
  }
  return null;
}

/** "W", "L" or "T" for the first side, or null if the game isn't final. */
export function resultOf(g: ScheduleGame): "W" | "L" | "T" | null {
  const [a, b] = g.sides.map((s) => s.score);
  if (a === null || b === null) return null;
  return a > b ? "W" : a < b ? "L" : "T";
}
