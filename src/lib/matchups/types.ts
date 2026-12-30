// A week's matchups with full rosters (src/content/matchups/week-N.json),
// used for the clickable matchup detail view.

export interface RosterPlayer {
  /** Lineup slot: QB, RB, WR, TE, W/R/T, K, DEF, BN, or IR. */
  slot: string;
  name: string;
  position: string;
  nflTeam: string;
  /** Yahoo's projection. Kept in the data but never displayed. */
  projected: number;
  /** Actual fantasy points scored, once the game has been played. */
  points?: number;
  /**
   * Share of his NFL game still to play (0 to 1), set from the live file while it's on. Missing
   * with points means his game is over.
   */
  gameLeft?: number;
  /** His day so far at a glance, from the live file: "4 tgt, 3 rec, 56 yds, 1 TD" (a defense's scoring line). */
  statLine?: string;
  /**
   * Once the week is final: every stat that earned or cost him points, adding up to `points` (Yahoo's).
   * `npm run weekly:lines -- N` writes it; the popup on his points lists it.
   */
  line?: string;
  /** Kickoff or status, e.g. "Sun 2:25 pm vs LAR" or "Bye". */
  game: string;
  imageUrl: string | null;
}

// Teams are always identified by the manager's real name, never the Yahoo team name.
export interface RosterTeam {
  manager: string;
  record: string;
  rank: number;
  logoUrl: string | null;
  /** Yahoo's projected total for the starting lineup. The page recomputes it live with liveProjection(). */
  projected: number;
  /** Actual points scored by the starting lineup, once games have been played. */
  points?: number;
  players: RosterPlayer[];
}

/**
 * Which postseason bracket a game or bye belongs to. "fun": two teams that already have their places,
 * matched up so they still have a game; it counts for nothing (no record, no bracket), only its points do,
 * toward the Most Points Race, like every team's.
 */
export type Bracket = "playoffs" | "toiletbowl" | "fun";

export interface RosterMatchup {
  /** Stable id for deep links, e.g. "isaiah-vs-jonathan". */
  id: string;
  /** Postseason only: the bracket this game is in. */
  bracket?: Bracket;
  /** A placement game: the place the winner takes (3 for the 3rd place game). */
  place?: number;
  teams: [RosterTeam, RosterTeam];
}

/**
 * A postseason team with no opponent this week. Yahoo still scores its lineup,
 * and those points count toward the Most Points Race.
 */
export interface RosterBye {
  /** Stable id for deep links, e.g. "matthew-bye". */
  id: string;
  bracket: Bracket;
  team: RosterTeam;
  /** Already has its final place, not on a real bye: there's just no game this week. */
  idle?: true;
}

export interface WeekMatchups {
  week: number;
  updated: string;
  /**
   * Where the week stands when the snapshot was taken. "live" shows each
   * team's points so far; leave it out (or "upcoming") before kickoff.
   */
  status?: "upcoming" | "live" | "final";
  note?: string;
  /** Rolled over automatically with last week's lineups; Yahoo's haven't been copied in yet. */
  carried?: true;
  matchups: RosterMatchup[];
  /** Postseason teams on a bye this week, with their rosters and points. */
  byes?: RosterBye[];
}

export const STARTING_SLOTS = ["QB", "RB", "RB", "WR", "WR", "TE", "W/R/T", "K", "DEF"] as const;

/**
 * Whether the week's file already has his finished game, entered from Yahoo ("Final W 30-24 @ Dal" with
 * points). Those are the league's numbers: ESPN's live ones can be a first down or a three-and-out off
 * them, so they never replace these.
 */
export const enteredFinal = (p: RosterPlayer) => p.points !== undefined && /^Final\b/.test(p.game);

/** Share of a starter's game still to play: all of it before kickoff, none once it's over. */
const leftOf = (p: RosterPlayer) => (p.points === undefined ? 1 : (p.gameLeft ?? 0));

