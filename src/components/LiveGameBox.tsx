"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { finalLine, type LiveEntry, type LiveGame } from "@/lib/live/types";

/**
 * The day and time of a kickoff, "Sunday, Dec 27 · 11:00 AM", in the viewer's own time zone. ESPN lists a game
 * whose time isn't set yet at midnight Eastern: that one gets its day and "time TBD".
 */
function kickoffText(start: string | undefined): string | null {
  const t = start ? Date.parse(start) : NaN;
  if (!start || Number.isNaN(t)) return null;
  const at = new Date(t);
  const tbd = /T0[45]:00(:00(\.0+)?)?Z$/.test(start);
  const day = at.toLocaleDateString([], {
    weekday: "long",
    month: "short",
    day: "numeric",
    ...(tbd ? { timeZone: "America/New_York" } : {}),
  });
  return `${day} · ${tbd ? "time TBD" : at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

/**
 * A player's game this week. Before kickoff: the opponent, how it ranks against his position, and the day and
 * time. Then live: the game's status, his fantasy points so far in the league's
 * scoring, his box score at a glance and the stats that scored. Shared by every version's player card.
 */
export default function LiveGameBox({
  game,
  entry,
  opponent,
  kickoff,
  rank,
  projected,
  color,
  eliminated = false,
}: {
  /** The game from ESPN's live file, if his team plays this week. */
  game?: LiveGame | null;
  entry?: LiveEntry | null;
  /** "@ KC", "vs Den", or a status line when the live file doesn't have the game yet. */
  opponent?: string;
  /** When it starts, from the schedule, so it's there all week and not only once the live file has the game. */
  kickoff?: string;
  /** The opponent's rank against his position (VsRank), shown next to it until kickoff. */
  rank?: ReactNode;
  projected?: number | null;
  /** His points' color while he's playing: ahead of or behind his projection. */
  color?: string;
  /** Second Season: the game knocked his team out of the playoffs. */
  eliminated?: boolean;
}) {
  const started = !!game && game.state !== "pre";
  // A finished game reads like Yahoo's: "Final W 28-7 vs MIA" (opponent included).
  const final = finalLine(game);
  const upcoming = started ? null : kickoffText(kickoff ?? game?.start);
  const status = final
    ? final
    : !game
      ? opponent || "No game this week"
      : game.state === "pre"
        ? game.start
          ? new Date(game.start).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })
          : game.detail
        : game.detail;
  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1.5 }}>
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", justifyContent: "space-between", mb: started ? 1 : 0 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2">This week&apos;s game</Typography>
          {upcoming && opponent ? (
            <>
              <Typography sx={{ fontWeight: 700 }}>
                {opponent}
                {rank}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {upcoming}
              </Typography>
            </>
          ) : (
            <Typography variant="body2" color="text.secondary" noWrap>
              {status}
              {game && opponent && !final ? ` · ${opponent}` : ""}
            </Typography>
          )}
        </Box>
        {game?.state === "in" && <Chip size="small" color="error" label="Live" />}
        {game?.state === "post" &&
          (eliminated ? (
            <Chip size="small" color="error" variant="outlined" label="Eliminated" />
          ) : (
            <Chip size="small" variant="outlined" label="Final" />
          ))}
      </Stack>
      {started ? (
        <>
          <Typography
            sx={{ fontWeight: 800, fontSize: "1.6rem", lineHeight: 1.1, fontVariantNumeric: "tabular-nums", color }}
          >
            {(entry?.points ?? 0).toFixed(2)}
            <Typography component="span" color="text.secondary" sx={{ fontSize: "0.85rem", fontWeight: 400, ml: 0.75 }}>
              pts{projected !== null && projected !== undefined ? ` · proj ${projected.toFixed(2)}` : ""}
            </Typography>
          </Typography>
          {entry?.box && (
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              {entry.box}
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {entry?.line || "No stats yet."}
          </Typography>
        </>
      ) : (
        projected !== null &&
        projected !== undefined && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Projected {projected.toFixed(2)} pts
          </Typography>
        )
      )}
    </Box>
  );
}
