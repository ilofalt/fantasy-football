// "What you need": how many points the trailing team needs from everyone it has still to play to
// pass the other team, and the chance they score that many between them. Used by the matchup
// screens on the league site and the beta.
//
// It assumes the team that's ahead plays to its projection, so the gap falls on the trailing team's
// starters still to play (a tight end and a kicker both yet to go share it).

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
  /** Everyone still to play, most projected points to come first. */
  players: string[];
  /** Points they still have to score between them. */
  more: number;
  /** Points they're projected to score from here. */
  projectedMore: number;
  /** Whether any of their games has started (so the points are "more" on top of what they have). */
  started: boolean;
  /** Chance they score at least `more` from here, 0-1. */
  chance: number;
  /** One player, and he's a team defense ("they", not "he"). */
  defense: boolean;
}

/**
 * How much one player's fantasy score swings around his projection over a full game (one standard
 * deviation): about 3 points plus 40% of the projection, so a 15-point receiver lands anywhere
 * from roughly 6 to 24 two times in three.
 */
/**
 * The box shows up once the trailing team is down to this many players still to play. Before that
 * ("115.7 from Smith, Jacobs, Golden and 6 others") it only restates the win probability.
 */
export const MAX_NEED_PLAYERS = 4;

export const playerSd = (projected: number) => 3 + 0.4 * Math.max(0, projected);

/**
 * What the trailing team needs from its starters still to play. `trailing` is that team's live
 * projection and starters; `target` is the other team's live projection. Each player's points from
 * here swing independently, so their spreads add up (as variances). Null when nobody on the
 * trailing team has anything left to play, more than MAX_NEED_PLAYERS do, or the team isn't behind.
 */
export function pointsNeeded(trailing: { projection: number; players: NeedPlayer[] }, target: number): Need | null {
  if (trailing.projection >= target) return null;
  const toCome = (p: NeedPlayer) => Math.max(0, p.projected) * p.left;
  // Starters projected for nothing (Out, or a defense projected 0) aren't named.
  const left = trailing.players.filter((p) => p.left > 0 && toCome(p) > 0).sort((a, b) => toCome(b) - toCome(a));
  if (left.length === 0 || left.length > MAX_NEED_PLAYERS) return null;
  const projectedMore = left.reduce((s, p) => s + toCome(p), 0);
  const more = target - (trailing.projection - projectedMore);
  const sd = Math.sqrt(left.reduce((s, p) => s + playerSd(p.projected) ** 2 * p.left, 0));
  return {
    players: left.map((p) => p.name),
    more: Math.round(more * 10) / 10,
    projectedMore: Math.round(projectedMore * 10) / 10,
    started: left.some((p) => p.left < 1 || p.points !== 0),
    chance: 1 - normalCdf((more - projectedMore) / sd),
    defense: left.length === 1 && !!left[0].defense,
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
  return `about ${aPct(Math.round(p * 100))}`;
}

/** "a 14%", "an 82%": 8, 11, 18 and the eighties take "an". */
export function aPct(pct: number): string {
  const an = pct === 8 || pct === 11 || pct === 18 || (pct >= 80 && pct < 90);
  return `${an ? "an" : "a"} ${pct}%`;
}

/** "Travis Kelce", "T.J. Hockenson and Jake Moody", "A, B, C and D", "A, B, C and 2 others". */
export function namesText(names: string[]): string {
  if (names.length <= 2) return names.join(" and ");
  if (names.length <= 4) return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${names.slice(0, 3).join(", ")} and ${names.length - 3} others`;
}

/**
 * The sentence: "You need 18.4 from Travis Kelce to pass Daniel." from the viewer's point of view,
 * and the follow-up: "He's projected for 9.1: about a 14% chance he gets there." With more than one
 * player still to go: "...from T.J. Hockenson and Jake Moody..." and "They're projected for 17.0
 * between them: ...chance they get there."
 */
export function needText(
  team: string,
  opponent: string,
  need: Need,
  me?: string | null,
): { headline: string; detail: string } {
  const who = team === me ? "You need" : `${team} needs`;
  const them = opponent === me ? "you" : opponent;
  const more = need.started ? " more" : "";
  const one = need.players.length === 1;
  const they = !one || need.defense;
  return {
    headline: `${who} ${need.more.toFixed(2)}${more} from ${namesText(need.players)} to pass ${them}.`,
    detail: `${they ? "They're" : "He's"} projected for ${need.projectedMore.toFixed(2)}${more}${one ? "" : " between them"}: ${chanceText(need.chance)} chance ${they ? "they get" : "he gets"} there.`,
  };
}
