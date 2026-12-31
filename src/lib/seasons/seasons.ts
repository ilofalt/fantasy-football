import type { History, HistoryGame } from "@/lib/history/types";
import { managerGames, recordText, tally } from "@/lib/history/stats";
import type { SeasonData, SeasonPlayer, SeasonTeam } from "./types";

export const isStarter = (p: SeasonPlayer) => p[1] !== "BN" && p[1] !== "IR";
const round2 = (n: number) => Math.round(n * 100) / 100;

export interface StandingRow {
  place: number;
  manager: string;
  record: string;
  /** Regular-season points. */
  regular: number;
  /** Every week's points, byes and weeks without a game included (the Most Points race). */
  total: number;
  moves: number;
}

/** The final standings, champion first. */
export function finalStandings(history: History, data: SeasonData): StandingRow[] {
  const finish = history.seasons.find((s) => s.year === data.year)?.finish ?? [];
  return finish.map((manager, i) => {
    const regular = tally(managerGames(history, manager, ["regular"]).filter((g) => g.year === data.year));
    const total = data.weeks.reduce((s, w) => s + (w.teams.find((t) => t.manager === manager)?.points ?? 0), 0);
    return {
      place: i + 1,
      manager,
      record: recordText(regular),
      regular: round2(regular.pf),
      total: round2(total),
      moves: data.moves[manager] ?? 0,
    };
  });
}

export interface PlayerSeason {
  id: string;
  manager: string;
  points: number;
  starts: number;
}

/** What each player scored as a starter for one manager, most first. */
export function topStarters(data: SeasonData): PlayerSeason[] {
  const by = new Map<string, PlayerSeason>();
  for (const w of data.weeks)
    for (const t of w.teams)
      for (const p of t.players.filter(isStarter)) {
        const key = `${p[0]}|${t.manager}`;
        const row = by.get(key) ?? { id: p[0], manager: t.manager, points: 0, starts: 0 };
        row.points = round2(row.points + p[2]);
        row.starts += 1;
        by.set(key, row);
      }
  return [...by.values()].sort((a, b) => b.points - a.points);
}

export interface BigWeek {
  player: SeasonPlayer;
  manager: string;
  week: number;
}

/** The best single weeks by anyone on a roster, bench included. */
export function bigWeeks(data: SeasonData): BigWeek[] {
  return data.weeks
    .flatMap((w) => w.teams.flatMap((t) => t.players.map((player) => ({ player, manager: t.manager, week: w.week }))))
    .sort((a, b) => b.player[2] - a.player[2]);
}

export interface WeekGames {
  games: { type: HistoryGame["type"]; teams: [SeasonTeam, SeasonTeam] }[];
  /** Teams with no game that week: a playoff bye, or done for the season. */
  idle: SeasonTeam[];
}

/** A week's games with both lineups, the winner first. */
export function weekGames(history: History, data: SeasonData, week: number): WeekGames {
  const teams = new Map(data.weeks.find((w) => w.week === week)?.teams.map((t) => [t.manager, t]) ?? []);
  const games: WeekGames["games"] = [];
  for (const g of history.games.filter((x) => x.year === data.year && x.week === week)) {
    const a = teams.get(g.a);
    const b = teams.get(g.b);
    if (!a || !b) continue;
    games.push({ type: g.type, teams: g.aScore >= g.bScore ? [a, b] : [b, a] });
    teams.delete(g.a);
    teams.delete(g.b);
  }
  return { games, idle: [...teams.values()] };
}

/** Points a drafted player scored on anyone's roster that season, bench included. */
export function rosteredPoints(data: SeasonData): Map<string, number> {
  const by = new Map<string, number>();
  for (const w of data.weeks)
    for (const t of w.teams)
      for (const p of t.players) {
        const name = data.players[p[0]][0];
        by.set(name, round2((by.get(name) ?? 0) + p[2]));
      }
  return by;
}
