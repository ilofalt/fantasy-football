import { weekOfTrade } from "@/lib/trades/career";
import type { SeasonData } from "./types";

// What players did after somebody cut them, and the ones nobody had. It takes every player's points, on a roster or
// not (data/player-points.json), which is too much to send to a phone: scripts/weekly-drops.ts prints the numbers to
// write into the app (src/content/cuts.ts, waivers.ts, historyCorner.ts), and the tests check them against this.

/** By name: his position, then his points in Week 1, 2, 3… null when he has none that week. */
export type PlayerPoints = Record<string, [position: string, ...points: (number | null)[]]>;
/** data/player-points.json, by season. */
export type PointsBook = Record<string, PlayerPoints>;

export interface Cut {
  year: number;
  manager: string;
  player: string;
  /** As the log has it: "Sep 15". */
  date: string;
  /** What he scored after, by week, until the same manager got him back. */
  after: { week: number; points: number; holder: string | null }[];
  points: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const total = (after: Cut["after"]) => round2(after.reduce((s, w) => s + w.points, 0));

/** Every week's rosters by player name. */
const rosters = (s: SeasonData) =>
  new Map(
    s.weeks.map((w) => [
      w.week,
      new Map(
        w.teams.flatMap((t) =>
          t.players.map((p) => [s.players[p[0]][0], { manager: t.manager, points: p[2] }] as const),
        ),
      ),
    ]),
  );
type Rosters = ReturnType<typeof rosters>;

const scored = (held: Rosters, points: PlayerPoints, player: string, week: number) =>
  held.get(week)!.get(player)?.points ?? (points[player]?.[week] as number | null | undefined) ?? 0;

/**
 * Every cut in a season's log that had a week left after it, most points after first. A free agent dropped the day he
 * was added is somebody changing his mind, not a cut.
 */
export function cuts(s: SeasonData, points: PlayerPoints): Cut[] {
  const held = rosters(s);
  const last = Math.max(...held.keys());
  return s.log
    .filter(
      ([date, manager, , , player]) =>
        player && !s.log.some((m) => m[0] === date && m[1] === manager && m[2] === player && m[3] === "FA"),
    )
    .flatMap(([date, manager, , , player]) => {
      // "Jan 3" is in the next year.
      const day = date.startsWith("Jan") ? `${s.year + 1}-01-${date.slice(4).padStart(2, "0")}` : date;
      let week = weekOfTrade(day, s.year);
      while (held.get(week)?.get(player)?.manager === manager) week++;
      if (week > last) return [];
      const after: Cut["after"] = [];
      for (; week <= last && held.get(week)!.get(player)?.manager !== manager; week++)
        after.push({
          week,
          points: scored(held, points, player, week),
          holder: held.get(week)!.get(player)?.manager ?? null,
        });
      return { year: s.year, manager, player, date, after, points: total(after) };
    })
    .sort((a, b) => b.points - a.points);
}

export interface GivenAway {
  manager: string;
  points: number;
  cuts: number;
}

/** What everyone each manager cut went on to score, most first. Cutting a player twice doesn't count a week twice. */
export function givenAway(all: Cut[]): GivenAway[] {
  const by = new Map<string, { weeks: Map<string, number>; cuts: number }>();
  for (const c of all) {
    const m = by.get(c.manager) ?? { weeks: new Map<string, number>(), cuts: 0 };
    m.cuts++;
    for (const w of c.after) m.weeks.set(`${c.year}|${w.week}|${c.player}`, w.points);
    by.set(c.manager, m);
  }
  return [...by]
    .map(([manager, m]) => ({
      manager,
      cuts: m.cuts,
      points: round2([...m.weeks.values()].reduce((a, b) => a + b, 0)),
    }))
    .sort((a, b) => b.points - a.points);
}

export interface Unclaimed {
  year: number;
  player: string;
  position: string;
  points: number;
}

/** Players nobody drafted, picked up or had all season, by what they scored. */
export function neverHad(s: SeasonData, points: PlayerPoints): Unclaimed[] {
  const had = new Set([
    ...s.draft.map((d) => d[2]),
    ...s.log.flatMap((m) => [m[2], m[4]]),
    ...[...rosters(s).values()].flatMap((w) => [...w.keys()]),
  ]);
  const last = Math.max(...s.weeks.map((w) => w.week));
  return Object.entries(points)
    .filter(([player]) => !had.has(player))
    .map(([player, [position, ...weeks]]) => ({
      year: s.year,
      player,
      position,
      points: round2(weeks.slice(0, last).reduce<number>((a, b) => a + (b ?? 0), 0)),
    }))
    .sort((a, b) => b.points - a.points);
}

/** The best weeks by anyone who was on nobody's roster for them. */
export function freeWeeks(s: SeasonData, points: PlayerPoints): (Unclaimed & { week: number })[] {
  const held = rosters(s);
  return Object.entries(points)
    .flatMap(([player, [position, ...weeks]]) =>
      weeks.flatMap((n, i) =>
        n !== null && held.has(i + 1) && !held.get(i + 1)!.has(player)
          ? [{ year: s.year, week: i + 1, player, position, points: n }]
          : [],
      ),
    )
    .sort((a, b) => b.points - a.points);
}
