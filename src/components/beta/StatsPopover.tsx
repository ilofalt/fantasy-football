"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Divider from "@mui/material/Divider";
import Popover from "@mui/material/Popover";
import Typography from "@mui/material/Typography";
import { breakdown } from "@/lib/live/breakdown";
import { useBeta } from "./BetaContext";

// Tap a player's fantasy points, once his game has started or is over, for his stat line that day: the box
// score at a glance, then each scoring stat with what it earned, adding up to his points (like Yahoo's).
// Used wherever a player's points for the week show: My Team, matchups, the player card, the Players list.
// For now it's on in the beta only, while it's tried out; the league site and Second Season show plain points.

/** What the popup shows about one player's game. */
export interface GameStats {
  name: string;
  pos: string;
  team: string;
  /** The game: "Final W 31-21 @ LAC", or "14-7 vs MIA · Q3 4:12" while it's on. */
  game?: string | null;
  /** ESPN's box score at a glance: "18/27, 212 yds, 2 TD · 3 car, 14 yds". */
  box?: string;
  /** The scoring stats: "212 Pass Yds, 2 Pass TD, 1 Int" (src/lib/live/breakdown.ts reads it). */
  line?: string;
}

const signed = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n).toFixed(2)}`;

/**
 * `children` (the points as the view already shows them) become a button that opens the popup. With no
 * stats for him (his game hasn't started, or nothing was recorded) they're left as they are.
 */
export default function StatsPoints({
  points,
  stats,
  children,
}: {
  points: number | null;
  stats: GameStats | null | undefined;
  children: ReactNode;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { league, second } = useBeta();
  if (league || second) return <>{children}</>;
  if (!stats || points === null || (!stats.line && !stats.box)) return <>{children}</>;

  const rows = breakdown(stats.line, stats.pos === "DEF");
  // A line that doesn't cover all his points (Yahoo's older lines keep only the top three stats) gets the
  // rest in one row, so the popup still adds up to the number that was tapped.
  const counted = rows.reduce((s, r) => s + (r.points ?? 0), 0);
  const rest = Math.round((points - counted) * 100) / 100;
  if (rows.length && Math.abs(rest) >= 0.05) rows.push({ label: "Other stats", value: "", points: rest });

  // The popup is portaled, but React still bubbles its clicks through here: stop them, so tapping inside it
  // doesn't also open the row's player card.
  const stop = (e: MouseEvent) => e.stopPropagation();
  return (
    <>
      <ButtonBase
        component="span"
        aria-label={`${stats.name}: ${points.toFixed(2)} points. See his stat line`}
        aria-haspopup="dialog"
        onClick={(e: MouseEvent<HTMLElement>) => {
          e.stopPropagation();
          setAnchor(e.currentTarget);
        }}
        sx={{
          font: "inherit",
          color: "inherit",
          verticalAlign: "baseline",
          borderRadius: 0.5,
          px: 0.25,
          mx: -0.25,
          textDecorationLine: "underline",
          textDecorationStyle: "dotted",
          textDecorationColor: "var(--mui-palette-text-secondary)",
          textUnderlineOffset: "3px",
          "&:hover": { bgcolor: "action.hover" },
          "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main", outlineOffset: 1 },
        }}
      >
        {children}
      </ButtonBase>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        onClick={stop}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        transformOrigin={{ vertical: "top", horizontal: "center" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": `${stats.name}'s stat line`,
            sx: { width: 288, maxWidth: "calc(100vw - 24px)", p: 1.5, mt: 0.5 },
          },
        }}
      >
        <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.25 }}>{stats.name}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          {stats.pos} · {stats.team}
          {stats.game ? ` · ${stats.game}` : ""}
        </Typography>
        {stats.box && (
          <Typography variant="body2" sx={{ mt: 0.75, fontVariantNumeric: "tabular-nums" }}>
            {stats.box}
          </Typography>
        )}
        <Divider sx={{ my: 1 }} />
        {rows.length ? (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "1fr auto auto",
              columnGap: 1.5,
              rowGap: 0.5,
              fontVariantNumeric: "tabular-nums",
              fontSize: "0.82rem",
            }}
          >
            {rows.map((r, i) => (
              <Box key={i} sx={{ display: "contents" }}>
                <Box component="span">{r.label}</Box>
                <Box component="span" sx={{ textAlign: "right", color: "text.secondary" }}>
                  {r.value}
                </Box>
                <Box
                  component="span"
                  data-stat-points={r.points ?? undefined}
                  sx={{ textAlign: "right", fontWeight: 600, minWidth: 48 }}
                >
                  {r.points === null ? "" : signed(r.points)}
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No scoring stats yet.
          </Typography>
        )}
        <Divider sx={{ my: 1 }} />
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <Typography sx={{ fontWeight: 700, fontSize: "0.85rem" }}>Fantasy points</Typography>
          <Typography
            data-stat-total={points}
            sx={{ fontWeight: 800, fontSize: "1rem", fontVariantNumeric: "tabular-nums" }}
          >
            {points.toFixed(2)}
          </Typography>
        </Box>
      </Popover>
    </>
  );
}
