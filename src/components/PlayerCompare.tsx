"use client";

import type { ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import ResponsiveDialog from "./ResponsiveDialog";
import { shortName } from "./MatchupDetail";
import { GROUPS } from "@/lib/players/statGroups";

// Two or three players side by side: this week's projection and points, season fantasy points and
// every season stat their positions have, with the best number in each row picked out. Used by the
// beta's Players tab (where you can then add or trade for them) and the league site's player card.

export interface ComparePlayer {
  id: string;
  name: string;
  pos: string;
  team: string;
  photo?: string;
  /** Who has him: "Your team", "Daniel", "FA". */
  note?: string;
}

/** A stat for one player: proj, wk, fpts, fptsPerGame, gamesPlayed, or any season stat (rushingYards...). */
export type CompareValue = (p: ComparePlayer, id: string) => number | null;

export const MAX_COMPARE = 3;

/** Stats where less is better. */
const LOWER_IS_BETTER = new Set(["interceptions", "fumblesLost"]);

interface CompareRow {
  id: string;
  label: string;
  title: string;
  cells: string[];
  /** Columns holding the row's best number (none when it's a tie all round or only one player has it). */
  best: number[];
}

const fmt = (v: number | null, digits = 0) => (v === null ? "–" : digits ? v.toFixed(digits) : String(Math.round(v)));

/** The comparison's sections and rows for these players. Stat groups none of them play are left out. */
export function compareSections(
  players: ComparePlayer[],
  value: CompareValue,
): { label: string; rows: CompareRow[] }[] {
  const row = (
    id: string,
    label: string,
    title: string,
    digits: number,
    belongs: (p: ComparePlayer) => boolean = () => true,
  ): CompareRow => {
    const vals = players.map((p) => value(p, id));
    // A stat outside his position shows blank instead of a 0 (a receiver has no passing line).
    const cells = players.map((p, i) => (!belongs(p) && !vals[i] ? "" : fmt(vals[i], digits)));
    const nums = vals.map((v, i) => (cells[i] === "" ? null : v)).filter((v): v is number => v !== null);
    const target = nums.length < 2 ? null : LOWER_IS_BETTER.has(id) ? Math.min(...nums) : Math.max(...nums);
    const allSame = nums.length > 1 && nums.every((n) => n === nums[0]);
    const best = target === null || allSame ? [] : vals.flatMap((v, i) => (v === target && cells[i] !== "" ? [i] : []));
    return { id, label, title, cells, best };
  };
  const fantasy = [
    row("proj", "Proj", "Projected points this week", 2),
    row("wk", "Wk pts", "Points so far this week", 2),
    row("fpts", "FPTS", "Fantasy points this season", 2),
    row("fptsPerGame", "FPTS/G", "Fantasy points per game", 2),
    row("gamesPlayed", "GP", "Games played", 0),
  ].filter((r) => r.id !== "wk" || r.cells.some((c) => c !== "–"));
  const positions = new Set(players.map((p) => p.pos));
  const rest = GROUPS.filter((g) => g.label !== "Fantasy" && g.pos.some((x) => positions.has(x))).map((g) => ({
    label: g.label,
    rows: g.cols.map((c) => row(c.id, c.label, c.title, c.digits ?? 0, (p) => (g.pos as string[]).includes(p.pos))),
  }));
  return [{ label: "Fantasy", rows: fantasy }, ...rest];
}

export default function PlayerCompare({
  players,
  value,
  onRemove,
  onClose,
  picker,
  footer,
}: {
  players: ComparePlayer[];
  value: CompareValue;
  onRemove: (id: string) => void;
  onClose: () => void;
  /** Search box to add another player, shown while there's room for one. */
  picker?: ReactNode;
  /** Under the table: where the numbers come from, or what you can do next. */
  footer?: ReactNode;
}) {
  const sections = compareSections(players, value);
  // The label column: short labels on a phone, the full stat names (up to "Field goals made from 50+ yards") wider up.
  const n = Math.max(1, players.length);
  const cols = {
    xs: `minmax(56px, 0.7fr) repeat(${n}, minmax(0, 1fr))`,
    sm: `minmax(150px, 1.3fr) repeat(${n}, minmax(0, 1fr))`,
  };
  return (
    <ResponsiveDialog
      open
      onClose={onClose}
      fullWidth
      maxWidth={players.length > 2 ? "md" : "sm"}
      aria-labelledby="compare-title"
    >
      <IconButton
        aria-label="Close comparison"
        onClick={onClose}
        size="small"
        sx={{ position: "absolute", top: 10, right: 10, zIndex: 1 }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
      <Box sx={{ px: { xs: 1.5, sm: 3 }, pt: 2, pb: 1, pr: 6 }}>
        <Typography id="compare-title" sx={{ fontWeight: 700, fontSize: "1.1rem" }}>
          Compare players
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: "0.8rem" }}>
          The best number in each row is highlighted.
        </Typography>
      </Box>
      {players.length < MAX_COMPARE && picker && <Box sx={{ px: { xs: 1.5, sm: 3 }, pb: 1 }}>{picker}</Box>}
      <Box sx={{ px: { xs: 1, sm: 3 }, pb: 2, overflowY: "auto" }}>
        {/* Who's being compared: picture, name, position and team, who has him. On a wider screen it gets room
            above (inside it, so it keeps it while stuck to the top on scroll) and below, before the first section. */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: cols,
            columnGap: { xs: 0.5, sm: 1 },
            alignItems: "end",
            pt: { xs: 0, sm: 2 },
            pb: { xs: 1, sm: 1.5 },
            mb: { xs: 0, sm: 1 },
            borderBottom: 2,
            borderColor: "divider",
            position: "sticky",
            top: 0,
            bgcolor: "background.paper",
            // A desktop dialog in dark mode is a shade lighter than the page (MUI's elevation overlay): match
            // it, so the row doesn't show as a darker box. The phone sheet has no overlay.
            backgroundImage: { sm: "var(--Paper-overlay)" },
            zIndex: 1,
          }}
        >
          <Box />
          {players.map((p) => (
            <Stack
              key={p.id}
              spacing={{ xs: 0.25, sm: 0.5 }}
              sx={{ alignItems: "center", textAlign: "center", minWidth: 0, position: "relative" }}
              data-testid="compare-player"
            >
              {/* On a phone the X sits in the column's corner; wider, it's a small badge on the corner of the
                  56px picture (centered in the column), so it reads as belonging to that player. */}
              <IconButton
                aria-label={`Remove ${p.name}`}
                size="small"
                onClick={() => onRemove(p.id)}
                sx={{
                  position: "absolute",
                  top: { xs: -4, sm: -8 },
                  right: { xs: -6, sm: "calc(50% - 40px)" },
                  p: 0.25,
                  zIndex: 1,
                  bgcolor: { sm: "background.paper" },
                  border: { xs: 0, sm: 1 },
                  borderColor: "divider",
                  boxShadow: { xs: 0, sm: 1 },
                  "&:hover": { bgcolor: { sm: "action.hover" } },
                }}
              >
                <CloseIcon sx={{ fontSize: 14 }} />
              </IconButton>
              <Avatar
                variant="rounded"
                src={p.photo}
                alt=""
                slotProps={{
                  img: { style: { objectFit: p.pos === "DEF" ? "contain" : "cover", objectPosition: "top" } },
                }}
                sx={{
                  width: { xs: 40, sm: 56 },
                  height: { xs: 40, sm: 56 },
                  bgcolor: "action.hover",
                  color: "text.secondary",
                  fontSize: 13,
                }}
              >
                {p.pos}
              </Avatar>
              <Typography
                noWrap
                sx={{ fontWeight: 700, fontSize: { xs: "0.78rem", sm: "0.9rem" }, maxWidth: "100%" }}
                title={p.name}
              >
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                  {p.name}
                </Box>
                <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
                  {shortName({ name: p.name, position: p.pos })}
                </Box>
              </Typography>
              <Typography
                noWrap
                color="text.secondary"
                sx={{ fontSize: { xs: "0.66rem", sm: "0.75rem" }, maxWidth: "100%" }}
              >
                {p.pos} · {p.team}
                {p.note ? ` · ${p.note}` : ""}
              </Typography>
            </Stack>
          ))}
        </Box>
        {players.length < 2 && (
          <Typography color="text.secondary" sx={{ py: 2, fontSize: "0.9rem", textAlign: "center" }}>
            Add {players.length === 0 ? "two players" : "another player"} to compare.
          </Typography>
        )}
        {players.length > 0 &&
          sections.map((s) => (
            <Box key={s.label} sx={{ mt: 1 }}>
              <Typography
                sx={{
                  px: 0.5,
                  py: 0.25,
                  fontWeight: 700,
                  fontSize: "0.7rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  bgcolor: "action.hover",
                  borderRadius: 1,
                }}
              >
                {s.label}
              </Typography>
              {s.rows.map((r) => (
                <Box
                  key={r.id}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: cols,
                    columnGap: { xs: 0.5, sm: 1 },
                    alignItems: "center",
                    py: 0.5,
                    borderBottom: 1,
                    borderColor: "divider",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  <Typography
                    color="text.secondary"
                    title={r.title}
                    sx={{ fontSize: { xs: "0.72rem", sm: "0.8rem" }, px: 0.5 }}
                    noWrap
                  >
                    {/* Phones get the grid's short labels ("Yds" under Rushing); wider screens the full name. */}
                    <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
                      {r.label}
                    </Box>
                    <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                      {r.title}
                    </Box>
                  </Typography>
                  {r.cells.map((c, i) => {
                    const top = r.best.includes(i);
                    return (
                      <Typography
                        key={i}
                        sx={{
                          textAlign: "center",
                          fontSize: { xs: "0.82rem", sm: "0.9rem" },
                          fontWeight: top ? 800 : 500,
                          color: top ? "success.main" : undefined,
                          bgcolor: top
                            ? (t) => (t.palette.mode === "dark" ? "rgba(102,187,106,0.12)" : "rgba(46,125,50,0.08)")
                            : undefined,
                          borderRadius: 1,
                        }}
                      >
                        {c}
                      </Typography>
                    );
                  })}
                </Box>
              ))}
            </Box>
          ))}
        {footer && <Box sx={{ mt: 1.5 }}>{footer}</Box>}
      </Box>
    </ResponsiveDialog>
  );
}
