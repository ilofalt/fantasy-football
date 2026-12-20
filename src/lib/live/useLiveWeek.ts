"use client";

import { useEffect, useMemo, useState } from "react";
import { currentMatchups } from "@/content/matchups";
import { liveProjection, type WeekMatchups } from "@/lib/matchups/types";
import { applyLivePoints } from "./apply";
import type { LivePoints } from "./types";

// The same live points the Matchups tab shows (ESPN's numbers over the week's lineups), by manager,
// for the brackets. Nothing while the week is upcoming or final: a final game's score lives in the
// bracket file instead.

const LIVE_POINTS_URL = "/data/live-points.json";
const REFRESH_MS = 60_000;

export type LiveWeek = { week: number; teams: Record<string, { points: number; proj: number }> };

export function liveWeekOf(week: WeekMatchups): LiveWeek | undefined {
  if (week.status !== "live") return undefined;
  const teams: LiveWeek["teams"] = {};
  for (const m of week.matchups) for (const t of m.teams) teams[t.manager] = { points: t.points ?? 0, proj: liveProjection(t) };
  return { week: week.week, teams };
}

/** The current week's lineups with ESPN's live points laid over them, refreshed every minute. */
export function useLiveSnapshot(): WeekMatchups {
  const [live, setLive] = useState<LivePoints | null>(null);
  useEffect(() => {
    if (currentMatchups.status === "final" || currentMatchups.status === "upcoming") return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(LIVE_POINTS_URL, { cache: "no-store" });
        if (res.ok && !cancelled) setLive((await res.json()) as LivePoints);
      } catch {
        // No live file: the weekly file's points stand.
      }
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);
  return useMemo(() => applyLivePoints(currentMatchups, live), [live]);
}

export default function useLiveWeek(): LiveWeek | undefined {
  return liveWeekOf(useLiveSnapshot());
}
