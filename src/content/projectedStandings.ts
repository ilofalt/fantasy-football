import type { StandingRow } from "@/lib/playoffs/seed";
import { currentMatchups } from "./matchups";
import { REGULAR_SEASON_WEEKS, STANDINGS_THROUGH_WEEK, seedingNote, standings } from "./standings";

// Standings for seeding the brackets. While the last regular-season week is
// in progress, this plays it out as if every current leader wins, so the
// Playoffs and Toilet Bowl tabs show where the seeds are headed. Once the week
// is final and standings.ts is updated, this is just the real standings.

function nextStreak(streak: string, result: "W" | "L" | "T"): string {
  const m = /^([WLT])(\d+)$/.exec(streak);
  return m && m[1] === result ? `${result}${Number(m[2]) + 1}` : `${result}1`;
}

export function projectedWeek(): number | null {
  const cm = currentMatchups;
  return cm.week === STANDINGS_THROUGH_WEEK + 1 &&
    cm.week <= REGULAR_SEASON_WEEKS &&
    cm.status === "live"
    ? cm.week
    : null;
}

export function seedingStandings(): StandingRow[] {
  if (projectedWeek() === null) return standings;
  const rows = new Map(standings.map((r) => [r.manager, { ...r }]));
  for (const { teams } of currentMatchups.matchups) {
    const [a, b] = teams;
    const pa = a.points ?? 0;
    const pb = b.points ?? 0;
    for (const [me, mine, theirs] of [
      [a.manager, pa, pb],
      [b.manager, pb, pa],
    ] as const) {
      const r = rows.get(me);
      if (!r) continue;
      const result = mine > theirs ? "W" : mine < theirs ? "L" : "T";
      if (result === "W") r.wins += 1;
      else if (result === "L") r.losses += 1;
      else r.ties += 1;
      r.pointsFor = Math.round((r.pointsFor + mine) * 100) / 100;
      r.pointsAgainst = Math.round((r.pointsAgainst + theirs) * 100) / 100;
      r.streak = nextStreak(r.streak, result);
    }
  }
  return [...rows.values()];
}

/** Shown above both brackets. */
export function seedingStatus(): string {
  const week = projectedWeek();
  return week === null
    ? seedingNote()
    : `Projected seeds: Week ${week} isn't final, so this assumes every team leading right now wins.`;
}
