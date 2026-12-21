import type { BracketGame, PostseasonBracket, Slot } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";
import type { RosterMatchup, RosterPlayer, RosterTeam, WeekMatchups } from "@/lib/matchups/types";
import type { SeasonPoints } from "@/lib/live/season";
import { nameKey } from "@/lib/live/types";

// The league site's week rolling over on its own. Once a week's games are over, the server works out its
// final scores from ESPN's stats and the week's lineups (lambda/auth/league.ts) and keeps them. The
// brackets, the Most Points race and the side bets read them, so nothing waits on the weekly update, and
// a finished week's points never drop off when the next week's file goes in. Numbers entered by hand from
// Yahoo (postseason.ts, pointsRace.ts, a week file marked "final") always win over these.

export interface WeekResult {
  week: number;
  /** Every team's final points, byes included. */
  scores: Record<string, number>;
  /** Each team's player points, by nameKey. */
  players: Record<string, Record<string, number>>;
  /** Yahoo's own numbers (the week's file was marked final), not ESPN's. */
  official: boolean;
  /** The NFL's Tuesday stat corrections are in. */
  corrected: boolean;
}

export type Results = Record<string, WeekResult>;

const round2 = (n: number) => Math.round(n * 100) / 100;
const isStarter = (p: RosterPlayer) => p.slot !== "BN" && p.slot !== "IR";
export const teamsOf = (w: WeekMatchups): RosterTeam[] => [...w.matchups.flatMap((m) => m.teams), ...(w.byes ?? []).map((b) => b.team)];

/** ESPN's points run up to about a point off Yahoo's, so a closer game than this waits for Yahoo's score. */
export const TOO_CLOSE = 1;

/** Which side won: 0 or 1, or null when ESPN has it too close to call without Yahoo. A tie is only a tie on Yahoo. */
export function decided(r: WeekResult, a: string, b: string): 0 | 1 | "tie" | null {
  const x = r.scores[a];
  const y = r.scores[b];
  if (x === undefined || y === undefined) return null;
  if (!r.official && Math.abs(x - y) < TOO_CLOSE) return null;
  return x === y ? "tie" : x > y ? 0 : 1;
}

/** A finished week's scores: the file's own once it's marked final, else ESPN's points for each lineup. */
export function resultOf(file: WeekMatchups, season: SeasonPoints | null): WeekResult | null {
  const official = file.status === "final";
  if (!official && !season) return null;
  const games = Object.values(season?.games ?? {}).filter((g) => g.week === file.week);
  // A starter's game that hasn't been scored yet: too early to call the week.
  if (!official && teamsOf(file).some((t) => t.players.some((p) => isStarter(p) && !/^bye$/i.test(p.game.trim()) && !games.some((g) => p.nflTeam in g.defenses)))) return null;
  const scores: WeekResult["scores"] = {};
  const players: WeekResult["players"] = {};
  for (const t of teamsOf(file)) {
    const mine: Record<string, number> = {};
    for (const p of t.players) {
      const g = games.find((x) => p.nflTeam in x.defenses);
      const espn = p.position === "DEF" ? g?.defenses[p.nflTeam] : g?.players[nameKey(p.name)];
      mine[nameKey(p.name)] = (official ? p.points : (espn ?? p.points)) ?? 0;
    }
    players[t.manager] = mine;
    scores[t.manager] = official ? (t.points ?? 0) : round2(t.players.filter(isStarter).reduce((s, p) => s + mine[nameKey(p.name)], 0));
  }
  return { week: file.week, scores, players, official, corrected: official || !!season?.weeksDone.includes(file.week) };
}

/** A week with its final scores laid over it. */
export function finishWeek(week: WeekMatchups, r: WeekResult | undefined): WeekMatchups {
  if (!r || r.week !== week.week || week.status === "final") return week;
  const done = (t: RosterTeam): RosterTeam => ({
    ...t,
    points: r.scores[t.manager] ?? t.points,
    players: t.players.map((p) => ({ ...p, points: r.players[t.manager]?.[nameKey(p.name)] ?? p.points, gameLeft: undefined })),
  });
  return {
    ...week,
    status: "final",
    matchups: week.matchups.map((m) => ({ ...m, teams: [done(m.teams[0]), done(m.teams[1])] as RosterMatchup["teams"] })),
    byes: week.byes?.map((b) => ({ ...b, team: done(b.team) })),
  };
}

const seedIn = (s: Slot) => ("seed" in s ? s.seed : null);

