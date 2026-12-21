import { nameKey, type LivePoints } from "./types";

// Every finished game's fantasy points, scored with the league's rules (src/lib/live/scoring.ts)
// and kept in data/season-points.json by the scoreboard Lambda. Game logs and season totals read it,
// so there is a single scoring everywhere.

export interface SeasonGame {
  week: number;
  /**
   * How far the game's scoring has been checked: 0 (or missing) scored at the final whistle, 1 checked
   * again once the post-game window is over (POST_GAME_MS after kickoff), 2 checked again after
   * Tuesday's stat corrections. See checkDue.
   */
  checks?: number;
  /** Points by nameKey(name), for everyone who played in the game. */
  players: Record<string, number>;
  /** Defense points by team abbreviation (Yahoo style). */
  defenses: Record<string, number>;
  /** What the re-checks changed, with the new stat line, so the beta can say what a correction was. */
  corrections?: StatCorrection[];
}

export interface StatCorrection {
  /** nameKey(name) for a player, the team abbreviation for a defense. */
  key: string;
  name: string;
  before: number;
  after: number;
  /** The stat line after the correction, e.g. "46 Rec Yds, 1 Rec TD". */
  line: string;
  /** The check that found it (see SeasonGame.checks). */
  check: number;
}

export interface SeasonPoints {
  season: number;
  /** Finished games, by ESPN event id. */
  games: Record<string, SeasonGame>;
  /** Weeks whose games are all scored and checked after Tuesday's stat corrections. */
  weeksDone: number[];
  updatedAt: string;
  /** SEASON_VERSION when written. An older file has every game checked again with today's scoring. */
  version?: number;
}

export const SEASON_VERSION = 2;

export const emptySeason = (season: number): SeasonPoints => ({ season, games: {}, weeksDone: [], updatedAt: "", version: SEASON_VERSION });

/** Kickoff to a few hours after the final whistle: live scoring keeps re-reading a game this long. */
export const POST_GAME_MS = 8 * 60 * 60 * 1000;

/**
 * When a finished game is due its stat-correction check: 6 pm Eastern (23:00 UTC) on the first Tuesday
 * after the post-game window. The NFL sends its stat corrections early in the week.
 */
export function correctionsCheckAt(kickoff: number): number {
  const d = new Date(kickoff + POST_GAME_MS);
  const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + ((2 - d.getUTCDay() + 7) % 7), 23);
  return at > d.getTime() ? at : at + 7 * 24 * 60 * 60 * 1000;
}

/** The check a finished game is due by `now` (see SeasonGame.checks): 0, 1 or 2. */
export function checkDue(kickoff: number, now: number): number {
  if (now >= correctionsCheckAt(kickoff)) return 2;
  return now - kickoff >= POST_GAME_MS ? 1 : 0;
}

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

/** Each defense's season points and games: finished games, plus this week's live points for one still on. */
export function defenseTotals(sp: SeasonPoints | null, live: LivePoints | null): Record<string, { fpts: number; games: number }> {
  const out: Record<string, { fpts: number; games: number }> = {};
  const scoredThisWeek = new Set<string>();
  const add = (team: string, points: number) => {
    const t = (out[team] ??= { fpts: 0, games: 0 });
    t.fpts = Math.round((t.fpts + points) * 100) / 100;
    t.games++;
  };
  for (const g of Object.values(sp?.games ?? {}))
    for (const [team, v] of Object.entries(g.defenses)) {
      add(team, v);
      if (live && g.week === live.week) scoredThisWeek.add(team);
    }
  if (live && live.seasonType === 2) for (const d of Object.values(live.defenses)) if (!scoredThisWeek.has(d.team)) add(d.team, d.points);
  return out;
}
