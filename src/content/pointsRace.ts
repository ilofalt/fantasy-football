import { currentMatchups } from "./matchups";
import type { WeekMatchups } from "@/lib/matchups/types";
import type { Results } from "@/lib/season/auto";
import { LAST_WEEK } from "@/lib/season/config";
import { STANDINGS_THROUGH_WEEK, standings } from "./standings";

// The most-points prize: whoever scores the most total points from Week 1
// through Week 17 gets their league dues back. Every week counts for every
// team, including a playoff bye week and Toilet Bowl weeks (Yahoo still scores
// a team's lineup on a bye).
//
// Weeks 1-14 come from the standings (points for). After the regular season the
// site adds each finished week by itself; put Yahoo's final scores for all 12
// teams in `postseasonWeekPoints` to use those instead.
// A week that's in progress is added live from the current matchups file.

export const POINTS_PRIZE_LAST_WEEK = LAST_WEEK;

export const postseasonWeekPoints: { week: number; points: Record<string, number> }[] = [
  {
    week: 15,
    points: {
      Matthew: 93.12,
      Ethan: 107.66,
      Jonathan: 105.68,
      Zachary: 121.98,
      lanny: 114.7,
      Nicholas: 117.88,
      Isaiah: 117.54,
      Chris: 116.34,
      Raymond: 125.94,
      Daniel: 113.74,
      Andrew: 66.4,
      Noah: 122.78,
    },
  },
  {
    week: 16,
    points: {
      Matthew: 100.06,
      Nicholas: 88.04,
      Ethan: 111.86,
      Zachary: 100.54,
      Jonathan: 103.18,
      lanny: 126.2,
      Noah: 92.14,
      Chris: 92,
      Andrew: 101.26,
      Daniel: 103.68,
      Isaiah: 98.14,
      Raymond: 113.34,
    },
  },
];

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

/**
 * `week` is the current week as the page shows it (live points included), and `results` the finished
 * weeks the site scored itself (src/lib/season/auto.ts), so a finished week stays in the totals even
 * before its scores are added above.
 */
export function pointsRace(week: WeekMatchups = currentMatchups, results: Results = {}): PointsRace {
  const totals = new Map(standings.map((s) => [s.manager, s.pointsFor]));
  let finalThroughWeek = STANDINGS_THROUGH_WEEK;
  const entered = new Map<number, Record<string, number>>();
  for (const r of Object.values(results)) entered.set(r.week, r.scores);
  for (const w of postseasonWeekPoints) entered.set(w.week, w.points);
  for (const [w, points] of [...entered].sort((a, b) => a[0] - b[0])) {
    if (w <= finalThroughWeek || w > POINTS_PRIZE_LAST_WEEK) continue;
    for (const [manager, pts] of Object.entries(points)) totals.set(manager, (totals.get(manager) ?? 0) + pts);
    finalThroughWeek = w;
  }

  const live = new Map<string, number>();
  const liveWeek =
    week.week > finalThroughWeek && week.week <= POINTS_PRIZE_LAST_WEEK && week.status !== "upcoming"
      ? week.week
      : null;
  if (liveWeek !== null) {
    for (const m of week.matchups) for (const t of m.teams) live.set(t.manager, t.points ?? 0);
    for (const b of week.byes ?? []) live.set(b.team.manager, b.team.points ?? 0);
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
