import { playoffBracket, toiletBowlBracket, type BracketGame, type PostseasonBracket } from "@/content/postseason";
import { pointsRace, postseasonWeekPoints, POINTS_PRIZE_LAST_WEEK } from "@/content/pointsRace";
import { standings, STANDINGS_THROUGH_WEEK } from "@/content/standings";
import type { WeekMatchups } from "@/lib/matchups/types";
import { seedTeams, type SeededTeam } from "@/lib/playoffs/seed";
import { fillBracket, TOO_CLOSE, type Results } from "@/lib/season/auto";
import { type Bet, type BetKind, type BetSide, kindOf, opposingTeam } from "./types";

// The kinds of side bet, what each side of one is backing, and how each settles from the saved week
// results (src/lib/season/auto.ts). Every kind is one manager against another at even money: whatever one
// wins, the other loses, so no FAAB is made or lost along the way.
//
// The server (lambda/auth/bets.ts, league.ts) and the page share this, so a bet reads the same everywhere
// and settles the way the page says it will.

/** Futures (the title, the Toilet Bowl, the points race) are filed under the season's last week. */
export const FUTURES_WEEK = POINTS_PRIZE_LAST_WEEK;

export const BET_KINDS: readonly { kind: BetKind; label: string; blurb: string }[] = [
  { kind: "winner", label: "Who wins", blurb: "Pick the winner of a matchup." },
  { kind: "spread", label: "Spread", blurb: "A matchup with points given or taken." },
  { kind: "total", label: "Team score", blurb: "Over or under a line on one team's score." },
  { kind: "top", label: "Top score", blurb: "Whether a team scores the most points this week." },
  { kind: "champion", label: "Wins the title", blurb: "Whether a team wins the championship." },
  { kind: "toilet", label: "Loses the Toilet Bowl", blurb: "Whether a team finishes last." },
  { kind: "season", label: "Season points", blurb: "Over or under a line on a team's points for the season." },
];

export const kindLabel = (kind: BetKind) => BET_KINDS.find((k) => k.kind === kind)?.label ?? kind;

/** Bets on one matchup: placed and closed with that game. */
export const onMatchup = (kind: BetKind) => kind === "winner" || kind === "spread" || kind === "total";
export const isFuture = (kind: BetKind) => kind === "champion" || kind === "toilet" || kind === "season";
/** Bets with an over or under side, and a line. */
export const overUnder = (kind: BetKind) => kind === "total" || kind === "season";
/** Bets the bettor answers yes or no. */
export const yesNo = (kind: BetKind) => kind === "top" || kind === "champion" || kind === "toilet";

const twoPlaces = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2, useGrouping: true });

/** A spread as a sportsbook writes it: "−10.5", "+3.5". */
export const spreadText = (line: number) => `${line < 0 ? "−" : "+"}${twoPlaces(Math.abs(line))}`;
export const lineText = twoPlaces;

/** What each side is backing, in words: "Isaiah beats Nicholas", "Ethan scores under 120.5". */
export function sidesOf(bet: Pick<Bet, "kind" | "teams" | "pick" | "line" | "side">): {
  bettor: string;
  taker: string;
} {
  const p = bet.pick;
  const line = bet.line ?? 0;
  switch (kindOf(bet)) {
    case "winner": {
      const o = opposingTeam(bet);
      return { bettor: `${p} beats ${o}`, taker: `${o} beats ${p}` };
    }
    case "spread": {
      const o = opposingTeam(bet);
      const by = lineText(Math.abs(line));
      return line < 0
        ? { bettor: `${p} beats ${o} by more than ${by}`, taker: `${o} wins, or loses to ${p} by less than ${by}` }
        : { bettor: `${p} wins, or loses to ${o} by less than ${by}`, taker: `${o} beats ${p} by more than ${by}` };
    }
    case "total": {
      const [a, b] = bet.side === "under" ? ["under", "over"] : ["over", "under"];
      return { bettor: `${p} scores ${a} ${lineText(line)}`, taker: `${p} scores ${b} ${lineText(line)}` };
    }
    case "season": {
      const [a, b] = bet.side === "under" ? ["under", "over"] : ["over", "under"];
      const pts = lineText(line);
      return { bettor: `${p} ends the season ${a} ${pts} points`, taker: `${p} ends the season ${b} ${pts} points` };
    }
    case "top": {
      const yes = `${p} has the week's top score`;
      const no = `${p} doesn't have the week's top score`;
      return bet.side === "no" ? { bettor: no, taker: yes } : { bettor: yes, taker: no };
    }
    case "champion": {
      const yes = `${p} wins the title`;
      const no = `${p} doesn't win the title`;
      return bet.side === "no" ? { bettor: no, taker: yes } : { bettor: yes, taker: no };
    }
    case "toilet": {
      const yes = `${p} loses the Toilet Bowl`;
      const no = `${p} doesn't lose the Toilet Bowl`;
      return bet.side === "no" ? { bettor: no, taker: yes } : { bettor: yes, taker: no };
    }
  }
}

/** A heading for a bet: "Week 16 · Spread", "Season · Wins the title". */
export function betHeading(bet: Pick<Bet, "kind" | "week">): string {
  const kind = kindOf(bet);
  return `${isFuture(kind) ? "Season" : `Week ${bet.week}`} · ${kindLabel(kind)}`;
}

/** Who wins a settled bet, or a push: nobody (it landed on the line). */
export type Outcome = "bettor" | "taker" | "push";

const SEEDED = seedTeams(standings);

