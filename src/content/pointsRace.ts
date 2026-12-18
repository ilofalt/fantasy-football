import { currentMatchups } from "./matchups";
import { STANDINGS_THROUGH_WEEK, standings } from "./standings";

// The most-points prize: whoever scores the most total points from Week 1
// through Week 17 gets their league dues back. Every week counts for every
// team, including a playoff bye week and Toilet Bowl weeks (Yahoo still scores
// a team's lineup on a bye).
//
// Weeks 1-14 come from the standings (points for). After the regular season,
// add each week's final scores for all 12 teams to `postseasonWeekPoints`.
// A week that's in progress is added live from the current matchups file.

export const POINTS_PRIZE_LAST_WEEK = 17;

export const postseasonWeekPoints: { week: number; points: Record<string, number> }[] = [];

export interface PointsRaceRow {
  rank: number;
  manager: string;
  /** Total through the last final week, plus the live week if one is in progress. */
  total: number;
  /** Points from the week in progress, already included in `total`. */
  live: number;
  /** Points behind the leader (0 for the leader). */
  behind: number;
}

export interface PointsRace {
  rows: PointsRaceRow[];
  /** Last week with final scores. */
  finalThroughWeek: number;
  /** The week in progress, if its live points are included. */
  liveWeek: number | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function pointsRace(): PointsRace {
  const totals = new Map(standings.map((s) => [s.manager, s.pointsFor]));
  let finalThroughWeek = STANDINGS_THROUGH_WEEK;
  for (const { week, points } of [...postseasonWeekPoints].sort((a, b) => a.week - b.week)) {
    if (week <= finalThroughWeek) continue;
    for (const [manager, pts] of Object.entries(points)) totals.set(manager, (totals.get(manager) ?? 0) + pts);
    finalThroughWeek = week;
  }

  const live = new Map<string, number>();
  const cm = currentMatchups;
  const liveWeek =
    cm.week > finalThroughWeek && cm.week <= POINTS_PRIZE_LAST_WEEK && cm.status !== "upcoming" ? cm.week : null;
  if (liveWeek !== null) {
    for (const m of cm.matchups) for (const t of m.teams) live.set(t.manager, t.points ?? 0);
    for (const b of cm.byes ?? []) live.set(b.team.manager, b.team.points ?? 0);
  }

  const sorted = [...totals.entries()]
    .map(([manager, pts]) => ({ manager, live: live.get(manager) ?? 0, total: round2(pts + (live.get(manager) ?? 0)) }))
    .sort((a, b) => b.total - a.total);
  const lead = sorted[0]?.total ?? 0;
  return {
    rows: sorted.map((r, i) => ({ rank: i + 1, ...r, behind: round2(lead - r.total) })),
    finalThroughWeek,
    liveWeek,
  };
}
