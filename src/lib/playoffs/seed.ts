// Seeding: top 6 make the playoffs, seeds 7-12 play the Toilet Bowl. The
// brackets themselves are in src/content/postseason.ts.
// Regular-season ties are broken by total points for (Yahoo's rule).

export interface StandingRow {
  manager: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  /** e.g. "W2" or "L1" */
  streak: string;
}

export interface SeededTeam extends StandingRow {
  seed: number;
}

export const PLAYOFF_TEAMS = 6;

export function winPct(row: StandingRow): number {
  const games = row.wins + row.losses + row.ties;
  return games === 0 ? 0 : (row.wins + row.ties / 2) / games;
}

/** Sort by win percentage, then points for, and number the seeds from 1. */
export function seedTeams(rows: StandingRow[]): SeededTeam[] {
  return [...rows]
    .sort((a, b) => winPct(b) - winPct(a) || b.pointsFor - a.pointsFor)
    .map((row, i) => ({ ...row, seed: i + 1 }));
}

function bySeed(seeded: SeededTeam[], seed: number): SeededTeam {
  const team = seeded.find((t) => t.seed === seed);
  if (!team) throw new Error(`No team at seed ${seed}`);
  return team;
}

/**
 * Games behind the last playoff spot (seed 6), as a display string.
 * Teams in the playoffs get null; a team tied with the 6th seed but behind on
 * points for gets "0".
 */
export function gamesBack(team: SeededTeam, seeded: SeededTeam[]): string | null {
  if (team.seed <= PLAYOFF_TEAMS) return null;
  const cutoff = bySeed(seeded, PLAYOFF_TEAMS);
  const gb = (cutoff.wins - team.wins + (team.losses - cutoff.losses)) / 2;
  return String(gb);
}