/**
 * A bracket with every finished game's score filled in and the teams that moved on placed in the next
 * round: playoffs reseed (the 1 seed gets the lowest seed left), and in the Toilet Bowl the 12 seed gets
 * the higher seed left. Scores and seeds already written in postseason.ts are kept.
 */
export function fillBracket(bracket: PostseasonBracket, seeded: SeededTeam[], results: Results): PostseasonBracket {
  const name = (seed: number) => seeded.find((t) => t.seed === seed)?.manager;
  let moving: number[] | null = null;
  const rounds = bracket.rounds.map((round) => {
    // Teams moving in from the round before, in the order this round's open spots take them.
    const incoming = moving ? [...moving].sort((a, b) => (bracket.advances === "winner" ? b - a : a - b)) : [];
    const placed = new Set(round.games.flatMap((g) => g.slots.map(seedIn)));
    const waiting = incoming.filter((s) => !placed.has(s));
    const games = round.games.map((g): BracketGame => {
      const slots = g.slots.map((s) => {
        if ("seed" in s) return s;
        const next = waiting.shift();
        return next === undefined ? s : { seed: next };
      }) as [Slot, Slot];
      if (g.scores) return { ...g, slots };
      const [a, b] = slots.map(seedIn);
      const r = results[String(round.week)];
      const [x, y] = [a !== null ? name(a) : undefined, b !== null ? name(b) : undefined];
      if (!r || !x || !y || decided(r, x, y) === null) return { ...g, slots };
      return { ...g, slots, scores: [r.scores[x], r.scores[y]] };
    });
    const out = games.map((g): number | null => {
      const [a, b] = g.slots.map(seedIn);
      if (!g.scores || a === null || b === null) return null;
      const first = g.scores[0] !== g.scores[1] ? g.scores[0] > g.scores[1] : a < b;
      return first === (bracket.advances === "winner") ? a : b;
    });
    moving = out.every((s) => s !== null) ? (out as number[]) : null;
    return { ...round, games };
  });
  return { ...bracket, rounds };
}

/**
 * Next week's matchups before anyone enters them: the pairings from the brackets, each team with last
 * week's players in the same spots. `carried` marks it, so the page can say the lineups aren't Yahoo's yet.
 */
export function nextWeek(
  last: WeekMatchups,
  brackets: { playoffs: PostseasonBracket; toiletbowl: PostseasonBracket },
  seeded: SeededTeam[],
  about: (p: RosterPlayer) => { projected: number; game: string },
): WeekMatchups | null {
  const week = last.week + 1;
  const teams = new Map(teamsOf(last).map((t) => [t.manager, t]));
  const fresh = (manager: string): RosterTeam | null => {
    const t = teams.get(manager);
    if (!t) return null;
    const players = t.players.map((p): RosterPlayer => ({ slot: p.slot, name: p.name, nflTeam: p.nflTeam, position: p.position, imageUrl: p.imageUrl, ...about(p) }));
    return { ...t, points: undefined, players, projected: round2(players.filter(isStarter).reduce((s, p) => s + p.projected, 0)) };
  };
  const matchups: RosterMatchup[] = [];
  const playing = new Set<string>();
  for (const key of ["playoffs", "toiletbowl"] as const) {
    for (const g of brackets[key].rounds.find((r) => r.week === week)?.games ?? []) {
      const [a, b] = g.slots.map((s) => ("seed" in s ? seeded.find((t) => t.seed === s.seed)?.manager : undefined));
      const [x, y] = [a ? fresh(a) : null, b ? fresh(b) : null];
      // A pairing still waiting on a result: nothing to show yet.
      if (!x || !y) return null;
      playing.add(x.manager).add(y.manager);
      matchups.push({ id: `${x.manager}-vs-${y.manager}`.toLowerCase(), bracket: key, teams: [x, y] });
    }
  }
  if (!matchups.length) return null;
  // Seeds 1, 2, 11 and 12 sit out Week 15. After that, a team without a game is out of its bracket.
  const topSix = new Set(seeded.filter((t) => t.seed <= 6).map((t) => t.manager));
  const byes = [...teams.keys()]
    .filter((m) => !playing.has(m))
    .map((m) => ({ id: `${m.toLowerCase()}-bye`, bracket: topSix.has(m) ? ("playoffs" as const) : ("toiletbowl" as const), team: fresh(m)!, ...(week > 15 ? { idle: true as const } : {}) }));
  return { week, updated: last.updated, status: "upcoming", carried: true, matchups, byes };
}
