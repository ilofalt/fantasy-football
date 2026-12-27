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
import StatsPoints from "./StatsPopover";
import { PlayerAvatar, PlayerName } from "./PlayerCard";
import { useWeatherRows, WeatherBackdrop, WeatherSticker } from "./Weather";

type RowWeather = ReturnType<ReturnType<typeof useWeatherRows>["bitsOf"]>;

/** His photo, with his game's weather sticker on it when there's a forecast. */
function Photo({ p, size, wx }: { p: BetaPlayer; size: number; wx: RowWeather }) {
  if (!wx) return <PlayerAvatar p={p} size={size} />;
  return (
    <Box sx={{ position: "relative", flexShrink: 0, display: "flex" }}>
      <PlayerAvatar p={p} size={size} />
      <WeatherSticker w={wx.w} onOpen={wx.open} />
    </Box>
  );
}
import { InjuryTag } from "./PlayerNews";
import { Empty, Section } from "./ui";

// Yahoo-style stat grid for the Players tab: one row per player, a column for every stat, and
// any column can be clicked to sort. Season stats come from ESPN through /api/beta/stats.

export type SortDir = "asc" | "desc";

import { GROUPS, type Col, type Group } from "@/lib/players/statGroups";
export { GROUPS };

// Shared across the page so switching tabs doesn't refetch.
let statsPromise: Promise<SeasonStats | null> | null = null;

