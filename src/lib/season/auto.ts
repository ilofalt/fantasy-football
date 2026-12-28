import type { BracketGame, PostseasonBracket, Slot } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";
import {
  enteredFinal,
  matchupDone,
  type RosterMatchup,
  type RosterPlayer,
  type RosterTeam,
  type WeekMatchups,
} from "@/lib/matchups/types";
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
export const teamsOf = (w: WeekMatchups): RosterTeam[] => [
  ...w.matchups.flatMap((m) => m.teams),
  ...(w.byes ?? []).map((b) => b.team),
];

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
  if (
    !official &&
    teamsOf(file).some((t) =>
      t.players.some(
        (p) => isStarter(p) && !/^bye$/i.test(p.game.trim()) && !games.some((g) => p.nflTeam in g.defenses),
      ),
    )
  )
    return null;
  const scores: WeekResult["scores"] = {};
  const players: WeekResult["players"] = {};
  for (const t of teamsOf(file)) {
    const mine: Record<string, number> = {};
    for (const p of t.players) {
      const g = games.find((x) => p.nflTeam in x.defenses);
      // A game the file already has from Yahoo keeps Yahoo's points.
      const espn = enteredFinal(p)
        ? undefined
        : p.position === "DEF"
          ? g?.defenses[p.nflTeam]
          : g?.players[nameKey(p.name)];
      mine[nameKey(p.name)] = (official ? p.points : (espn ?? p.points)) ?? 0;
    }
    players[t.manager] = mine;
    scores[t.manager] = official
      ? (t.points ?? 0)
      : round2(t.players.filter(isStarter).reduce((s, p) => s + mine[nameKey(p.name)], 0));
  }
  return { week: file.week, scores, players, official, corrected: official || !!season?.weeksDone.includes(file.week) };
}

/** A week with its final scores laid over it. */
export function finishWeek(week: WeekMatchups, r: WeekResult | undefined): WeekMatchups {
  if (!r || r.week !== week.week || week.status === "final") return week;
  const done = (t: RosterTeam): RosterTeam => ({
    ...t,
    points: r.scores[t.manager] ?? t.points,
    players: t.players.map((p) => ({
      ...p,
      points: r.players[t.manager]?.[nameKey(p.name)] ?? p.points,
      gameLeft: undefined,
    })),
  });
  return {
    ...week,
    status: "final",
    matchups: week.matchups.map((m) => ({
      ...m,
      teams: [done(m.teams[0]), done(m.teams[1])] as RosterMatchup["teams"],
    })),
    byes: week.byes?.map((b) => ({ ...b, team: done(b.team) })),
  };
}

/**
 * `results` plus the games of the week being played that are already over: nobody on either team has
 * anyone left to play. Only the brackets use these; the week's own result is still saved once it closes.
 */
export function withDecided(results: Results, week: WeekMatchups): Results {
  if (results[String(week.week)] || week.status !== "live") return results;
  const scores: Record<string, number> = {};
  for (const m of week.matchups) if (matchupDone(m)) for (const t of m.teams) scores[t.manager] = t.points ?? 0;
  return {
    ...results,
    [String(week.week)]: { week: week.week, scores, players: {}, official: false, corrected: false },
  };
}

const seedIn = (s: Slot) => ("seed" in s ? s.seed : null);

/** How a game can end: one way once it's decided, two while it isn't, and none known without both teams. */
function outcomes(g: BracketGame): { winner: number; loser: number }[] | null {
  const [a, b] = g.slots.map(seedIn);
  if (a === null || b === null) return null;
  const [first, second] = [
    { winner: a, loser: b },
    { winner: b, loser: a },
  ];
  if (!g.scores) return [first, second];
  const [x, y] = g.scores;
  return [x !== y ? (x > y ? first : second) : a < b ? first : second];
}

/**
 * A bracket with every finished game's score filled in and every team placed as soon as only one can land
 * in a spot, even if other games of the round are still on: the 6 seed winning means it's the lowest seed
 * left, whoever else wins. Scores and seeds already written in postseason.ts are kept.
 */
