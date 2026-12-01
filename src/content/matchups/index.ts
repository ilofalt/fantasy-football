import type { WeekMatchups } from "@/lib/matchups/types";
import week13 from "./week-13.json";

// The current week's matchups with full rosters. To update, replace this with
// the new week's file (same shape as week-13.json). The Matchups tab shows this
// snapshot unless the live scoreboard (written by the Lambda) is for a newer week.
export const currentMatchups: WeekMatchups = week13 as WeekMatchups;
