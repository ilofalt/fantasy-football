"use client";

import { useMemo } from "react";
import { currentMatchups } from "@/content/matchups";
import { liveProjection, matchupDone, type WeekMatchups } from "@/lib/matchups/types";
import { finishWeek } from "@/lib/season/auto";
import { useLeague } from "@/lib/season/leagueStore";
import { applyLivePoints } from "./apply";
import { useLivePoints } from "./liveStore";

// The same live points the Matchups tab shows (ESPN's numbers over the week's lineups), by manager,
// for the brackets. Nothing while the week is upcoming or final: a final game's score lives in the
// bracket instead.

export type LiveWeek = { week: number; teams: Record<string, { points: number; proj: number; done?: boolean }> };

export function liveWeekOf(week: WeekMatchups): LiveWeek | undefined {
  if (week.status !== "live") return undefined;
  const teams: LiveWeek["teams"] = {};
  for (const m of week.matchups)
    for (const t of m.teams)
      teams[t.manager] = { points: t.points ?? 0, proj: liveProjection(t), done: matchupDone(m) };
  return { week: week.week, teams };
}

/** The week the site is on: the newest week file, or the week after it once the site has rolled over by itself. */
export function useWeekFile(): WeekMatchups {
  const { next } = useLeague();
  return next && next.week > currentMatchups.week ? next : currentMatchups;
}

/** The current week's lineups with ESPN's live points laid over them, and its final scores once it's over. */
export function useLiveSnapshot(): WeekMatchups {
  const file = useWeekFile();
  const { results } = useLeague();
  const live = useLivePoints(file.status !== "final");
  return useMemo(() => finishWeek(applyLivePoints(file, live), results[String(file.week)]), [file, live, results]);
}

export default function useLiveWeek(): LiveWeek | undefined {
  return liveWeekOf(useLiveSnapshot());
}
