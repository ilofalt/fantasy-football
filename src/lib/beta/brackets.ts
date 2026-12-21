import { placeLabel, type BracketGame, type PostseasonBracket, type Slot } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";
import { fillBracket, type Results } from "@/lib/season/auto";
import { weekScore } from "./engine";
import type { BetaState, Bracket, Game } from "./types";

// The league site's brackets (src/content/postseason.ts) filled in from the beta's own games and scores.

const slotSeed = (s: Slot) => ("seed" in s ? s.seed : Infinity);

/** "Playoffs", "Toilet Bowl", or for a placement game its name, e.g. "3rd place game". */
export const gameLabel = (bracket: Bracket, place?: number) => (place ? placeLabel(place) : bracket === "playoffs" ? "Playoffs" : "Toilet Bowl");

/**
 * One bracket as the beta has it. `done` is the scores of teams whose game this week is over (nobody left
 * to play on either side), so it moves on before the week closes.
 */
export function betaBracket(template: PostseasonBracket, key: Bracket, state: BetaState, seeded: SeededTeam[], done: Record<string, number> = {}): PostseasonBracket {
  const seedOf = (m: string) => seeded.find((t) => t.manager === m)?.seed;
  const setUp = (week: number, place?: number) => (state.matchups[String(week)] ?? []).filter((g) => g[2] === key && g[3] === place);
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
