import { placeLabel, type BracketGame, type PostseasonBracket, type Slot } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";
import { fillBracket, type Results } from "@/lib/season/auto";
import { standings, weekScore } from "./engine";
import { bracketByes, bracketPairs, ROUNDS, seedOf } from "./rules";
import { openSpot } from "./schedule";
import type { BetaState, Bracket, Game } from "./types";

// The league site's brackets (src/content/postseason.ts) filled in from the beta's own games and scores.

const slotSeed = (s: Slot) => ("seed" in s ? s.seed : Infinity);

/** "Playoffs", "Toilet Bowl", "Just for fun", or for a placement game its name, e.g. "3rd place game". */
export const gameLabel = (bracket: Bracket, place?: number) =>
  place ? placeLabel(place) : bracket === "playoffs" ? "Playoffs" : bracket === "fun" ? "Just for fun" : "Toilet Bowl";

/**
 * One bracket as the beta has it. `done` is the scores of teams whose game this week is over (nobody left
 * to play on either side), so it moves on before the week closes.
 */
export function betaBracket(
  template: PostseasonBracket,
  key: Bracket,
  state: BetaState,
  seeded: SeededTeam[],
  done: Record<string, number> = {},
): PostseasonBracket {
  const seedOf = (m: string) => seeded.find((t) => t.manager === m)?.seed;
  const setUp = (week: number, place?: number) =>
    (state.matchups[String(week)] ?? []).filter((g) => g[2] === key && g[3] === place);
  const toGame = ([a, b]: Game): BracketGame | null => {
    const [x, y] = [seedOf(a), seedOf(b)];
    return x && y ? { slots: [{ seed: Math.min(x, y) }, { seed: Math.max(x, y) }] } : null;
  };
  // Games already set up (by the rules, or by the commissioner) replace the template's.
  const set: PostseasonBracket = {
    ...template,
    rounds: template.rounds.map((round) => {
      const games = setUp(round.week).map(toGame);
      if (games.length !== round.games.length || !games.every((g) => g !== null)) return round;
      return { ...round, games: games.sort((x, y) => slotSeed(x.slots[0]) - slotSeed(y.slots[0])) };
    }),
    placement: template.placement?.map((p) => {
      const g = setUp(p.week, p.place)[0];
      return { ...p, ...(g && toGame(g)) };
    }),
  };
  const results: Results = {};
  for (const { week } of template.rounds) {
    const scores: Record<string, number> = {};
    for (const m of Object.keys(state.teams)) {
      const s = weekScore(state, week, m) ?? (week === state.week ? done[m] : undefined);
      if (s !== undefined) scores[m] = s;
    }
    // The beta's own scores are the official ones here, however close.
    results[String(week)] = { week, scores, players: {}, official: true, corrected: false };
  }
  return fillBracket(set, seeded, results);
}

// --- Second Season ---------------------------------------------------------------

const ROUND_NAMES = ["Round 1", "Quarterfinals", "Semifinals", "Championship"];

/**
 * Second Season's bracket: numbered by the draw until the Wild Card round is over, then by how everyone
 * finished it. `done` is as in betaBracket.
 */
export function secondBracket(
  state: BetaState,
  done: Record<string, number> = {},
): { bracket: PostseasonBracket; seeded: SeededTeam[] } {
  const gone = state.ss?.gone ?? {};
  const seeded = standings(state)
    .map((r) => ({
      seed: seedOf(state, r.manager),
      manager: r.manager,
      wins: r.w,
      losses: r.l,
      ties: r.t,
      pointsFor: r.pf,
      pointsAgainst: 0,
      streak: "",
    }))
    .filter((t) => t.seed > 0)
    .sort((a, b) => a.seed - b.seed);
  const rounds = ROUNDS.map(({ week }, i) => ({
    week,
    name: ROUND_NAMES[i],
    games: bracketPairs(state, week)
      .filter(([a, b]) => a.length && b.length)
      .map((pair): BracketGame => {
        const slot = (side: string[]): Slot =>
          side.length === 1 ? { seed: seedOf(state, side[0]) } : { label: openSpot(side) };
        const score = (side: string[]) =>
          side.length === 1
            ? (weekScore(state, week, side[0]) ?? (week === state.week ? done[side[0]] : undefined))
            : undefined;
        const [x, y] = pair.map(score);
        // A loser who wasn't knocked out (one of the Wild Card round's best losers), once the round is closed.
        const worse = seedOf(state, pair[0][0]) > seedOf(state, pair[1][0]) ? 0 : 1;
        const loser = x === undefined || y === undefined ? null : x !== y ? (x < y ? 0 : 1) : worse;
        const saved =
          loser !== null && state.scores[String(week)] && (gone[pair[loser][0]] ?? Infinity) > week ? loser : null;
        return {
          slots: [slot(pair[0]), slot(pair[1])],
          ...(x !== undefined && y !== undefined ? { scores: [x, y] } : {}),
          ...(saved !== null ? { saved } : {}),
        };
      }),
    byes: bracketByes(state, week).map((m) => seedOf(state, m)),
  }));
  return { bracket: { advances: "winner", rounds }, seeded };
}
