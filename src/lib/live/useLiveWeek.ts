"use client";

import { useMemo } from "react";
import { currentMatchups } from "@/content/matchups";
import { liveProjection, type WeekMatchups } from "@/lib/matchups/types";
import { applyLivePoints } from "./apply";
import { useLivePoints } from "./liveStore";

// The same live points the Matchups tab shows (ESPN's numbers over the week's lineups), by manager,
// for the brackets. Nothing while the week is upcoming or final: a final game's score lives in the
// bracket file instead.

export type LiveWeek = { week: number; teams: Record<string, { points: number; proj: number }> };

export function liveWeekOf(week: WeekMatchups): LiveWeek | undefined {
  if (week.status !== "live") return undefined;
  const teams: LiveWeek["teams"] = {};
  for (const m of week.matchups) for (const t of m.teams) teams[t.manager] = { points: t.points ?? 0, proj: liveProjection(t) };
  return { week: week.week, teams };
}

/** The current week's lineups with ESPN's live points laid over them (the site's shared live copy). */
export function useLiveSnapshot(): WeekMatchups {
  const live = useLivePoints(currentMatchups.status !== "final" && currentMatchups.status !== "upcoming");
  return useMemo(() => applyLivePoints(currentMatchups, live), [live]);
}

export default function useLiveWeek(): LiveWeek | undefined {
  return liveWeekOf(useLiveSnapshot());
}