export function fillBracket(bracket: PostseasonBracket, seeded: SeededTeam[], results: Results): PostseasonBracket {
  const name = (seed: number | null) => seeded.find((t) => t.seed === seed)?.manager;
  const played = new Map<number, BracketGame[]>();

  const place = (s: Slot): Slot => {
    if ("seed" in s || !s.from) return s;
    const { week, take, of } = s.from;
    const games = played.get(week) ?? [];
    if (typeof of === "number") {
      const ends = games[of] ? outcomes(games[of]) : null;
      return ends?.length === 1 ? { seed: ends[0][take] } : s;
    }
    // Every way the round can still end, and who'd land here in each.
    let ways: number[][] = [[]];
    for (const g of games) {
      const ends = outcomes(g);
      if (!ends) return s;
      ways = ways.flatMap((w) => ends.map((e) => [...w, e[take]]));
    }
    // The highest seed is the lowest number.
    const lands = new Set(ways.map((w) => (of === "highest" ? Math.min(...w) : Math.max(...w))));
    const [seed] = lands;
    return games.length && lands.size === 1 ? { seed } : s;
  };

  const fill = <T extends BracketGame>(g: T, week: number): T => {
    const slots = g.slots.map(place) as [Slot, Slot];
    if (g.scores) return { ...g, slots };
    const [x, y] = slots.map((s) => name(seedIn(s)));
    const r = results[String(week)];
    if (!r || !x || !y || decided(r, x, y) === null) return { ...g, slots };
    return { ...g, slots, scores: [r.scores[x], r.scores[y]] };
  };

  const rounds = bracket.rounds.map((round) => {
    const games = round.games.map((g) => fill(g, round.week));
    played.set(round.week, games);
    return { ...round, games };
  });
  return {
    ...bracket,
    rounds,
    ...(bracket.placement ? { placement: bracket.placement.map((g) => fill(g, g.week)) } : {}),
  };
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
    const players = t.players.map((p): RosterPlayer => ({
      slot: p.slot,
      name: p.name,
      nflTeam: p.nflTeam,
      position: p.position,
      imageUrl: p.imageUrl,
      ...about(p),
    }));
    return {
      ...t,
      points: undefined,
      players,
      projected: round2(players.filter(isStarter).reduce((s, p) => s + p.projected, 0)),
    };
  };
  const matchups: RosterMatchup[] = [];
  const playing = new Set<string>();
  for (const key of ["playoffs", "toiletbowl"] as const) {
    const round: (BracketGame & { place?: number })[] = brackets[key].rounds.find((r) => r.week === week)?.games ?? [];
    for (const g of [...round, ...(brackets[key].placement ?? []).filter((p) => p.week === week)]) {
      const [a, b] = g.slots.map((s) => ("seed" in s ? seeded.find((t) => t.seed === s.seed)?.manager : undefined));
      const [x, y] = [a ? fresh(a) : null, b ? fresh(b) : null];
      // A pairing still waiting on a result: nothing to show yet.
      if (!x || !y) return null;
      playing.add(x.manager).add(y.manager);
      matchups.push({
        id: `${x.manager}-vs-${y.manager}`.toLowerCase(),
        bracket: key,
        ...(g.place ? { place: g.place } : {}),
        teams: [x, y],
      });
    }
  }
  if (!matchups.length) return null;
  // Seeds 1, 2, 11 and 12 sit out Week 15. After that, a team without a game has its final place already.
  const topSix = new Set(seeded.filter((t) => t.seed <= 6).map((t) => t.manager));
  const byes = [...teams.keys()]
    .filter((m) => !playing.has(m))
    .map((m) => ({
      id: `${m.toLowerCase()}-bye`,
      bracket: topSix.has(m) ? ("playoffs" as const) : ("toiletbowl" as const),
      team: fresh(m)!,
      ...(week > 15 ? { idle: true as const } : {}),
    }));
  return { week, updated: last.updated, status: "upcoming", carried: true, matchups, byes };
}
