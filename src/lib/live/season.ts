import { nameKey, type LivePoints } from "./types";

// Every finished game's fantasy points, scored once with the league's rules (src/lib/live/scoring.ts)
// and kept in data/season-points.json by the scoreboard Lambda. Game logs and season totals read it,
// so there is a single scoring everywhere.

export interface SeasonGame {
  week: number;
  /** Points by nameKey(name), for everyone who played in the game. */
  players: Record<string, number>;
  /** Defense points by team abbreviation (Yahoo style). */
  defenses: Record<string, number>;
}

export interface SeasonPoints {
  season: number;
  /** Finished games, by ESPN event id. */
  games: Record<string, SeasonGame>;
  /** Weeks whose games are all scored. */
  weeksDone: number[];
  updatedAt: string;
}

export const emptySeason = (season: number): SeasonPoints => ({ season, games: {}, weeksDone: [], updatedAt: "" });

/** One player's points in one game, or undefined if the game isn't scored (or he didn't play). */
export function gamePoints(sp: SeasonPoints | null, eventId: string, name: string): number | undefined {
  return sp?.games[eventId]?.players[nameKey(name)];
}

/** Season totals by nameKey: finished games, plus this week's live points for games not yet finished. */
export function seasonTotals(sp: SeasonPoints | null, live: LivePoints | null): Map<string, number> {
  const totals = new Map<string, number>();
  const scoredThisWeek = new Set<string>();
  for (const g of Object.values(sp?.games ?? {})) {
    for (const [k, v] of Object.entries(g.players)) {
      totals.set(k, (totals.get(k) ?? 0) + v);
      if (live && g.week === live.week) scoredThisWeek.add(k);
    }
  }
  if (live && live.seasonType === 2) {
    for (const p of Object.values(live.players)) {
      const k = nameKey(p.name);
      if (!scoredThisWeek.has(k)) totals.set(k, (totals.get(k) ?? 0) + p.points);
    }
  }
  return totals;
}
