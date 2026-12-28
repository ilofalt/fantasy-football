// The live-points file the ESPN Lambda writes to S3 (data/live-points.json)
// and the Matchups tab overlays onto the week's lineups.

export type GameState = "pre" | "in" | "post";

export interface LiveGame {
  state: GameState;
  /** ESPN's short status, e.g. "Final", "Q3 4:12", "Sun 11:00 AM". */
  detail: string;
  /** Kickoff, as an ISO timestamp. Lets the page show it in the viewer's own time zone. */
  start?: string;
  /** Quarter (5 and up is overtime) and seconds left in it, while the game is on. */
  period?: number;
  clock?: number;
  /** The opponent (Yahoo style), whether this team is at home, and both scores, once ESPN has them. */
  opp?: string;
  home?: boolean;
  score?: number;
  oppScore?: number;
  /** The game has started but ESPN hasn't given usable stats for it yet: its zeros aren't real. */
  unscored?: true;
  /** ESPN didn't answer for this game the last time: its points are the ones read at this time. */
  pointsAt?: string;
}

/**
 * How much of a game a reading of ESPN's feeds held. These only grow while a game is played, so a
 * reading with less than the last one is a problem at ESPN, not a change in the game (see keep.ts).
 */
export interface GameShape {
  /** Teams whose game totals were there (2 when all is well). */
  teams: number;
  plays: number;
  drives: number;
  /** Lines in the player box score. */
  rows: number;
  /** Pass attempts, carries, catches and field goal tries. */
  touches: number;
  /** Both teams' points together. */
  score: number;
  /** The parts of the box score with anyone in them, e.g. "GB passing". */
  parts: string[];
}

/** The last good reading of a game, and since when newer ones have been a little short of it. */
export interface GameReading extends GameShape {
  shortSince?: string;
}

/**
 * A finished game the way Yahoo writes it: "Final W 31-21 @ LAC" (or "Final/OT L 20-23 vs BAL").
 * Null until the game is over and the score is known.
 */
export function finalLine(
  g: Partial<Pick<LiveGame, "state" | "detail" | "opp" | "home" | "score" | "oppScore">> | null | undefined,
): string | null {
  if (!g || g.state !== "post" || g.score === undefined || g.oppScore === undefined || !g.opp) return null;
  const result = g.score > g.oppScore ? "W" : g.score < g.oppScore ? "L" : "T";
  const final = /^Final\/\w+/.exec(g.detail ?? "")?.[0] ?? "Final";
  return `${final} ${result} ${g.score}-${g.oppScore} ${g.home ? "vs" : "@"} ${g.opp}`;
}

/**
 * A game in progress: the score from this team's side, the opponent and the clock,
 * e.g. "14-7 vs MIA · Q3 4:12". Null unless the game is on and the score is known.
 */
export function liveLine(
  g: Partial<Pick<LiveGame, "state" | "detail" | "opp" | "home" | "score" | "oppScore">> | null | undefined,
): string | null {
  if (!g || g.state !== "in" || g.score === undefined || g.oppScore === undefined || !g.opp) return null;
  const line = `${g.score}-${g.oppScore} ${g.home ? "vs" : "@"} ${g.opp}`;
  return g.detail ? `${line} · ${g.detail}` : line;
}

export interface LiveEntry {
  name: string;
  /** Team abbreviation in Yahoo's style (WAS, not ESPN's WSH). */
  team: string;
  points: number;
  /** Short stat line, e.g. "212 Pass Yds, 2 Pass TD, 3 Rush 1st Downs". */
  line: string;
  /** The box score at a glance, e.g. "18/27, 212 yds, 2 TD · 3 car, 14 yds" or "4 tgt, 3 rec, 56 yds, 1 TD". */
  box?: string;
  /**
   * The long ones the notifications call out (src/lib/notify/moments.ts), in the order they happened: his
   * touchdown plays of LONG_YARDS or more (the passer's and the scorer's), his made field goals of LONG_YARDS
   * or more, and a defense's pick-sixes.
   */
  long?: { td?: number[]; fg?: number[]; pick6?: number };
}

/** A touchdown or made field goal this long gets its own notification and sound. */
export const LONG_YARDS = 50;

export interface LivePoints {
  source: "ESPN";
  season: number;
  /** ESPN season type: 1 preseason, 2 regular season, 3 postseason. */
  seasonType: number;
  week: number;
  updatedAt: string;
  /** Keyed by team abbreviation (Yahoo style). Teams on bye are missing. */
  games: Record<string, LiveGame>;
  /** Keyed by playerKey(name, team). */
  players: Record<string, LiveEntry>;
  /** Team defenses, keyed by team abbreviation. */
  defenses: Record<string, LiveEntry>;
  /** The last good reading of each started game, by ESPN event id. */
  readings?: Record<string, GameReading>;
}

/** ESPN abbreviations that differ from Yahoo's. */
const ESPN_TO_YAHOO: Record<string, string> = { WSH: "WAS" };

export function yahooTeam(espnAbbr: string): string {
  const upper = espnAbbr.toUpperCase();
  return ESPN_TO_YAHOO[upper] ?? upper;
}

/**
 * Lookup key that survives the small differences between Yahoo's and ESPN's
 * player names: case, accents, punctuation, and suffixes like Jr. or III.
 */
export function playerKey(name: string, team: string): string {
  return `${nameKey(name)}|${yahooTeam(team)}`;
}

/** Just the name part of playerKey: for finding a player when his team isn't known. */
export function nameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’-]/g, "")
    .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
