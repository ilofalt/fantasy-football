import { findInWeek } from "@/lib/weekly/players";
import type { WeekData } from "@/lib/weekly/types";

// A season pickup's points for the team that added him, from the weekly files (Yahoo's final points for
// every rostered player): every week in his stint that he's on that team's roster in the week's file.
// Weeks before the first file are written by hand in `earlier` (the 2026 files start at Week 1).

export interface Stint {
  player: string;
  /** e.g. "WR · LV" or "D/ST · WAS" */
  position: string;
  manager: string;
  /** The first week he counted for this team (he was on the roster at that Sunday's kickoff). */
  fromWeek: number;
  /** The last week he counted, once he's off the team. Open-ended while he's still on it. */
  toWeek?: number;
  /** Points and weeks from before the first weekly file, which the files can't give. */
  earlier?: { points: number; weeks: number };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Points and weeks on the roster for one stint. */
export function stintPoints(s: Stint, weeks: readonly WeekData[]): { points: number; weeksOnRoster: number } {
  let points = s.earlier?.points ?? 0;
  let weeksOnRoster = s.earlier?.weeks ?? 0;
  for (const w of weeks) {
    if (w.week < s.fromWeek || (s.toWeek !== undefined && w.week > s.toWeek)) continue;
    const p = findInWeek(w, s.player, s.position, s.manager);
    if (!p) continue;
    points += p.points;
    weeksOnRoster += 1;
  }
  return { points: round2(points), weeksOnRoster };
}
