import schedule from "../../public/beta/nfl-schedule.json";
import { SEASON } from "@/lib/season/config";

// The NFL's regular-season schedule (public/beta/nfl-schedule.json, from `npm run beta:nfl`), for byes.

type Week = Record<string, { opp: string; home: boolean; start?: string }>;
const weeks = schedule.weeks as Record<string, Week>;

/** Whether an NFL team (Yahoo's abbreviation) had a bye that week. Weeks the schedule doesn't have are never byes. */
export function isBye(team: string, week: number): boolean {
  const games = schedule.season === SEASON ? weeks[String(week)] : undefined;
  return !!games && !(team in games);
}

/** Each week's kickoffs (epoch ms) by NFL team, for this season; games without a time are left out. */
export const kickoffs: Record<string, Record<string, number>> = Object.fromEntries(
  schedule.season === SEASON
    ? Object.entries(weeks).map(([week, games]) => [
        week,
        Object.fromEntries(
          Object.entries(games)
            .map(([team, g]) => [team, Date.parse(g.start ?? "")] as const)
            .filter(([, t]) => !Number.isNaN(t)),
        ),
      ])
    : [],
);
