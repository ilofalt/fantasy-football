"use client";

import { useMemo, type ReactNode } from "react";
import historyJson from "@/content/history/history.json";
import { playoffBracket, toiletBowlBracket } from "@/content/postseason";
import { seedingStandings } from "@/content/projectedStandings";
import type { BetaState } from "@/lib/beta/types";
import type { HistoryGame } from "@/lib/history/types";
import { leagueState, rosterNumbers } from "@/lib/league/state";
import { useLivePoints } from "@/lib/live/liveStore";
import { liveWeekOf, useLiveSnapshot } from "@/lib/live/useLiveWeek";
import { seedTeams } from "@/lib/playoffs/seed";
import { fillBracket, withDecided } from "@/lib/season/auto";
import { useLeague } from "@/lib/season/leagueStore";
import BetaProvider, { type LeagueData } from "./BetaContext";

// The league site: the beta's pages showing the real Yahoo league instead of the beta's own. It hands them
// the league as the site's files have it (src/lib/league/state.ts), and they show every move greyed out
// (YahooLock), since moves are made on Yahoo.

const games = (historyJson as { games: HistoryGame[] }).games;

export default function LeagueSource({ children }: { children: ReactNode }) {
  const week = useLiveSnapshot();
  const { results } = useLeague();
  const live = useLivePoints();
  // The live points reload every 30 seconds; the league itself only changes when a week ends.
  const key = JSON.stringify(leagueState(week, results, games));
  const state = useMemo(() => JSON.parse(key) as BetaState, [key]);
  const league = useMemo((): LeagueData => {
    const seeded = seedTeams(seedingStandings());
    const decided = withDecided(results, week);
    const { points, projected, lines } = rosterNumbers(week);
    return {
      state,
      live,
      points,
      projected,
      lines,
      lineups: week.carried
        ? `Lineups are carried over from Week ${week.week - 1} until they're updated from Yahoo.`
        : `Yahoo lineups as of ${dayOf(week.updated)}.`,
      brackets: {
        seeded,
        live: liveWeekOf(week) ?? { week: week.week, teams: {} },
        playoffs: fillBracket(playoffBracket, seeded, decided),
        toiletbowl: fillBracket(toiletBowlBracket, seeded, decided),
      },
    };
  }, [state, live, week, results]);
  return <BetaProvider league={league}>{children}</BetaProvider>;
}

/** "2026-12-20" as "Dec 20". */
function dayOf(date: string): string {
  const t = new Date(`${date}T12:00:00`);
  return Number.isNaN(t.getTime()) ? date : t.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
