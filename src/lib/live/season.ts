import { nameKey, type GameShape, type LivePoints } from "./types";

// Every finished game's fantasy points, scored with the league's rules (src/lib/live/scoring.ts)
// and kept in data/season-points.json by the scoreboard Lambda. Game logs and season totals read it,
// so there is a single scoring everywhere.

export interface SeasonGame {
  week: number;
  /**
   * How far the game's scoring has been checked: 0 (or missing) scored at the final whistle, 1 checked
   * again once the post-game window is over (POST_GAME_MS after kickoff), 2 checked again after
   * Tuesday's stat corrections. See checkDue. -1 is a finished game ESPN hasn't given a full box score
   * for yet: these are its last live points, and it's tried again every minute.
   */
  checks?: number;
  /** Points by nameKey(name), for everyone who played in the game. */
  players: Record<string, number>;
  /** Defense points by team abbreviation (Yahoo style). */
  defenses: Record<string, number>;
  /** What the re-checks changed, with the new stat line, so the beta can say what a correction was. */
  corrections?: StatCorrection[];
  /** How much of the game the scoring was read from, so a later, thinner answer is turned down. */
  shape?: GameShape;
  /** Its stat lines are in the season's lines file (SeasonLines). */
  lined?: boolean;
}

/** One player's stat line in one game, for the popup on his points in his game log. */
export interface GameLine {
  /** The scoring stats: "212 Pass Yds, 2 Pass TD, 1 Int" (src/lib/live/breakdown.ts reads it). */
  line: string;
  /** ESPN's box score at a glance: "18/27, 212 yds, 2 TD · 3 car, 14 yds". */
  box?: string;
}

/**
 * Every finished game's stat lines, kept beside the season's points (data/season-lines.json) by the
 * scoreboard Lambda. A file of its own: the points file is read every minute, these only for a game log.
 */
export interface SeasonLines {
  season: number;
  /** By ESPN event id. */
  games: Record<
    string,
    {
      week: number;
      /** By nameKey(name). */
      players: Record<string, GameLine>;
      /** By team abbreviation (Yahoo style). */
      defenses: Record<string, string>;
    }
  >;
}

/** The lines file that goes with a season points file: data/season-points.json → data/season-lines.json. */
export const linesKey = (seasonKey: string) => seasonKey.replace(/season-points\.json$/, "season-lines.json");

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

export const emptySeason = (season: number): SeasonPoints => ({
  season,
  games: {},
  weeksDone: [],
  updatedAt: "",
  version: SEASON_VERSION,
});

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

/** Season points and games played by nameKey: finished games, plus this week's live points for games not yet finished. */
export function seasonLines(
  sp: SeasonPoints | null,
  live: LivePoints | null,
): Map<string, { fpts: number; games: number }> {
  const totals = new Map<string, { fpts: number; games: number }>();
  const add = (k: string, points: number) => {
    const t = totals.get(k);
    if (!t) totals.set(k, { fpts: points, games: 1 });
    else {
      t.fpts += points;
      t.games++;
    }
  };
  const scoredThisWeek = new Set<string>();
  for (const g of Object.values(sp?.games ?? {})) {
    for (const [k, v] of Object.entries(g.players)) {
      add(k, v);
      if (live && g.week === live.week) scoredThisWeek.add(k);
    }
  }
  if (live && live.seasonType === 2) {
    for (const p of Object.values(live.players)) {
      const k = nameKey(p.name);
      if (!scoredThisWeek.has(k)) add(k, p.points);
    }
  }
  return totals;
}

/** Each defense's season points and games: finished games, plus this week's live points for one still on. */
export function defenseTotals(
  sp: SeasonPoints | null,
  live: LivePoints | null,
): Record<string, { fpts: number; games: number }> {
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
  if (live && live.seasonType === 2)
    for (const d of Object.values(live.defenses)) if (!scoredThisWeek.has(d.team)) add(d.team, d.points);
  return out;
}
