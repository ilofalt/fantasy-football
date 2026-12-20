// "What you need": how many points the trailing team needs from its best player still to play to
// pass the other team, and the chance he scores that many. Used by the matchup screens on the
// league site and the beta.
//
// It assumes everyone else plays to his projection (both teams), so the whole gap falls on one
// player: the starter with the most projected points still to come.

import { normalCdf, liveProjection, type RosterTeam } from "./types";

export interface NeedPlayer {
  name: string;
  /** Points so far this week (0 before his game starts). */
  points: number;
  /** His projection for the whole game. */
  projected: number;
  /** Share of his game still to play: 1 before kickoff, 0 once it's over. */
  left: number;
  /** A team defense: "they", not "he". */
  defense?: boolean;
}

export interface Need {
  player: string;
  /** Points he still has to score. */
  more: number;
  /** Points he's projected to score from here. */
  projectedMore: number;
  /** Whether his game has started (so the points are "more" on top of what he has). */
  started: boolean;
  /** Chance he scores at least `more` from here, 0-1. */
  chance: number;
  defense: boolean;
}

/**
 * How much one player's fantasy score swings around his projection over a full game (one standard
 * deviation): about 3 points plus 40% of the projection, so a 15-point receiver lands anywhere
 * from roughly 6 to 24 two times in three.
 */
export const playerSd = (projected: number) => 3 + 0.4 * Math.max(0, projected);

/**
 * What the trailing team needs from its best player still to play. `trailing` is that team's live
 * projection and starters; `target` is the other team's live projection. Null when nobody on the
 * trailing team has anything left to play, or the team isn't behind.
 */
export function pointsNeeded(trailing: { projection: number; players: NeedPlayer[] }, target: number): Need | null {
  if (trailing.projection >= target) return null;
  const toCome = (p: NeedPlayer) => Math.max(0, p.projected) * p.left;
  const hope = trailing.players.filter((p) => p.left > 0 && toCome(p) > 0).sort((a, b) => toCome(b) - toCome(a))[0];
  if (!hope) return null;
  const projectedMore = toCome(hope);
  const more = target - (trailing.projection - projectedMore);
  const sd = playerSd(hope.projected) * Math.sqrt(hope.left);
  return {
    player: hope.name,
    more: Math.round(more * 10) / 10,
    projectedMore: Math.round(projectedMore * 10) / 10,
    started: hope.left < 1 || hope.points !== 0,
    chance: 1 - normalCdf((more - projectedMore) / sd),
    defense: !!hope.defense,
  };
}

/** The league site's version: which side is behind, and what it needs. Null once there's nothing left to play. */
export function rosterNeed(a: RosterTeam, b: RosterTeam): { team: string; opponent: string; need: Need } | null {
  const pa = liveProjection(a);
  const pb = liveProjection(b);
  if (pa === pb) return null;
  const [behind, ahead, target] = pa < pb ? [a, b, pb] : [b, a, pa];
  const players = behind.players
    .filter((p) => p.slot !== "BN" && p.slot !== "IR")
    .map((p): NeedPlayer => ({
      name: p.name,
      points: p.points ?? 0,
      projected: p.projected,
      left: p.points === undefined ? 1 : (p.gameLeft ?? 0),
      defense: p.position === "DEF",
    }));
  const need = pointsNeeded({ projection: liveProjection(behind), players }, target);
  return need ? { team: behind.manager, opponent: ahead.manager, need } : null;
}

/** "less than a 1%", "about a 14%", "better than a 99%" (followed by "chance"). */
export function chanceText(p: number): string {
  if (p < 0.01) return "less than a 1%";
  if (p > 0.99) return "better than a 99%";
  const pct = Math.round(p * 100);
  // "an 8%", "an 11%", "an 18%", "an 80-something%".
  const an = pct === 8 || pct === 11 || pct === 18 || (pct >= 80 && pct < 90);
  return `about ${an ? "an" : "a"} ${pct}%`;
}

/**
 * The sentence: "You need 18.4 from Travis Kelce to pass Daniel." from the viewer's point of view,
 * and the follow-up: "He's projected for 9.1. About a 14% chance he gets there."
 */
export function needText(team: string, opponent: string, need: Need, me?: string | null): { headline: string; detail: string } {
  const who = team === me ? "You need" : `${team} needs`;
  const them = opponent === me ? "you" : opponent;
  const more = need.started ? " more" : "";
  return {
    headline: `${who} ${need.more.toFixed(1)}${more} from ${need.player} to pass ${them}.`,
    detail: `${need.defense ? "They're" : "He's"} projected for ${need.projectedMore.toFixed(1)}${more}: ${chanceText(need.chance)} chance ${need.defense ? "they get" : "he gets"} there.`,
  };
}
