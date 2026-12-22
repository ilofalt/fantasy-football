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