/** Whether every starter's game is over (or he's on a bye), so the team's score can't move. */
export const teamDone = (team: RosterTeam) =>
  team.players
    .filter((p) => p.slot !== "BN" && p.slot !== "IR")
    .every((p) => (p.points === undefined ? /^bye$/i.test(p.game.trim()) : !p.gameLeft));

/** Whether a matchup is decided: neither team has anyone left to play. */
export const matchupDone = (m: RosterMatchup) => m.teams.every(teamDone);

/**
 * Projected final score from what's happened so far, the way Yahoo and Sleeper project live: each
 * starter's points so far plus his Yahoo projection for the part of his game still to play. A
 * player with 0 a minute into his game is still projected nearly his full total.
 */
export function liveProjection(team: RosterTeam): number {
  const total = team.players
    .filter((p) => p.slot !== "BN" && p.slot !== "IR")
    .reduce((sum, p) => sum + (p.points ?? 0) + p.projected * leftOf(p), 0);
  return Math.round(total * 100) / 100;
}

/** Starters' projected points still to come, from games not started and the rest of games in progress. */
export function remainingProjection(team: RosterTeam): number {
  return team.players
    .filter((p) => p.slot !== "BN" && p.slot !== "IR")
    .reduce((sum, p) => sum + p.projected * leftOf(p), 0);
}

/** Standard normal CDF (Abramowitz-Stegun 7.1.26 erf approximation). */
export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/**
 * Chance that team A outscores team B, from the live projections. Each team's
 * remaining points are uncertain: a full game swings by `gameSd`, and the swing
 * shrinks as the share of the lineup still to play shrinks. Once nobody has
 * anything left to play, it's 1, 0, or 0.5 for a tie.
 */
export function winChance(a: RosterTeam, b: RosterTeam, gameSd: number): number {
  const variance = (t: RosterTeam) => {
    const full = t.players.filter((p) => p.slot !== "BN" && p.slot !== "IR").reduce((s, p) => s + p.projected, 0);
    return full > 0 ? gameSd ** 2 * Math.min(1, remainingProjection(t) / full) : 0;
  };
  const diff = liveProjection(a) - liveProjection(b);
  const sd = Math.sqrt(variance(a) + variance(b));
  if (sd === 0) return diff > 0 ? 1 : diff < 0 ? 0 : 0.5;
  return normalCdf(diff / sd);
}

/** A win chance as a whole percent, never showing 0% or 100% while games are left. */
export function winPct(p: number, decided: boolean): string {
  if (decided) return `${Math.round(p * 100)}%`;
  return `${Math.min(99, Math.max(1, Math.round(p * 100)))}%`;
}

/** The manager projected to win, or null for a projected tie. */
export function projectedWinner(
  a: { name: string; projected: number },
  b: { name: string; projected: number },
): string | null {
  if (a.projected === b.projected) return null;
  return a.projected > b.projected ? a.name : b.name;
}

/**
 * Pair up both teams' starters slot by slot (QB vs QB, RB1 vs RB1, ...), then
 * their bench and IR players. An empty slot is null.
 */
export function lineupRows(a: RosterTeam, b: RosterTeam) {
  const take = (team: RosterTeam) => {
    const pool = [...team.players];
    const starters = STARTING_SLOTS.map((slot) => {
      const i = pool.findIndex((p) => p.slot === slot);
      return i === -1 ? null : pool.splice(i, 1)[0];
    });
    return { starters, bench: pool.filter((p) => p.slot === "BN" || p.slot === "IR") };
  };
  const left = take(a);
  const right = take(b);
  const starters = STARTING_SLOTS.map((slot, i) => ({ slot, left: left.starters[i], right: right.starters[i] }));
  const benchLength = Math.max(left.bench.length, right.bench.length);
  const bench = Array.from({ length: benchLength }, (_, i) => ({
    left: left.bench[i] ?? null,
    right: right.bench[i] ?? null,
  }));
  return { starters, bench };
}
