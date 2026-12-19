"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TableSortLabel from "@mui/material/TableSortLabel";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { loadSeasonStats, type SeasonStats } from "@/lib/beta/client";
import type { BetaPlayer, Pos } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { PlayerAvatar, PlayerName } from "./PlayerCard";
import { InjuryTag } from "./PlayerNews";

// Yahoo-style stat grid for the Players tab: one row per player, a column for every stat, and
// any column can be clicked to sort. Season stats come from ESPN through /api/beta/stats.

export type SortDir = "asc" | "desc";

interface Col {
  /** Sort key: a season stat name, or proj / wk / fptsPerGame. */
  id: string;
  label: string;
  title: string;
  digits?: number;
}

interface Group {
  label: string;
  cols: Col[];
  /** Which position filters show this group. */
  for: (Pos | "ALL" | "FLEX")[];
}

const ALL_POS: (Pos | "ALL" | "FLEX")[] = ["ALL", "QB", "RB", "WR", "TE", "FLEX", "K", "DEF"];

export const GROUPS: Group[] = [
  {
    label: "Fantasy",
    for: ALL_POS,
    cols: [
      { id: "proj", label: "Proj", title: "Projected points this week", digits: 1 },
      { id: "wk", label: "Wk", title: "Points so far this week", digits: 2 },
      { id: "fpts", label: "FPTS", title: "Fantasy points this season (league scoring)", digits: 1 },
      { id: "gamesPlayed", label: "GP", title: "Games played" },
    ],
  },
  {
    label: "Passing",
    for: ["ALL", "QB"],
    cols: [
      { id: "completions", label: "Cmp", title: "Completions" },
      { id: "passingAttempts", label: "Att", title: "Pass attempts" },
      { id: "passingYards", label: "Yds", title: "Passing yards" },
      { id: "passingTouchdowns", label: "TD", title: "Passing touchdowns" },
      { id: "interceptions", label: "Int", title: "Interceptions thrown" },
    ],
  },
  {
    label: "Rushing",
    for: ["ALL", "QB", "RB", "WR", "TE", "FLEX"],
    cols: [
      { id: "rushingAttempts", label: "Car", title: "Carries" },
      { id: "rushingYards", label: "Yds", title: "Rushing yards" },
      { id: "rushingTouchdowns", label: "TD", title: "Rushing touchdowns" },
      { id: "rushingFirstDowns", label: "1st", title: "Rushing first downs" },
    ],
  },
  {
    label: "Receiving",
    for: ["ALL", "RB", "WR", "TE", "FLEX"],
    cols: [
      { id: "receivingTargets", label: "Tgt", title: "Targets" },
      { id: "receptions", label: "Rec", title: "Receptions" },
      { id: "receivingYards", label: "Yds", title: "Receiving yards" },
      { id: "receivingTouchdowns", label: "TD", title: "Receiving touchdowns" },
      { id: "receivingFirstDowns", label: "1st", title: "Receiving first downs" },
      { id: "receivingYardsAfterCatch", label: "YAC", title: "Yards after catch" },
    ],
  },
  {
    label: "Misc",
    for: ["ALL", "QB", "RB", "WR", "TE", "FLEX"],
    cols: [{ id: "fumblesLost", label: "FumL", title: "Fumbles lost" }],
  },
  {
    label: "Kicking",
    for: ["ALL", "K"],
    cols: [
      { id: "fieldGoalsMade", label: "FGM", title: "Field goals made" },
      { id: "fieldGoalAttempts", label: "FGA", title: "Field goal attempts" },
      { id: "fieldGoalsMade50", label: "50+", title: "Field goals made from 50+ yards" },
      { id: "longFieldGoalMade", label: "Lng", title: "Longest field goal" },
      { id: "extraPointsMade", label: "XPM", title: "Extra points made" },
      { id: "extraPointAttempts", label: "XPA", title: "Extra point attempts" },
    ],
  },
];

// Shared across the page so switching tabs doesn't refetch.
let statsPromise: Promise<SeasonStats | null> | null = null;

/** Season stats for every player, and a function that reads any grid column for one player. */
export function useStatValue() {
  const { espnIdOf, projOf, pointsOf } = useBeta();
  const [stats, setStats] = useState<SeasonStats | null>(null);
  useEffect(() => {
    statsPromise ??= loadSeasonStats();
    statsPromise.then(setStats);
  }, []);
  const index = useMemo(() => new Map((stats?.columns ?? []).map((c, i) => [c, i])), [stats]);
  const value = useCallback((p: BetaPlayer, id: string): number | null => {
    if (id === "proj") return projOf(p);
    if (id === "wk") return pointsOf(p);
    const espn = espnIdOf(p);
    const row = espn && stats ? stats.players[espn] : undefined;
    if (!row) return null;
    if (id === "fptsPerGame") {
      const gp = row[index.get("gamesPlayed") ?? -1];
      const f = row[index.get("fpts") ?? -1];
      return gp && f !== null && f !== undefined ? f / gp : null;
    }
    const i = index.get(id);
    return i === undefined ? null : (row[i] ?? null);
  }, [stats, index, espnIdOf, projOf, pointsOf]);
  return { value, loaded: stats !== null, season: stats?.season ?? 0 };
}

