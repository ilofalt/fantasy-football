"use client";

import { useMemo } from "react";
import type { LiveScores } from "@/components/BracketView";
import { playoffBracket, toiletBowlBracket, type PostseasonBracket } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";
import { betaBracket, secondBracket } from "@/lib/beta/brackets";
import { seedingOf } from "@/lib/beta/engine";
import { useBeta } from "./BetaContext";
import { useTeamProjection, useTeamScore } from "./LeaguePanel";

export interface BetaBracketData {
  seeded: SeededTeam[];
  /** Points so far in the week being played, from each team's beta starters, until the week is scored. */
  live: LiveScores;
  playoffs: PostseasonBracket;
  toiletbowl: PostseasonBracket;
}

/** Both brackets, with every game that's over counted, even while the rest of the week goes on. */
export function useBetaBrackets(): BetaBracketData | null {
  const { state, league } = useBeta();
  const projection = useTeamProjection();
  const score = useTeamScore();
  const live: LiveScores = { week: state?.week ?? 0, teams: {} };
  const done: Record<string, number> = {};
  if (state) {
    for (const manager of Object.keys(state.teams)) {
      const proj = projection(state.week, manager);
      const { points } = score(state.week, manager);
      // Nobody has played yet: no score to show, just as the Matchups tab shows none.
      if (proj && points !== null)
        live.teams[manager] = { points, proj: proj.total, done: proj.gamesLeft === 0, pace: proj.pace };
    }
    for (const [a, b] of state.matchups[String(state.week)] ?? [])
      if (live.teams[a]?.done && live.teams[b]?.done) for (const m of [a, b]) done[m] = live.teams[m].points;
  }
  // Scores change every minute while games are on; the brackets only when a game ends.
  const doneKey = JSON.stringify(done);
  const filled = useMemo(() => {
    if (!state) return null;
    const over = JSON.parse(doneKey) as Record<string, number>;
    if (state.ss) {
      // One bracket of its own, and no Toilet Bowl.
      const { bracket, seeded } = secondBracket(state, over);
      return { seeded, playoffs: bracket, toiletbowl: { advances: "loser" as const, rounds: [] } };
    }
    const seeded = seedingOf(state);
    return {
      seeded,
      playoffs: betaBracket(playoffBracket, "playoffs", state, seeded, over),
      toiletbowl: betaBracket(toiletBowlBracket, "toiletbowl", state, seeded, over),
    };
  }, [state, doneKey]);
  // The league site's own brackets, scored from Yahoo, with each team's color against its pre-game projection.
  if (league) {
    const { live: own } = league.brackets;
    const teams = Object.fromEntries(
      Object.entries(own.teams).map(([m, t]) => [m, { ...t, pace: projection(own.week, m)?.pace ?? null }]),
    );
    return { ...league.brackets, live: { ...own, teams } };
  }
  return filled && { ...filled, live };
}
