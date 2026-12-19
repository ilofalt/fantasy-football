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
import IconButton from "@mui/material/IconButton";
import Select from "@mui/material/Select";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import Typography from "@mui/material/Typography";
import { loadSeasonStats, type SeasonStats } from "@/lib/beta/client";
import type { BetaPlayer, Pos } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { PlayerAvatar, PlayerName } from "./PlayerCard";
import { InjuryTag } from "./PlayerNews";
import { Empty, Section } from "./ui";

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
  /** Positions these stats belong to. Anyone else shows a blank instead of a 0 (a receiver has no passing line). */
  pos: Pos[];
}

const ALL_POS: (Pos | "ALL" | "FLEX")[] = ["ALL", "QB", "RB", "WR", "TE", "FLEX", "K", "DEF"];

export const GROUPS: Group[] = [
  {
    label: "Fantasy",
    for: ALL_POS,
    pos: ["QB", "RB", "WR", "TE", "K", "DEF"],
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
    pos: ["QB"],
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
    pos: ["QB", "RB", "WR", "TE"],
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
    pos: ["RB", "WR", "TE"],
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
    for: ["QB", "RB", "WR", "TE"],
    pos: ["QB", "RB", "WR", "TE"],
    cols: [{ id: "fumblesLost", label: "FumL", title: "Fumbles lost" }],
  },
  {
    label: "Kicking",
    for: ["ALL", "K"],
    pos: ["K"],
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

// --- Phone card ---------------------------------------------------------------------------
// On a phone each player is a card: the fantasy numbers big across the top, then one plain line per
// kind of stat he actually has ("Rushing  17 car · 43 yds · 3 1st"), so nothing is crammed or
// cut off. The stat being sorted on is highlighted.

/** How each stat group reads on a phone: label and how to show each stat. */
const PHONE_LINES: { group: string; parts: { id: string; unit: string; of?: string }[] }[] = [
  {
    group: "Passing",
    parts: [
      { id: "completions", unit: "cmp", of: "passingAttempts" },
      { id: "passingYards", unit: "yds" },
      { id: "passingTouchdowns", unit: "TD" },
      { id: "interceptions", unit: "INT" },
    ],
  },
  {
    group: "Rushing",
    parts: [
      { id: "rushingAttempts", unit: "car" },
      { id: "rushingYards", unit: "yds" },
      { id: "rushingTouchdowns", unit: "TD" },
      { id: "rushingFirstDowns", unit: "1st downs" },
    ],
  },
  {
    group: "Receiving",
    parts: [
      { id: "receptions", unit: "rec", of: "receivingTargets" },
      { id: "receivingYards", unit: "yds" },
      { id: "receivingTouchdowns", unit: "TD" },
      { id: "receivingFirstDowns", unit: "1st downs" },
      { id: "receivingYardsAfterCatch", unit: "YAC" },
    ],
  },
  {
    group: "Kicking",
    parts: [
      { id: "fieldGoalsMade", unit: "FG", of: "fieldGoalAttempts" },
      { id: "fieldGoalsMade50", unit: "from 50+" },
      { id: "longFieldGoalMade", unit: "long" },
      { id: "extraPointsMade", unit: "XP", of: "extraPointAttempts" },
    ],
  },
];

/** Short names for the stat groups on a phone row. */
const GROUP_SHORT: Record<string, string> = { Passing: "Pass", Rushing: "Rush", Receiving: "Rec", Kicking: "Kick", Defense: "Def" };

/**
 * A phone row, in the same tight style as My Team: picture, name, position · team · status · season
 * points, one line of his stats, and the sorted-by number on the right. Tap his name for everything.
 */
function PhoneRow({
  p,
  value,
  sortKey,
  sortLabel,
  status,
  actions,
  groups,
}: {
  p: BetaPlayer;
  value: (p: BetaPlayer, id: string) => number | null;
  sortKey: string;
  sortLabel: string;
  status: string;
  actions: ReactNode;
  groups: Group[];
}) {
  const shown = new Set(groups.map((g) => g.label));
  const lines = PHONE_LINES.filter((l) => shown.has(l.group))
    .map((l) => ({
      group: l.group,
      parts: l.parts
        .map((part) => {
          const v = value(p, part.id);
          const of = part.of ? value(p, part.of) : null;
          return { ...part, v, text: v === null ? "" : part.of && of !== null ? `${fmt(v)}/${fmt(of)} ${part.unit}` : `${fmt(v)} ${part.unit}` };
        })
        .filter((x) => x.v !== null),
    }))
    // Only the kinds of stats he has: a receiver with 0 passing attempts gets no passing line.
    .filter((l) => l.parts.some((x) => (x.v ?? 0) !== 0 || x.id === sortKey));
  const key = sortKey === "name" ? "proj" : sortKey;
  const big = value(p, key);
  const digits = key === "proj" || key === "fpts" || key === "fptsPerGame" ? 1 : key === "wk" ? 2 : 0;
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", px: 1, py: 0.5, borderBottom: 1, borderColor: "divider" }}>
      <PlayerAvatar p={p} size={26} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600, minWidth: 0, fontSize: "0.82rem", lineHeight: 1.25 }}>
            <PlayerName p={p} />
          </Typography>
          <InjuryTag p={p} />
        </Stack>
        <Typography noWrap color="text.secondary" sx={{ display: "block", fontSize: "0.68rem", lineHeight: 1.3 }}>
          {p.pos} · {p.team} · {status}
          {key !== "fpts" && value(p, "fpts") !== null ? ` · ${fmt(value(p, "fpts"), 1)} FPTS` : ""}
        </Typography>
        {lines.length > 0 && (
          <Typography noWrap color="text.secondary" sx={{ display: "block", fontSize: "0.68rem", lineHeight: 1.3, fontVariantNumeric: "tabular-nums" }}>
            {lines.map((l, li) => (
              <Box component="span" key={l.group}>
                {li > 0 ? " | " : ""}
                <Box component="span" sx={{ fontWeight: 700 }}>
                  {GROUP_SHORT[l.group] ?? l.group}
                </Box>{" "}
                {l.parts.map((x, i) => (
                  <Box component="span" key={x.id} sx={x.id === sortKey || x.of === sortKey ? { fontWeight: 700, color: "primary.main" } : undefined}>
                    {i > 0 ? " · " : ""}
                    {x.text}
                  </Box>
                ))}
              </Box>
            ))}
          </Typography>
        )}
      </Box>
      {/* The number the list is sorted by. */}
      <Box sx={{ flexShrink: 0, minWidth: 40, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
        <Typography sx={{ fontWeight: 700, fontSize: "0.85rem", lineHeight: 1.15, color: big === null ? "text.secondary" : undefined }}>{fmt(big, digits)}</Typography>
        <Typography noWrap color="text.secondary" sx={{ fontSize: "0.6rem", lineHeight: 1.1, maxWidth: 56 }}>
          {sortLabel}
        </Typography>
      </Box>
      <Box sx={{ flexShrink: 0 }}>{actions}</Box>
    </Stack>
  );
}

/** The stats "All" and "Flex" show (besides the fantasy ones): the ones that score points. */
const MIXED_COLS = [
  "passingYards",
  "passingTouchdowns",
  "interceptions",
  "rushingAttempts",
  "rushingYards",
  "rushingTouchdowns",
  "receivingTargets",
  "receptions",
  "receivingYards",
  "receivingTouchdowns",
  "fieldGoalsMade",
  "fieldGoalAttempts",
];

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
  // Every column has to fit without sideways scrolling. "All" and "Flex" mix positions, so they show a short
  // set of the stats that matter for fantasy; pick a position to see all of its stats. Small laptops (below lg)
  // also drop completions, yards after catch and fumbles lost from the position views.
  const theme = useTheme();
  const lg = useMediaQuery(theme.breakpoints.up("lg"));
  const mixed = pos === "ALL" || pos === "FLEX";
  const SMALL_SCREEN_SKIP = ["completions", "receivingYardsAfterCatch", "fumblesLost"];
  const groups = GROUPS.filter((g) => g.for.includes(pos))
    .map((g) => ({
      ...g,
      cols: g.cols.filter((c) => (mixed ? g.label === "Fantasy" || MIXED_COLS.includes(c.id) : lg || !SMALL_SCREEN_SKIP.includes(c.id))),
    }))
    .filter((g) => g.cols.length > 0);
  /** A stat cell: blank when the stat isn't his position's and he has none of it, so rows aren't walls of zeros. */
  const shown = (p: BetaPlayer, g: Group, c: Col) => {
    const v = value(p, c.id);
    return !g.pos.includes(p.pos) && !v ? "" : fmt(v, c.digits);
  };
  const sticky = { position: "sticky", left: 0, zIndex: 2, bgcolor: "background.paper" } as const;
  const cols = groups.flatMap((g) => g.cols);
  // What the phone rows show on the right: the sorted column's short name ("Rush Yds"), or Proj for a name sort.
  const sortGroup = groups.find((g) => g.cols.some((c) => c.id === sortKey));
  const sortCol = sortGroup?.cols.find((c) => c.id === sortKey);
  const sortLabel =
    sortKey === "name" || !sortCol || !sortGroup ? "proj" : sortGroup.label === "Fantasy" ? sortCol.label.toLowerCase() : `${GROUP_SHORT[sortGroup.label] ?? sortGroup.label} ${sortCol.label}`;
  return (
    <>
      {/* Phones: a tight row per player (the same style as My Team), so nothing scrolls sideways. */}
      <Box sx={{ display: { xs: "block", md: "none" } }}>
        <Section
          title="Players"
          action={
            <Stack direction="row" spacing={0.25} sx={{ alignItems: "center" }}>
              <Typography sx={{ fontSize: "0.68rem", color: "text.secondary" }}>Sort</Typography>
              <Select
                variant="standard"
                disableUnderline
                value={sortKey}
                onChange={(e) => e.target.value !== sortKey && onSort(e.target.value)}
                inputProps={{ "aria-label": "Sort by" }}
                renderValue={(v) => (v === "name" ? "Name" : (cols.find((c) => c.id === v)?.label ?? v))}
                sx={{ fontSize: "0.72rem", fontWeight: 700, "& .MuiSelect-select": { py: 0, pr: "18px !important" } }}
              >
                <MenuItem value="name" dense>
                  Name
                </MenuItem>
                {cols.map((c) => (
                  <MenuItem key={c.id} value={c.id} dense>
                    {c.title}
                  </MenuItem>
                ))}
              </Select>
              <IconButton
                size="small"
                aria-label={sortDir === "desc" ? "Highest first: tap for lowest first" : "Lowest first: tap for highest first"}
                onClick={() => onSort(sortKey)}
                sx={{ p: 0.25 }}
              >
                {sortDir === "desc" ? <ArrowDownwardIcon sx={{ fontSize: 14 }} /> : <ArrowUpwardIcon sx={{ fontSize: 14 }} />}
              </IconButton>
            </Stack>
          }
        >
          {rows.length === 0 && <Empty>No players match.</Empty>}
          {rows.map((p) => (
            <PhoneRow key={p.id} p={p} value={value} sortKey={sortKey} sortLabel={sortLabel} status={status(p)} actions={actions(p)} groups={groups} />
          ))}
        </Section>
      </Box>
    <Box sx={{ display: { xs: "none", md: "block" }, overflowX: "auto", border: 1, borderColor: "divider", borderRadius: 1 }}>
      <Table
        size="small"
        sx={{
          "& td, & th": { whiteSpace: "nowrap", px: 0.75, fontVariantNumeric: "tabular-nums" },
          // Sort arrows only on the sorted column, so they don't widen every header.
          "& .MuiTableSortLabel-root:not(.Mui-active) .MuiTableSortLabel-icon": { display: "none" },
        }}
      >
        <TableHead>
          {/* The group row is the shaded, small-caps title bar the other tabs use. */}
          <TableRow sx={{ "& th": { bgcolor: "action.hover", fontWeight: 700, fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.04em", py: 0.75 } }}>
            <TableCell sx={{ ...sticky, zIndex: 3, bgcolor: (t) => `${t.palette.background.paper} !important`, backgroundImage: (t) => `linear-gradient(${t.palette.action.hover}, ${t.palette.action.hover})` }}>
              Players
            </TableCell>
            {groups.map((g) => (
              <TableCell key={g.label} colSpan={g.cols.length} align="center" sx={{ borderLeft: 1, borderColor: "divider" }}>
                {g.label}
              </TableCell>
            ))}
          </TableRow>
          <TableRow>
            <TableCell sx={{ ...sticky, zIndex: 3, fontWeight: 700, minWidth: 200 }}>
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
                    {shown(p, g, c)}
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
