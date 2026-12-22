import { ordinal, type BracketGame, type PostseasonBracket, type Slot } from "@/content/postseason";
import { fillBracket } from "@/lib/season/auto";
import { teamModel } from "./odds";
import type { SeededTeam } from "./seed";

// Once the brackets are set: who can still win the title or lose the Toilet Bowl, how likely each is, and
// what every team plays next. Read from the brackets (src/content/postseason.ts), so it moves along with them.

/** The chance a standard normal draw is below z (Abramowitz and Stegun 7.1.26). */
function phi(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

const seedOf = (s: Slot) => ("seed" in s ? s.seed : null);

/**
 * How often each seed ends up at the end of a bracket: champion, or in the Toilet Bowl last. Every way the
 * games left can go, weighed by each team's scoring this season.
 */
export function endOdds(
  bracket: PostseasonBracket,
  seeded: SeededTeam[],
  scores: Record<string, number[]>,
): Record<number, number> {
  const { means, sd, leagueMean } = teamModel(scores);
  const mu = (seed: number) => means[seeded.find((t) => t.seed === seed)?.manager ?? ""] ?? leagueMean;
  const out: Record<number, number> = {};

  const play = (b: PostseasonBracket, p: number) => {
    const filled = fillBracket(b, seeded, {});
    for (const [r, round] of filled.rounds.entries()) {
      const g = round.games.findIndex((x) => !x.scores);
      if (g < 0) continue;
      const [x, y] = round.games[g].slots.map(seedOf);
      if (x === null || y === null) return; // can't happen: the rounds before it are all decided
      const xWins = phi((mu(x) - mu(y)) / (sd * Math.SQRT2));
      const decide = (s: [number, number]): PostseasonBracket => ({
        ...b,
        rounds: b.rounds.map((q, i) =>
          i === r ? { ...q, games: q.games.map((z, j) => (j === g ? { ...z, scores: s } : z)) } : q,
        ),
      });
      play(decide([1, 0]), p * xWins);
      play(decide([0, 1]), p * (1 - xWins));
      return;
    }
    const final = filled.rounds[filled.rounds.length - 1].games[0];
    const end = endOf(final, b.advances);
    if (end !== null) out[end] = (out[end] ?? 0) + p;
  };
  play(bracket, 1);
  return out;
}

/** The seed that won a finished game (the better seed on a tie). */
function winnerOf(g: BracketGame): number | null {
  const [a, b] = g.slots.map(seedOf);
  if (!g.scores || a === null || b === null) return null;
  return g.scores[0] === g.scores[1] ? Math.min(a, b) : g.scores[0] > g.scores[1] ? a : b;
}
const loserOf = (g: BracketGame) => g.slots.map(seedOf).find((s) => s !== winnerOf(g)) ?? null;
const endOf = (g: BracketGame, take: PostseasonBracket["advances"]) =>
  take === "winner" ? winnerOf(g) : winnerOf(g) === null ? null : loserOf(g);

export interface PostseasonOutlook {
  /** "Plays Raymond for 7th", "Semifinals vs. Nicholas", "Finished 5th". */
  status: string;
  /** The next game, if there's one left: who against (null while that's undecided), when, and what it is. */
  next: { opponent: string | null; week: number; name: string } | null;
  /** The chance of winning the title, and of losing the Toilet Bowl. */
  title: number;
  lastPlace: number;
}

export function postseasonOutlook(
  playoffs: PostseasonBracket,
  toiletbowl: PostseasonBracket,
  seeded: SeededTeam[],
  scores: Record<string, number[]>,
): Record<string, PostseasonOutlook> {
  const title = endOdds(playoffs, seeded, scores);
  const last = endOdds(toiletbowl, seeded, scores);
  const name = (s: Slot) => seeded.find((t) => t.seed === seedOf(s))?.manager ?? null;
  const out: Record<string, PostseasonOutlook> = {};

  for (const template of [playoffs, toiletbowl]) {
    const b = fillBracket(template, seeded, {});
    const top = b.advances === "winner";
    const lastRound = b.rounds.length - 1;
    const games = [
      ...b.rounds.flatMap((r, i) =>
        r.games.map((g) => ({
          g,
          week: r.week,
          place: null as number | null,
          final: i === lastRound,
          name: top || i === lastRound ? r.name : `Toilet Bowl ${r.name}`,
        })),
      ),
      ...(b.placement ?? []).map((g) => ({
        g: g as BracketGame,
        week: g.week,
        place: g.place as number | null,
        final: false,
        name: `${ordinal(g.place)} place game`,
      })),
    ];
    const seeds = new Set(
      b.rounds.flatMap((r) => [
        ...(r.byes ?? []),
        ...r.games.flatMap((g) => g.slots.map(seedOf).filter((s): s is number => s !== null)),
      ]),
    );
    for (const seed of seeds) {
      const manager = seeded.find((t) => t.seed === seed)?.manager;
      if (!manager) continue;
      const mine = games.filter((x) => x.g.slots.some((s) => seedOf(s) === seed));
      const up = mine.filter((x) => !x.g.scores).sort((a, z) => a.week - z.week)[0];
      const odds = { title: title[seed] ?? 0, lastPlace: last[seed] ?? 0 };
      if (up) {
        const opponent = name(up.g.slots.find((s) => seedOf(s) !== seed)!);
        const status = up.place
          ? `Plays ${opponent ?? "TBD"} for ${ordinal(up.place)}`
          : `${up.name} vs. ${opponent ?? "TBD"}`;
        out[manager] = { status, next: { opponent, week: up.week, name: up.name }, ...odds };
        continue;
      }
      // Nothing left to play: the last game settled his place.
      const end = [...mine].sort((a, z) => z.week - a.week)[0];
      const won = end && winnerOf(end.g) === seed;
      const place = !end
        ? null
        : end.place
          ? won
            ? end.place
            : end.place + 1
          : end.final
            ? top
              ? won
                ? 1
                : 2
              : won
                ? seeded.length - 1
                : seeded.length
            : null;
      const status =
        place === null
          ? "Next game not set yet"
          : place === 1
            ? "Champion"
            : place === seeded.length
              ? "Lost the Toilet Bowl"
              : `Finished ${ordinal(place)}`;
      out[manager] = { status, next: null, ...odds };
    }
  }
  return out;
}