/** Season stats for every player, and a function that reads any grid column for one player. */
export function useStatValue() {
  const { espnIdOf, shownProjOf, pointsOf } = useBeta();
  const [stats, setStats] = useState<SeasonStats | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // A failed load isn't kept: the next place that needs the stats asks again.
    statsPromise ??= loadSeasonStats().then((s) => {
      if (!s) statsPromise = null;
      return s;
    });
    statsPromise.then((s) => {
      setStats(s);
      setFailed(!s);
    });
  }, []);
  const index = useMemo(() => new Map((stats?.columns ?? []).map((c, i) => [c, i])), [stats]);
  const value = useCallback(
    (p: BetaPlayer, id: string): number | null => {
      if (id === "proj") return shownProjOf(p);
      if (id === "wk") return pointsOf(p);
      if (p.pos === "DEF") {
        const d = stats?.defenses?.[p.team];
        return !d
          ? null
          : id === "fpts"
            ? d.fpts
            : id === "gamesPlayed"
              ? d.games
              : id === "fptsPerGame"
                ? d.fpts / d.games
                : null;
      }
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
    },
    [stats, index, espnIdOf, shownProjOf, pointsOf],
  );
  return { value, loaded: stats !== null, failed, season: stats?.season ?? 0 };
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
const GROUP_SHORT: Record<string, string> = {
  Passing: "Pass",
  Rushing: "Rush",
  Receiving: "Rec",
  Kicking: "Kick",
  Defense: "Def",
};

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
  wx,
}: {
  p: BetaPlayer;
  value: (p: BetaPlayer, id: string) => number | null;
  sortKey: string;
  sortLabel: string;
  status: string;
  actions: ReactNode;
  groups: Group[];
  /** His game's weather (a pickup can be playing in snow). */
  wx: RowWeather;
}) {
  const { statsOf } = useBeta();
  const shown = new Set(groups.map((g) => g.label));
  const lines = PHONE_LINES.filter((l) => shown.has(l.group))
    .map((l) => ({
      group: l.group,
      parts: l.parts
        .map((part) => {
          const v = value(p, part.id);
          const of = part.of ? value(p, part.of) : null;
          return {
            ...part,
            v,
            text:
              v === null ? "" : part.of && of !== null ? `${fmt(v)}/${fmt(of)} ${part.unit}` : `${fmt(v)} ${part.unit}`,
          };
        })
        .filter((x) => x.v !== null),
    }))
    // Only the kinds of stats he has: a receiver with 0 passing attempts gets no passing line.
    .filter((l) => l.parts.some((x) => (x.v ?? 0) !== 0 || x.id === sortKey));
  const key = sortKey === "name" ? "proj" : sortKey;
  const big = value(p, key);
  const digits = key === "proj" || key === "fpts" || key === "fptsPerGame" || key === "wk" ? 2 : 0;
  return (
    <Stack
      direction="row"
      spacing={0.75}
      sx={{
        alignItems: "center",
        px: 1,
        py: 0.5,
        borderBottom: 1,
        borderColor: "divider",
        ...(wx && { position: "relative", isolation: "isolate" }),
      }}
    >
      {wx && <WeatherBackdrop w={wx.w} seed={p.id} />}
      <Photo p={p} size={26} wx={wx} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600, minWidth: 0, fontSize: "0.82rem", lineHeight: 1.25 }}>
            <PlayerName p={p} />
          </Typography>
          <InjuryTag p={p} short="always" />
        </Stack>
        <Typography noWrap color="textSecondary" sx={{ display: "block", fontSize: "0.68rem", lineHeight: 1.3 }}>
          {p.pos} · {p.team}
          {/* The Add or Claim button already says these two, and his season points need the room. */}
          {status === "FA" || status === "Waivers" ? "" : ` · ${status}`}
          {key !== "fpts" && value(p, "fpts") !== null ? ` · ${fmt(value(p, "fpts"), 2)} FPTS` : ""}
        </Typography>
        {lines.length > 0 && (
          <Typography
            noWrap
            color="textSecondary"
            sx={{ display: "block", fontSize: "0.68rem", lineHeight: 1.3, fontVariantNumeric: "tabular-nums" }}
          >
            {lines.map((l, li) => (
              <Box component="span" key={l.group}>
                {li > 0 ? " | " : ""}
                <Box component="span" sx={{ fontWeight: 700 }}>
                  {GROUP_SHORT[l.group] ?? l.group}
                </Box>{" "}
                {l.parts.map((x, i) => (
                  <Box
                    component="span"
                    key={x.id}
                    sx={x.id === sortKey || x.of === sortKey ? { fontWeight: 700, color: "primary.main" } : undefined}
                  >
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
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: "0.85rem",
            lineHeight: 1.15,
            color: big === null ? "text.secondary" : undefined,
          }}
        >
          {key === "wk" ? (
            <StatsPoints points={big} stats={statsOf(p)}>
              {fmt(big, digits)}
            </StatsPoints>
          ) : (
            fmt(big, digits)
          )}
        </Typography>
        <Typography noWrap color="textSecondary" sx={{ fontSize: "0.6rem", lineHeight: 1.1, maxWidth: 56 }}>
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
  const { statsOf } = useBeta();
  // Game-day weather on each player, for pickups.
  const weather = useWeatherRows();
  const mixed = pos === "ALL" || pos === "FLEX";
  const SMALL_SCREEN_SKIP = ["completions", "receivingYardsAfterCatch", "fumblesLost"];
  const groups = GROUPS.filter((g) => g.for.includes(pos))
    .map((g) => ({
      ...g,
      cols: g.cols.filter((c) =>
        mixed ? g.label === "Fantasy" || MIXED_COLS.includes(c.id) : lg || !SMALL_SCREEN_SKIP.includes(c.id),
      ),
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
    sortKey === "name" || !sortCol || !sortGroup
      ? "proj"
      : sortGroup.label === "Fantasy"
        ? sortCol.label.toLowerCase()
        : `${GROUP_SHORT[sortGroup.label] ?? sortGroup.label} ${sortCol.label}`;
  return (
    <>
      {/* Phones: a tight row per player (the same style as My Team), so nothing scrolls sideways. */}
      <Box sx={{ display: { xs: "block", md: "none" } }}>
        <Section
          title="Players"
          action={
            <Stack direction="row" spacing={0.25} sx={{ alignItems: "center" }}>
              <Typography sx={{ fontSize: "0.75rem", color: "text.secondary" }}>Sort</Typography>
              <Select
                variant="standard"
                disableUnderline
                value={sortKey}
                onChange={(e) => e.target.value !== sortKey && onSort(e.target.value)}
                inputProps={{ "aria-label": "Sort by" }}
                renderValue={(v) => (v === "name" ? "Name" : (cols.find((c) => c.id === v)?.label ?? v))}
                sx={{ fontSize: "0.75rem", fontWeight: 700, "& .MuiSelect-select": { py: 0, pr: "18px !important" } }}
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
                aria-label={
                  sortDir === "desc" ? "Highest first: tap for lowest first" : "Lowest first: tap for highest first"
                }
                onClick={() => onSort(sortKey)}
                sx={{ width: 36, height: 36, my: -1 }}
              >
                {sortDir === "desc" ? (
                  <ArrowDownwardIcon sx={{ fontSize: 14 }} />
                ) : (
                  <ArrowUpwardIcon sx={{ fontSize: 14 }} />
                )}
              </IconButton>
            </Stack>
          }
        >
          {rows.length === 0 && <Empty>No players match.</Empty>}
          {rows.map((p) => (
            <PhoneRow
              key={p.id}
              p={p}
              value={value}
              sortKey={sortKey}
              sortLabel={sortLabel}
              status={status(p)}
              actions={actions(p)}
              groups={groups}
              wx={weather.bitsOf(p)}
            />
          ))}
        </Section>
      </Box>
      <Box
        sx={{
          display: { xs: "none", md: "block" },
          overflowX: "auto",
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
        }}
      >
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
            <TableRow
              sx={{
                "& th": {
                  bgcolor: "action.hover",
                  fontWeight: 700,
                  fontSize: "0.78rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                  py: 0.75,
                },
              }}
            >
              <TableCell
                sx={{
                  ...sticky,
                  zIndex: 3,
                  bgcolor: "var(--mui-palette-background-paper) !important",
                  backgroundImage: "linear-gradient(var(--mui-palette-action-hover), var(--mui-palette-action-hover))",
                }}
              >
                Players
              </TableCell>
              {groups.map((g) => (
                <TableCell
                  key={g.label}
                  colSpan={g.cols.length}
                  align="center"
                  sx={{ borderLeft: 1, borderColor: "divider" }}
                >
                  {g.label}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell sx={{ ...sticky, zIndex: 3, fontWeight: 700, minWidth: 200 }}>
                <TableSortLabel
                  active={sortKey === "name"}
                  direction={sortKey === "name" ? sortDir : "asc"}
                  onClick={() => onSort("name")}
                >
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
                    <TableSortLabel
                      active={sortKey === c.id}
                      direction={sortKey === c.id ? sortDir : "desc"}
                      onClick={() => onSort(c.id)}
                    >
                      {c.label}
                    </TableSortLabel>
                  </TableCell>
                )),
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((p) => {
              const wx = weather.bitsOf(p);
              return (
                <TableRow key={p.id} hover>
                  {/* The column stays put while the stats scroll, so the weather goes behind it (zIndex makes it a
                    layer of its own, which the weather sits at the back of). */}
                  <TableCell sx={sticky}>
                    {wx && <WeatherBackdrop w={wx.w} seed={p.id} />}
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Photo p={p} size={32} wx={wx} />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 600, maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis" }}
                          >
                            <PlayerName p={p} />
                          </Typography>
                          <InjuryTag p={p} />
                        </Stack>
                        <Typography variant="caption" color="textSecondary">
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
                        {c.id === "wk" ? (
                          <StatsPoints points={value(p, "wk")} stats={statsOf(p)}>
                            {shown(p, g, c)}
                          </StatsPoints>
                        ) : (
                          shown(p, g, c)
                        )}
                      </TableCell>
                    )),
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>
      {weather.sheet}
    </>
  );
}
