"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import CheckIcon from "@mui/icons-material/Check";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { alpha, type Theme } from "@mui/material/styles";
import { history } from "@/content/history";
import { standingsFrom } from "@/content/standings";
import { recordText, swapRecord, swapSeason, winsOf, type Result, type SwapRecord } from "@/lib/history/scheduleSwap";
import { slug } from "@/lib/history/stats";
import { parseHash, permalinkHash } from "@/lib/permalink";
import { REGULAR_SEASON_WEEKS, SEASON } from "@/lib/season/config";
import ManagerAvatar from "../ManagerAvatar";
import { useBeta } from "./BetaContext";
import { ReactButton } from "./Chat";
import { bodyText, DenseTable, Note, Section, SectionBody } from "./ui";

// League → Schedule Swap: every manager's record with every other manager's schedule, from this season's
// regular-season scores (src/lib/history/scheduleSwap.ts). It reads the real league's games, so it is the
// same on the league site and the beta. Not in Second Season, which has no season schedule.

const TAB = "swap";
const season = swapSeason(history.games, SEASON, REGULAR_SEASON_WEEKS);
// Managers in standings order.
const order = standingsFrom(history.games, SEASON)
  .rows.map((r) => r.manager)
  .filter((m) => season.managers.includes(m));
const grid: Record<string, Record<string, SwapRecord>> = Object.fromEntries(
  order.map((a) => [a, Object.fromEntries(order.map((b) => [b, swapRecord(season, a, b)]))]),
);
const lastWeek = season.weeks.at(-1)?.week ?? 0;

/** The schedule that would have given `manager` the most wins, other than their own. */
const dreamOf = (manager: string) =>
  order
    .filter((b) => b !== manager)
    .reduce((best, b) => (winsOf(grid[manager][b]) > winsOf(grid[manager][best]) ? b : best), order.find((b) => b !== manager)!);

const anchorOf = (a: string, b: string) => `${slug(a)}-with-${slug(b)}`;
function pairOf(anchor: string | null): [string, string] | null {
  const m = anchor && /^([a-z]+)-with-([a-z]+)$/.exec(anchor);
  if (!m) return null;
  const a = order.find((x) => slug(x) === m[1]);
  const b = order.find((x) => slug(x) === m[2]);
  return a && b ? [a, b] : null;
}

/** Green for more wins than the real record, red for fewer, deeper the bigger the change. */
const changeBg = (diff: number) =>
  diff === 0
    ? undefined
    : (theme: Theme) =>
        alpha(diff > 0 ? theme.palette.success.main : theme.palette.error.main, Math.min(0.12 + Math.abs(diff) * 0.07, 0.6));

const RESULT_COLOR: Record<Result, string> = { W: "success.main", L: "error.main", T: "text.secondary" };

const possessive = (name: string) => `${name}'s`;