const fmt = (v: number | null, digits = 0) => (v === null ? "–" : digits ? v.toFixed(digits) : String(Math.round(v)));

export default function PlayerGrid({
  rows,
  pos,
  sortKey,
  sortDir,
  onSort,
  value,
  status,
  actions,
}: {
  rows: BetaPlayer[];
  pos: Pos | "ALL" | "FLEX";
  sortKey: string;
  sortDir: SortDir;
  onSort: (id: string) => void;
  value: (p: BetaPlayer, id: string) => number | null;
  status: (p: BetaPlayer) => string;
  actions: (p: BetaPlayer) => ReactNode;
}) {
  const groups = GROUPS.filter((g) => g.for.includes(pos));
  const sticky = { position: "sticky", left: 0, zIndex: 2, bgcolor: "background.paper" } as const;
  const cols = groups.flatMap((g) => g.cols);
  return (
    <>
      {/* Phones: a card per player with every stat wrapped under his name, so nothing scrolls sideways. */}
      <Box sx={{ display: { xs: "block", md: "none" } }}>
        <TextField
          select
          size="small"
          label="Sort by"
          value={sortKey}
          onChange={(e) => e.target.value !== sortKey && onSort(e.target.value)}
          helperText={sortKey === "name" ? "" : sortDir === "desc" ? "Highest first. Pick it again below to flip." : "Lowest first."}
          sx={{ mb: 1, minWidth: 180 }}
        >
          <MenuItem value="name">Name</MenuItem>
          {cols.map((c) => (
            <MenuItem key={c.id} value={c.id}>
              {c.title}
            </MenuItem>
          ))}
        </TextField>
        {rows.map((p) => (
          <Box key={p.id} sx={{ py: 1, borderBottom: 1, borderColor: "divider" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <PlayerAvatar p={p} size={40} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: 600, minWidth: 0 }}>
                    <PlayerName p={p} />
                  </Typography>
                  <InjuryTag p={p} />
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                  {p.pos} · {p.team} · {status(p)}
                </Typography>
              </Box>
              {actions(p)}
            </Stack>
            <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 1.5, rowGap: 0.25, mt: 0.5, fontVariantNumeric: "tabular-nums" }}>
              {cols
                .filter((c) => value(p, c.id) !== null || c.id === "proj" || c.id === "fpts")
                .map((c) => (
                  <Typography key={c.id} variant="caption" color={c.id === sortKey ? "text.primary" : "text.secondary"} sx={{ fontWeight: c.id === "fpts" || c.id === sortKey ? 700 : undefined }}>
                    {c.label} {fmt(value(p, c.id), c.digits)}
                  </Typography>
                ))}
            </Box>
          </Box>
        ))}
      </Box>
    <Box sx={{ display: { xs: "none", md: "block" }, overflowX: "auto", border: 1, borderColor: "divider", borderRadius: 1 }}>
      <Table size="small" sx={{ "& td, & th": { whiteSpace: "nowrap", px: 1, fontVariantNumeric: "tabular-nums" } }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ ...sticky, zIndex: 3 }} />
            {groups.map((g) => (
              <TableCell key={g.label} colSpan={g.cols.length} align="center" sx={{ fontWeight: 700, borderLeft: 1, borderColor: "divider" }}>
                {g.label}
              </TableCell>
            ))}
          </TableRow>
          <TableRow>
            <TableCell sx={{ ...sticky, zIndex: 3, fontWeight: 700, minWidth: 220 }}>
              <TableSortLabel active={sortKey === "name"} direction={sortKey === "name" ? sortDir : "asc"} onClick={() => onSort("name")}>
                Player
              </TableSortLabel>
            </TableCell>
            {groups.flatMap((g) =>
              g.cols.map((c, i) => (
                <TableCell
                  key={`${g.label}-${c.id}`}
                  align="right"
                  title={c.title}
                  sortDirection={sortKey === c.id ? sortDir : false}
                  sx={{ fontWeight: 700, borderLeft: i === 0 ? 1 : 0, borderColor: "divider" }}
                >
                  <TableSortLabel active={sortKey === c.id} direction={sortKey === c.id ? sortDir : "desc"} onClick={() => onSort(c.id)}>
                    {c.label}
                  </TableSortLabel>
                </TableCell>
              ))
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.id} hover>
              <TableCell sx={sticky}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <PlayerAvatar p={p} size={32} />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis" }}>
                        <PlayerName p={p} />
                      </Typography>
                      <InjuryTag p={p} />
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {p.pos} · {p.team} · {status(p)}
                    </Typography>
                  </Box>
                  {actions(p)}
                </Stack>
              </TableCell>
              {groups.flatMap((g) =>
                g.cols.map((c, i) => (
                  <TableCell
                    key={`${g.label}-${c.id}`}
                    align="right"
                    sx={{
                      borderLeft: i === 0 ? 1 : 0,
                      borderColor: "divider",
                      fontWeight: c.id === "fpts" || c.id === sortKey ? 700 : undefined,
                      color: c.id === "fpts" ? "primary.main" : undefined,
                    }}
                  >
                    {fmt(value(p, c.id), c.digits)}
                  </TableCell>
                ))
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
    </>
  );
}
