"use client";

import { useSyncExternalStore } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { matchupTone, ordinal, RANK_POSITIONS, type RankPos, type VsPositionTable } from "@/lib/players/vsPosition";
import { useBeta } from "./BetaContext";

// Start/sit help: next to a player's opponent, how that defense does against his position this season
// ("2nd" next to Cowboys = the 2nd-most points given up to the position, a good matchup; "31st" = the
// 2nd-fewest, a tough one). Green is a good matchup, red a tough one.

let table: VsPositionTable | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function load() {
  loading ??= fetch("/api/beta/vs-position", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      // Refused (the ranks need a login): ask again the next time they're needed, once logged in.
      if (!d) {
        loading = null;
        return;
      }
      table = (d.teams as VsPositionTable) ?? {};
      listeners.forEach((l) => l());
    })
    .catch(() => {
      // No ranks this visit; the opponent still shows.
    });
}
function subscribe(l: () => void) {
  listeners.add(l);
  load();
  return () => listeners.delete(l);
}

/** Every defense's rank against each position (null until loaded). */
export const useVsPosition = () =>
  useSyncExternalStore(
    subscribe,
    () => table,
    () => null,
  );

const TEAMS = 32;

export default function VsRank({ team, pos }: { team: string; pos: string }) {
  const { gameOf } = useBeta();
  const ranks = useVsPosition();
  const g = gameOf(team);
  if (
    !ranks ||
    !g ||
    g === "bye" ||
    g === "out" ||
    g.state === "post" ||
    !(RANK_POSITIONS as readonly string[]).includes(pos)
  )
    return null;
  const r = ranks[g.opp]?.[pos as RankPos];
  if (!r || r.games < 3) return null;
  const tone = matchupTone(r.rank, TEAMS);
  const who =
    pos === "DEF"
      ? `${g.opp}'s offense gives up ${r.allowed} points a game to defenses`
      : `${g.opp} gives up ${r.allowed} points a game to ${pos}s`;
  const title = `${who}: ${ordinal(r.rank)} of ${TEAMS}. 1st is the easiest matchup, 32nd the toughest.`;
  return (
    <Tooltip title={title} enterTouchDelay={0} leaveTouchDelay={4000}>
      <Box
        component="span"
        aria-label={`${ordinal(r.rank)} against ${pos === "DEF" ? "defenses" : `${pos}s`}`}
        sx={{
          display: "inline-block",
          ml: 0.5,
          px: 0.5,
          borderRadius: 0.75,
          fontSize: "0.68rem",
          fontWeight: 700,
          lineHeight: "16px",
          verticalAlign: "baseline",
          fontVariantNumeric: "tabular-nums",
          color: tone === "good" ? "success.main" : tone === "bad" ? "error.main" : "text.secondary",
          bgcolor: tone === "even" ? "action.hover" : "transparent",
          border: 1,
          borderColor: tone === "good" ? "success.main" : tone === "bad" ? "error.main" : "transparent",
          cursor: "help",
        }}
      >
        {ordinal(r.rank)}
      </Box>
    </Tooltip>
  );
}