export default function ScheduleSwap() {
  const { me } = useBeta();
  const [pair, setPair] = useState<[string, string] | null>(null);
  const start = me && order.includes(me) ? me : order[0];
  const [manager, schedule] = pair ?? [start, dreamOf(start)];

  // A shared link ("#swap/raymond-with-nicholas") opens that pair.
  useEffect(() => {
    const sync = () => {
      const { tab, anchor } = parseHash(window.location.hash);
      const p = tab === TAB ? pairOf(anchor) : null;
      if (p) setPair(p);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  function pick(a: string, b: string, scroll = false) {
    setPair([a, b]);
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", `${pathname}${search}${permalinkHash(TAB, anchorOf(a, b))}`);
    if (scroll) document.getElementById("swap-pick")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (!order.length) return <Typography color="textSecondary">No games yet this season.</Typography>;

  return (
    <Stack spacing={{ xs: 2, sm: 3 }}>
      <Pick manager={manager} schedule={schedule} onPick={pick} />
      <Grid me={me} manager={manager} schedule={schedule} onPick={(a, b) => pick(a, b, true)} />
    </Stack>
  );
}

function Pick({
  manager,
  schedule,
  onPick,
}: {
  manager: string;
  schedule: string;
  onPick: (a: string, b: string) => void;
}) {
  const rec = grid[manager][schedule];
  const real = grid[manager][manager];
  const diff = winsOf(rec) - winsOf(real);
  const others = useMemo(
    () => order.filter((b) => b !== manager).sort((x, y) => winsOf(grid[manager][y]) - winsOf(grid[manager][x])),
    [manager],
  );
  const best = others[0];
  const worst = others.at(-1)!;
  const own = schedule === manager;

  const select = (value: string, label: string, set: (v: string) => void, mine?: boolean) => (
    <TextField
      select
      size="small"
      label={label}
      value={value}
      onChange={(e) => set(e.target.value)}
      sx={{ minWidth: 0, flex: 1 }}
    >
      {order.map((m) => (
        <MenuItem key={m} value={m}>
          {mine && m === manager ? `${m} (own)` : m}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <Section
      id={anchorOf(manager, schedule)}
      title="Swap schedules"
      meta={`Weeks 1–${lastWeek}`}
      action={
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <ReactButton target={{ kind: "swap", manager, schedule, record: recordText(rec) }} compact />
          <CopyButton text={summary(manager, schedule)} anchor={anchorOf(manager, schedule)} />
        </Stack>
      }
      sx={{ scrollMarginTop: 140 }}
    >
      <Box id="swap-pick" sx={{ scrollMarginTop: 140 }} />
      <SectionBody sx={{ alignItems: "stretch" }}>
        <Stack direction="row" spacing={1.5}>
          {select(manager, "Manager", (v) => onPick(v, v === schedule ? dreamOf(v) : schedule))}
          {select(schedule, "With the schedule of", (v) => onPick(manager, v), true)}
        </Stack>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <ManagerAvatar name={manager} size={48} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: bodyText, color: "text.secondary" }}>
              {own ? `${possessive(manager)} real record` : `${manager} with ${possessive(schedule)} schedule`}
            </Typography>
            <Stack direction="row" spacing={1.25} sx={{ alignItems: "baseline", flexWrap: "wrap" }}>
              <Typography
                component="p"
                data-testid="swap-record"
                sx={{ fontWeight: 800, fontSize: { xs: "2rem", sm: "2.5rem" }, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}
              >
                {recordText(rec)}
              </Typography>
              {!own && (
                <Typography
                  sx={{
                    fontSize: bodyText,
                    fontWeight: 700,
                    color: diff > 0 ? "success.main" : diff < 0 ? "error.main" : "text.secondary",
                  }}
                >
                  {diff === 0
                    ? `Same as the real ${recordText(real)}`
                    : `${diff > 0 ? "+" : "−"}${Math.abs(diff)} win${Math.abs(diff) === 1 ? "" : "s"} (real: ${recordText(real)})`}
                </Typography>
              )}
            </Stack>
          </Box>
        </Stack>
        <Typography sx={{ fontSize: bodyText }}>
          Best for {manager}:{" "}
          <Link onClick={() => onPick(manager, best)}>{possessive(best)} schedule</Link>, {recordText(grid[manager][best])}.
          Worst: <Link onClick={() => onPick(manager, worst)}>{possessive(worst)}</Link>, {recordText(grid[manager][worst])}.
        </Typography>
      </SectionBody>
      <DenseTable sx={{ borderTop: 1, borderColor: "divider" }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 40 }}>Wk</TableCell>
            <TableCell>Opponent</TableCell>
            <TableCell align="right">Score</TableCell>
            <TableCell align="center">Result</TableCell>
            {!own && <TableCell align="center">Real</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {rec.weeks.map((w) => {
            const flipped = !own && w.result !== w.actual;
            return (
              <TableRow
                key={w.week}
                sx={flipped ? { bgcolor: changeBg(w.result === "W" ? 1 : w.result === "L" ? -1 : 0) } : undefined}
              >
                <TableCell sx={{ color: "text.secondary", fontWeight: 700 }}>{w.week}</TableCell>
                <TableCell sx={{ fontWeight: 500 }}>{w.opponent}</TableCell>
                <TableCell align="right">
                  {w.pf.toFixed(2)}–{w.pa.toFixed(2)}
                </TableCell>
                <TableCell align="center" sx={{ fontWeight: 800, color: RESULT_COLOR[w.result] }}>
                  {w.result}
                </TableCell>
                {!own && (
                  <TableCell align="center" sx={{ color: "text.secondary" }}>
                    {w.actual}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </DenseTable>
      <Note>
        {own
          ? `${possessive(manager)} real games.`
          : `${manager} keeps their own score each week and plays whoever ${schedule} played. In a week the two of them played each other, ${manager} plays ${schedule}. Shaded weeks went the other way in real life.`}
      </Note>
    </Section>
  );
}

/** The pair in a line to paste in a text: "Raymond with Nicholas's schedule: 8-6 (real record 5-9, 3 more wins)". */
function summary(manager: string, schedule: string): string {
  const rec = grid[manager][schedule];
  const real = grid[manager][manager];
  if (manager === schedule) return `${possessive(manager)} real record: ${recordText(real)}`;
  const diff = winsOf(rec) - winsOf(real);
  const n = Math.abs(diff);
  const change = diff === 0 ? "the same" : `${n} ${diff > 0 ? "more" : "fewer"} win${n === 1 ? "" : "s"}`;
  return `${manager} with ${possessive(schedule)} schedule: ${recordText(rec)} (real record ${recordText(real)}, ${change})`;
}

/** Copies the pair's line and a link that opens it, to paste in a text or the group chat. */
function CopyButton({ text, anchor }: { text: string; anchor: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    const { origin, pathname, search } = window.location;
    const hash = permalinkHash(TAB, anchor);
    window.history.replaceState(null, "", `${pathname}${search}${hash}`);
    try {
      await navigator.clipboard.writeText(`${text}\n${origin}${pathname}${search}${hash}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // No clipboard (an old browser or a blocked permission): the address bar has the link.
    }
  }
  return (
    <Tooltip title={copied ? "Copied" : "Copy the record and a link"}>
      <IconButton size="small" aria-label="Copy the record and a link" onClick={copy} sx={{ my: -0.5 }}>
        {copied ? <CheckIcon fontSize="small" color="success" /> : <ContentCopyIcon fontSize="small" />}
      </IconButton>
    </Tooltip>
  );
}

function Link({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        font: "inherit",
        color: "primary.main",
        fontWeight: 700,
        verticalAlign: "baseline",
        "&:hover": { textDecoration: "underline" },
      }}
    >
      {children}
    </ButtonBase>
  );
}

function Grid({
  me,
  manager,
  schedule,
  onPick,
}: {
  me: string | null;
  manager: string;
  schedule: string;
  onPick: (a: string, b: string) => void;
}) {
  const short = (m: string) => m.slice(0, 3);
  return (
    <Section id="every-schedule" title="Every team, every schedule" meta="Tap a record">
      <DenseTable
        sx={{
          "& td, & th": { px: { xs: 0.5, sm: 0.75 }, textAlign: "center" },
          // The managers' names stay put while the records scroll sideways on a phone.
          "& td:first-of-type, & th:first-of-type": {
            position: "sticky",
            left: 0,
            zIndex: 1,
            bgcolor: "background.paper",
            textAlign: "left",
            borderRight: 1,
            borderRightColor: "divider",
          },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell sx={{ color: "text.secondary", fontWeight: 400 }}>
              <Box component="span" sx={{ fontSize: "0.7rem", lineHeight: 1.2, display: "block" }}>
                Team ↓<br />
                Schedule →
              </Box>
            </TableCell>
            {order.map((b) => (
              <TableCell key={b} title={`${possessive(b)} schedule`} sx={b === schedule ? { color: "primary.main" } : undefined}>
                {short(b)}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {order.map((a) => {
            const real = winsOf(grid[a][a]);
            return (
              <TableRow key={a} selected={a === me}>
                <TableCell sx={{ fontWeight: a === me || a === manager ? 700 : 500, color: a === manager ? "primary.main" : undefined }}>
                  {a}
                </TableCell>
                {order.map((b) => {
                  const rec = grid[a][b];
                  const on = a === manager && b === schedule;
                  return (
                    <TableCell
                      key={b}
                      sx={{
                        p: "0 !important",
                        bgcolor: a === b ? "action.selected" : changeBg(winsOf(rec) - real),
                        outline: on ? 2 : 0,
                        outlineColor: "primary.main",
                        outlineOffset: -2,
                      }}
                    >
                      <ButtonBase
                        onClick={() => onPick(a, b)}
                        aria-label={a === b ? `${possessive(a)} real record, ${recordText(rec)}` : `${a} with ${possessive(b)} schedule, ${recordText(rec)}`}
                        sx={{
                          width: "100%",
                          minWidth: { xs: 34, sm: 44 },
                          px: { xs: 0.5, sm: 0.75 },
                          py: { xs: 0.75, sm: 1 },
                          font: "inherit",
                          fontWeight: a === b ? 800 : 400,
                        }}
                      >
                        {recordText(rec)}
                      </ButtonBase>
                    </TableCell>
                  );
                })}
              </TableRow>
            );
          })}
        </TableBody>
      </DenseTable>
      <Note>
        Each row is one team&apos;s scores; each column is whose schedule they play. The shaded diagonal is everyone&apos;s
        real record. Green is better than real, red is worse. Records are Weeks 1–{lastWeek}, the regular season.
      </Note>
    </Section>
  );
}
