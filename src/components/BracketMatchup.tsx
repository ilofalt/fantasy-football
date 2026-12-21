"use client";

import { useCallback, useEffect, useState } from "react";
import { currentMatchups } from "@/content/matchups";
import type { RosterMatchup, WeekMatchups } from "@/lib/matchups/types";
import { finishWeek } from "@/lib/season/auto";
import { useLeague } from "@/lib/season/leagueStore";
import { useAuth } from "./AuthProvider";
import MatchupDetail from "./MatchupDetail";
import type { OpenGame } from "./BracketView";

// Opens a bracket game's matchup screen on the league site: the same window the Matchups tab opens,
// over the bracket. The week being played shows the live lineups (`live`, from useLiveSnapshot);
// an earlier week loads its saved lineups (src/content/matchups/week-N.json) when it's opened.

async function loadWeek(week: number, live: WeekMatchups): Promise<WeekMatchups | null> {
  if (week === live.week) return live;
  if (week === currentMatchups.week) return currentMatchups;
  try {
    return (await import(`@/content/matchups/week-${week}.json`)).default as WeekMatchups;
  } catch {
    return null;
  }
}

/** Bracket weeks that have lineups to show: the week being played (once it's started) and earlier ones. */
export function canOpenWeek(week: number, current: WeekMatchups = currentMatchups): boolean {
  return week < current.week || (week === current.week && current.status !== "upcoming");
}

export function useBracketMatchup(live: WeekMatchups) {
  const { user } = useAuth();
  const [open, setOpen] = useState<{ week: number; a: string; b: string } | null>(null);
  const [past, setPast] = useState<WeekMatchups | null>(null);

  const onOpen = useCallback<OpenGame>((week, a, b) => setOpen({ week, a, b }), []);
  useEffect(() => {
    if (!open || open.week === live.week) return;
    let cancelled = false;
    loadWeek(open.week, live).then((w) => !cancelled && setPast(w));
    return () => {
      cancelled = true;
    };
  }, [open, live]);

  const { results } = useLeague();
  const shown = open ? (open.week === live.week ? live : past?.week === open.week ? past : null) : null;
  const week = shown && finishWeek(shown, results[String(shown.week)]);
  const matchup: RosterMatchup | null =
    (open && week?.matchups.find((m) => m.teams.some((t) => t.manager === open.a) && m.teams.some((t) => t.manager === open.b))) || null;

  const dialog = (
    <MatchupDetail
      matchup={matchup}
      me={user?.manager ?? null}
      week={open?.week ?? live.week}
      note={week?.note}
      final={week?.status === "final"}
      onClose={() => setOpen(null)}
    />
  );
  return { onOpen, dialog };
}
