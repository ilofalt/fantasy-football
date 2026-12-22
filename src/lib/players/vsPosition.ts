import { nameKey } from "../live/types";
import type { SeasonPoints } from "../live/season";

// How each NFL defense does against each position this season, the way Yahoo shows "31st vs RB" next
// to an opponent: the fantasy points it gives up a game to that position, ranked across the league.
// 1st is the stingiest (a tough matchup); 32nd gives up the most (a good one). Points come from every
// finished game in data/season-points.json, scored with the league's rules; a player counts for the team
// the player pool has him on, so a player traded during the season counts only in games for his new team.

export const RANK_POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"] as const;
export type RankPos = (typeof RANK_POSITIONS)[number];

export interface VsPosition {
  /** Points a game given up to the position. */
  allowed: number;
  games: number;
  /** 1 = fewest given up (toughest), up to the number of teams (easiest). */
  rank: number;
}

/** By defense (team abbreviation), then position. */
export type VsPositionTable = Record<string, Partial<Record<RankPos, VsPosition>>>;

export function vsPosition(
  sp: SeasonPoints,
  pool: readonly { name: string; pos: string; team: string }[],
): VsPositionTable {
  // Players by name; a name two players share is left out rather than guessed.
  const who = new Map<string, { pos: RankPos; team: string } | null>();
  for (const p of pool) {
    if (p.pos === "DEF" || !(RANK_POSITIONS as readonly string[]).includes(p.pos)) continue;
    const k = nameKey(p.name);
    who.set(k, who.has(k) ? null : { pos: p.pos as RankPos, team: p.team });
  }
  const total: Record<string, Record<string, number>> = {};
  const games: Record<string, number> = {};
  for (const g of Object.values(sp.games)) {
    const teams = Object.keys(g.defenses);
    // Only a full game counts (scored, both defenses there, not a game ESPN is still filling in).
    if (teams.length !== 2 || (g.checks ?? 0) < 0) continue;
    const [a, b] = teams;
    const vs = (team: string) => (team === a ? b : team === b ? a : null);
    for (const t of teams) {
      games[t] = (games[t] ?? 0) + 1;
      total[t] ??= {};
      // A defense's own points are what the other team's offense gave up to defenses.
      total[vs(t)!] ??= {};
      total[vs(t)!].DEF = (total[vs(t)!].DEF ?? 0) + g.defenses[t];
    }
    for (const [k, pts] of Object.entries(g.players)) {
      const p = who.get(k);
      const opp = p ? vs(p.team) : null;
      if (!p || !opp) continue;
      total[opp][p.pos] = (total[opp][p.pos] ?? 0) + pts;
    }
  }
  const out: VsPositionTable = {};
  for (const pos of RANK_POSITIONS) {
    const rows = Object.keys(games)
      .map((team) => ({ team, allowed: (total[team]?.[pos] ?? 0) / games[team] }))
      .sort((x, y) => x.allowed - y.allowed);
    rows.forEach((r, i) => {
      // Ties share the better rank.
      const rank = i > 0 && Math.abs(r.allowed - rows[i - 1].allowed) < 1e-9 ? out[rows[i - 1].team][pos]!.rank : i + 1;
      (out[r.team] ??= {})[pos] = { allowed: Math.round(r.allowed * 10) / 10, games: games[r.team], rank };
    });
  }
  return out;
}

/** "1st", "2nd", "31st". */
export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}

/** How good a matchup a rank is, out of `teams`: the top and bottom quarters stand out. */
export function matchupTone(rank: number, teams = 32): "good" | "bad" | "even" {
  if (rank > teams * 0.75) return "good";
  if (rank <= teams * 0.25) return "bad";
  return "even";
}