/** Only the weeks with Yahoo's score or Tuesday's stat corrections: what a bet waits for. */
const settledWeeks = (results: Results): Results =>
  Object.fromEntries(Object.entries(results).filter(([, r]) => r.official || r.corrected));

/**
 * How a margin over a line comes out: positive for the bettor's side, negative for the taker's. ESPN's
 * points can be a little off Yahoo's, so without Yahoo's own score a margin under a point waits.
 */
function call(margin: number, official: boolean): Outcome | null {
  if (!official && Math.abs(margin) < TOO_CLOSE) return null;
  const m = Math.round(margin * 100) / 100;
  return m === 0 ? "push" : m > 0 ? "bettor" : "taker";
}

const seedOf = (s: BracketGame["slots"][number]) => ("seed" in s ? s.seed : null);

/** A scored bracket game's winner and loser seeds (a tie goes to the higher seed, as the bracket has it). */
function result(g: BracketGame): { winner: number; loser: number } | null {
  const [a, b] = g.slots.map(seedOf);
  if (a === null || b === null || !g.scores) return null;
  const [x, y] = g.scores;
  const aWins = x !== y ? x > y : a < b;
  return aWins ? { winner: a, loser: b } : { winner: b, loser: a };
}

/**
 * Where the title or the Toilet Bowl stands: who's still in it (seeds 1–6 who haven't lost a playoff game;
 * seeds 7–12 who haven't won a Toilet Bowl game), and who took it once its final is scored. The Toilet Bowl
 * moves its losers on, and the loser of its final finishes last.
 */
export function race(
  kind: "champion" | "toilet",
  results: Results,
  seeded: SeededTeam[] = SEEDED,
): { alive: Set<string>; decided: string | null } {
  const playoffs = kind === "champion";
  const bracket: PostseasonBracket = fillBracket(playoffs ? playoffBracket : toiletBowlBracket, seeded, results);
  const name = (seed: number) => seeded.find((t) => t.seed === seed)?.manager ?? "";
  const alive = new Set(seeded.filter((t) => (playoffs ? t.seed <= 6 : t.seed > 6)).map((t) => t.manager));
  for (const round of bracket.rounds)
    for (const g of round.games) {
      const r = result(g);
      if (r) alive.delete(name(playoffs ? r.loser : r.winner));
    }
  const final = bracket.rounds.at(-1)?.games[0];
  const r = final ? result(final) : null;
  const decided = r ? name(playoffs ? r.winner : r.loser) : null;
  return { alive: decided ? new Set([decided]) : alive, decided };
}

/**
 * How a matched bet came out, from the saved results, or null while it isn't settled yet. It waits for
 * Yahoo's score or Tuesday's stat corrections, like every bet always has.
 */
export function outcomeOf(
  bet: Pick<Bet, "kind" | "week" | "teams" | "pick" | "line" | "side">,
  results: Results,
  seeded: SeededTeam[] = SEEDED,
): Outcome | null {
  const done = settledWeeks(results);
  const kind = kindOf(bet);
  const yesWins = (yes: boolean): Outcome => (yes === (bet.side !== "no") ? "bettor" : "taker");

  if (kind === "champion" || kind === "toilet") {
    const { alive, decided } = race(kind, done, seeded);
    if (decided) return yesWins(decided === bet.pick);
    return alive.has(bet.pick) ? null : yesWins(false);
  }

  if (kind === "season") {
    for (let w = STANDINGS_THROUGH_WEEK + 1; w <= FUTURES_WEEK; w++)
      if (!done[String(w)] && !postseasonWeekPoints.some((p) => p.week === w)) return null;
    const quiet = { week: FUTURES_WEEK, status: "upcoming", matchups: [] } as unknown as WeekMatchups;
    const total = pointsRace(quiet, done).rows.find((r) => r.manager === bet.pick)?.total;
    if (total === undefined) return null;
    const official = Object.values(done).every((r) => r.week <= STANDINGS_THROUGH_WEEK || r.official);
    const margin = (total - (bet.line ?? 0)) * (bet.side === "under" ? -1 : 1);
    return call(margin, official);
  }

  const r = done[String(bet.week)];
  if (!r) return null;
  const mine = r.scores[bet.pick];
  if (mine === undefined) return null;

  if (kind === "top") {
    const others = Object.entries(r.scores)
      .filter(([m]) => m !== bet.pick)
      .map(([, s]) => s);
    if (!others.length) return null;
    const margin = mine - Math.max(...others);
    if (!r.official && Math.abs(margin) < TOO_CLOSE) return null;
    // A share of the top score counts.
    return yesWins(margin >= 0);
  }

  if (kind === "total") return call((mine - (bet.line ?? 0)) * (bet.side === "under" ? -1 : 1), r.official);

  const theirs = r.scores[opposingTeam(bet)];
  if (theirs === undefined) return null;
  return call(mine + (kind === "spread" ? (bet.line ?? 0) : 0) - theirs, r.official);
}

/** The manager a bet's outcome pays, or null for a push. */
export const winnerOf = (bet: Pick<Bet, "bettor" | "taker">, outcome: Outcome) =>
  outcome === "push" ? null : outcome === "bettor" ? bet.bettor : bet.taker;

/** Lines are points, to the hundredth. */
export const validLine = (n: unknown, max: number): n is number =>
  typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= max && Math.abs(Math.round(n * 100) - n * 100) < 1e-6;

export const MAX_SPREAD = 150;
export const MAX_TOTAL = 400;
export const MAX_SEASON = 5000;

export const isSide = (s: unknown): s is BetSide => s === "over" || s === "under" || s === "yes" || s === "no";
