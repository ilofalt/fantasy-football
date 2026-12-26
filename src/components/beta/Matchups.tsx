"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import DialogContent from "@mui/material/DialogContent";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { history } from "@/content/history";
import ManagerAvatar from "@/components/ManagerAvatar";
import { yahooLogos } from "@/content/teamImages";
import { gameLabel as bracketLabel } from "@/lib/beta/brackets";
import type { PostseasonBracket, Slot } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";
import { liveEntryOf, seedingOf, standings, weekScore } from "@/lib/beta/engine";
import { gameFor, resultOf, seasonSchedule, type ScheduleGame, type ScheduleWeek } from "@/lib/beta/schedule";
import {
  FIRST_ROUND,
  lastWeekOf,
  liveNow,
  losersThrough,
  rulesOf,
  seedOf,
  slotShort,
  weekName,
  weekShort,
} from "@/lib/beta/rules";
import type { BetaPlayer, Pos, RosterEntry } from "@/lib/beta/types";
import type { NflGame } from "@/lib/beta/client";
import { finalLine, liveLine, playerKey } from "@/lib/live/types";
import type { WeekData } from "@/lib/weekly/types";
import { useBeta } from "./BetaContext";
import StatsPoints, { type GameStats } from "./StatsPopover";
import type { Pace } from "@/lib/live/play";
import { InGameGlow, LiveDot, paceColor, PLAY_ROW, PlayDelta, PlayOverlay, useInGame } from "./LivePlay";
import LiveFreshness from "./LiveFreshness";
import { DenseTable, Section } from "./ui";
import { useTeamProjection, useTeamScore } from "./LeaguePanel";
import { useBetaBrackets } from "./useBrackets";
import { CardReactTarget, PlayerAvatar, PlayerName } from "./PlayerCard";
import { InjuryTag } from "./PlayerNews";
import { ReactButton } from "./Chat";
import WinBar from "@/components/WinBar";
import { useRecap } from "@/components/WeeklyRecap";
import { parseHash } from "@/lib/permalink";
import { NeedBox, shortName } from "@/components/MatchupDetail";
import { seriesText } from "@/lib/history/stats";
import { aPct, needText, pointsNeeded, type NeedPlayer } from "@/lib/matchups/need";

// The season schedule and the matchup page: every week's games, Week 1 through 17, and a head-to-head view of
// any game with both lineups side by side, slot by slot, scored live during the current week.

const fmt = (n: number) => n.toFixed(2);
/** A score's column: room for "123.45" even when it's only a dash, so the projections beside it line up. */
const SCORE_COL = { minWidth: "3.4em", textAlign: "right", flexShrink: 0 } as const;
/**
 * A matchup row's height, the same whatever state his game is in. On a phone it's what the screen has left under
 * the scoreboard shared out among the starters (--starters), between 40px and 60px, so every starter is on the first
 * screen and a big phone gets roomier rows; MATCHUP_TOP is about how far down the screen the starters begin. On a
 * computer it's three short lines (name, game, stat line). Phones leave the stat line to the popup on his points.
 */
const MATCHUP_TOP = "292px";
const ROW_HEIGHT = {
  xs: `clamp(40px, calc((100dvh - ${MATCHUP_TOP} - env(safe-area-inset-bottom, 0px)) / var(--starters, 9)), 60px)`,
  sm: "56px",
} as const;
/** A phone's row tall enough for his game on two lines (the row is a size container). */
const ROOMY = "@container (min-height: 50px)";
/** One line of a matchup row that ends in "…" rather than wrapping. */
const ONE_LINE = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } as const;
/**
 * The compact matchup window (fixed-height rows, every starter on the first screen) is on the beta; the league site
 * keeps its roomier window until it's been checked there.
 */
const COMPACT_MATCHUP_ON_LEAGUE_SITE = false;

/** A game's status. Before kickoff it's the start time in the viewer's own time zone (ESPN's text is Eastern). */
export function gameStatus(g: NonNullable<Parameters<typeof finalLine>[0]> & { start?: string }): string {
  // Over: "Final W 28-7 vs MIA", like Yahoo.
  const final = finalLine(g);
  if (final) return final;
  const t = g.start ? Date.parse(g.start) : NaN;
  // No state means only the schedule is known: show the kickoff.
  if ((g.state && g.state !== "pre") || Number.isNaN(t)) return g.detail ?? "";
  return new Date(t).toLocaleString([], {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

/**
 * "@ KC · Sun 1:00 PM EST", "vs KC · Q3 4:12", "Bye", or "" while the schedule is loading.
 * `short` is for phones: "@ KC Sun 1p". Second Season: "Game TBD" until the NFL sets the round's games.
 */
export function gameLabel(g: NflGame | "bye" | "out" | "tbd" | null, short = false): string {
  if (!g) return "";
  if (g === "bye") return "Bye";
  if (g === "out") return "Eliminated";
  if (g === "tbd") return short ? "TBD" : "Game TBD";
  // Second Season, the game that knocked his team out: "Eliminated · L 17-24 vs KC".
  if (g.out) return `Eliminated · ${finalLine(g)?.replace(/^Final(\/\w+)? /, "") ?? ""}`.replace(/ · $/, "");
  const final = finalLine(g);
  if (final) return final;
  // On now: "14-7 vs KC · Q3 4:12".
  const live = liveLine(g);
  if (live) return live;
  const where = `${g.home ? "vs" : "@"} ${g.opp}`;
  if (!short) return `${where} · ${gameStatus(g)}`;
  const t = g.start ? new Date(g.start) : null;
  if ((g.state && g.state !== "pre") || !t || Number.isNaN(t.getTime())) return `${where} ${g.detail ?? ""}`.trim();
  const day = t.toLocaleDateString([], { weekday: "short" });
  const h = t.getHours();
  const m = t.getMinutes();
  return `${where} ${day} ${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "a" : "p"}`;
}

/**
 * A player's team and game on one short line, for a phone: "JAX @ DAL Mon 1:20a", then "LAC 18-15 MIA · Q3 4:12"
 * (his team first, like a scoreboard), then "GB W 15-12 @ CHI".
 */
export function teamLabel(team: string, g: NflGame | "bye" | "out" | "tbd" | null): string {
  if (!g || typeof g !== "object" || g.out) return [team, gameLabel(g, true)].filter(Boolean).join(" · ");
  if (liveLine(g)) return `${team} ${g.score}-${g.oppScore} ${g.opp}${g.detail ? ` · ${g.detail}` : ""}`;
  return `${team} ${gameLabel(g, true).replace(/^Final(\/\w+)? /, "")}`;
}

/** A matchup row on a phone, about 13 letters a line: "JAX @ DAL" over "Mon 1:20a", "Q3 4:12", "GB W 15-12". */
export function briefLabel(team: string, g: NflGame | "bye" | "out" | "tbd" | null): string[] {
  if (!g) return [team];
  if (typeof g !== "object" || g.out) return [team, g === "bye" ? "Bye" : g === "tbd" ? "TBD" : "Eliminated"];
  const final = finalLine(g);
  // "Final W 15-12 @ CHI": the W and the score say it's over.
  if (final)
    return [
      `${team} ${final
        .replace(/^Final(\/\w+)? /, "")
        .split(" ")
        .slice(0, 2)
        .join(" ")}`,
    ];
  if (g.state === "in" && g.detail) return [g.detail];
  const where = `${g.home ? "vs" : "@"} ${g.opp}`;
  return [`${team} ${where}`, gameLabel(g, true).slice(where.length).trim()].filter(Boolean);
}

/**
 * briefLabel with a second line to fill, for a roomier phone row: "JAX @ DAL" over "Sun 1p", "LAC 18-15 MIA" over
 * "Q3 4:12", "LAC W 24-14" over "@ MIA".
 */
function roomyLabel(team: string, g: NflGame | "bye" | "out" | "tbd" | null): string[] {
  const brief = briefLabel(team, g);
  if (!g || typeof g !== "object" || g.out) return brief;
  const where = `${g.home ? "vs" : "@"} ${g.opp}`;
  if (finalLine(g)) return [brief[0], where];
  if (liveLine(g)) return [`${team} ${g.score}-${g.oppScore} ${g.opp}`, g.detail ?? ""].filter(Boolean);
  return brief;
}

/** Second Season: his NFL team is out of the playoffs, so its label is shown in red. */
export const isEliminated = (g: NflGame | "bye" | "out" | "tbd" | null): boolean =>
  g === "out" || (!!g && typeof g === "object" && !!g.out);

/** Normal curve, for a rough win probability. */
function cdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

/** The first team's chance to win from both projections. Each starter's game still to play adds about 6.5 points of spread (half a game, half that variance). */
export function winChance(a: { total: number; gamesLeft: number }, b: { total: number; gamesLeft: number }): number {
  const sd = Math.max(0.75, 6.5 * Math.sqrt(a.gamesLeft + b.gamesLeft));
  return cdf((a.total - b.total) / sd);
}

/** Never 0% or 100%: while there's something left to play, nothing's certain. */
const evenly = (chance: number) => Math.round(chance * 100) === 50;
const pctOf = (chance: number) => Math.min(99, Math.max(1, Math.round(chance * 100)));

/** Whether a game is decided: nobody on either team has anything left to play. */
const isOver = (a: { gamesLeft: number } | null, b: { gamesLeft: number } | null) =>
  !!a && !!b && a.gamesLeft === 0 && b.gamesLeft === 0;

/** The whole season's schedule, from the beta, Yahoo's history and the brackets. */
export function useSchedule(): ScheduleWeek[] {
  const { state, league } = useBeta();
  const yahoo = league !== null;
  const brackets = useBetaBrackets();
  const { playoffs, toiletbowl } = brackets ?? {};
  return useMemo(() => {
    if (!state || !playoffs || !toiletbowl) return [];
    const weeks = seasonSchedule(state, history.games, { playoffs, toiletbowl });
    return yahoo ? nameGames(weeks, playoffs, toiletbowl, seedingOf(state)) : weeks;
  }, [state, playoffs, toiletbowl, yahoo]);
}

/** Yahoo's history only says "playoff" or "consolation"; the brackets say which game each one was. */
function nameGames(
  weeks: ScheduleWeek[],
  playoffs: PostseasonBracket,
  toiletbowl: PostseasonBracket,
  seeded: SeededTeam[],
): ScheduleWeek[] {
  const seedOf = (m: string | null) => seeded.find((t) => t.manager === m)?.seed;
  const find = (week: number, a: number | undefined, b: number | undefined) => {
    for (const [bracket, br] of [
      ["playoffs", playoffs],
      ["toiletbowl", toiletbowl],
    ] as const) {
      const round: { slots: [Slot, Slot]; place?: number }[] = br.rounds.find((r) => r.week === week)?.games ?? [];
      const hit = [...round, ...(br.placement ?? []).filter((p) => p.week === week)].find((g) =>
        [a, b].every((s) => g.slots.some((x) => "seed" in x && x.seed === s)),
      );
      if (hit) return { bracket, place: hit.place };
    }
    return null;
  };
  return weeks.map((w) =>
    w.kind === "regular"
      ? w
      : {
          ...w,
          games: w.games.map((g) =>
            g.source === "yahoo"
              ? { ...g, ...find(w.week, seedOf(g.sides[0].manager), seedOf(g.sides[1].manager)) }
              : g,
          ),
        },
  );
}

function useRecords() {
  const { state } = useBeta();
  return useMemo(() => {
    const out: Record<string, string> = {};
    // Second Season has no standings: a "0-0" beside everyone would say nothing.
    if (state && !state.ss) for (const r of standings(state)) out[r.manager] = `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`;
    return out;
  }, [state]);
}

// --- Opening a matchup from anywhere -------------------------------------------

type Open = (week: number, a: string, b: string) => void;
const OpenMatchup = createContext<Open>(() => {});
export const useOpenMatchup = () => useContext(OpenMatchup);

/** Wraps the page so any tab can open the matchup window. */
export default function MatchupProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<{ week: number; a: string; b: string } | null>(null);
  const openIt = useCallback<Open>((week, a, b) => setOpen({ week, a, b }), []);
  return (
    <OpenMatchup.Provider value={openIt}>
      {children}
      {/* A window on desktop; on a phone a nearly full-height sheet that swipes down to close (or the X). */}
      <ResponsiveDialog
        open={!!open}
        onClose={() => setOpen(null)}
        fullWidth
        maxWidth="md"
        aria-labelledby="matchup-title"
        paperSx={{ height: { xs: "calc(100dvh - 24px)", sm: "auto" } }}
      >
        {open && <MatchupView {...open} onClose={() => setOpen(null)} />}
      </ResponsiveDialog>
    </OpenMatchup.Provider>
  );
}

// --- One side of a matchup -----------------------------------------------------

interface Row {
  slot: string;
  p: BetaPlayer | null;
  points: number | null;
  proj: number | null;
  /** His game: the opponent with the kickoff, the score and clock, or the final. "Bye" without one. */
  status: string;
  /** The same in the little room a phone has, on one line or two: "JAX @ DAL", "Mon 1:20a". */
  brief?: string[];
  /** The same on two lines, for a phone row with room: "LAC 18-15 MIA" over "Q3 4:12", "LAC W 24-14" over "@ MIA". */
  roomy?: string[];
  line: string;
  /** His game and stat line, for the popup on his points (once his game has started). */
  stats?: GameStats | null;
  /** Only the week in progress: his game is on now, and whether he's ahead of his projection. */
  playing?: boolean;
  pace?: "over" | "under" | null;
}

interface Side {
  manager: string;
  total: number | null;
  proj: number | null;
  /** Starters still to play, for a week in progress. */
  left: number | null;
  /** The week in progress: whether the team is ahead of or behind its pre-game projection. */
  pace?: Pace | null;
  final: boolean;
  /** Null when no lineup was saved for the week, only the score. */
  rows: Row[] | null;
}

/** Puts players in lineup order: each starting slot in turn (empty if nobody's in it), then the bench, then IR. */
function arrange(rows: Row[], slots: readonly string[]): { starters: Row[]; bench: Row[]; ir: Row[] } {
  const pool = [...rows];
  const starters = slots.map((slot): Row => {
    const i = pool.findIndex((r) => r.slot === slot);
    return i >= 0 ? pool.splice(i, 1)[0] : { slot, p: null, points: null, proj: null, status: "", line: "" };
  });
  return { starters, bench: pool.filter((r) => r.slot === "BN"), ir: pool.filter((r) => r.slot === "IR") };
}

/** Weeks 6-14 of Yahoo's lineups, loaded only when someone opens one of those weeks. */
function useYahooWeek(week: number, needed: boolean): WeekData | null | undefined {
  const [data, setData] = useState<{ week: number; data: WeekData | null } | null>(null);
  useEffect(() => {
    if (!needed) return;
    let live = true;
    import("@/content/weekly").then((m) => {
      if (live) setData({ week, data: m.weeklyData.find((w) => w.week === week) ?? null });
    });
    return () => {
      live = false;
    };
  }, [week, needed]);
  return data?.week === week ? data.data : undefined;
}

function useSides(
  week: number,
  managers: [string, string],
  game: ScheduleGame | null,
): { sides: [Side, Side]; loading: boolean } {
  const { state, live, pointsOf, statsOf, shownProjOf, gameOf } = useBeta();
  const inGame = useInGame();
  const score = useTeamScore();
  const projection = useTeamProjection();
  const fromYahoo = game?.source === "yahoo";
  const yahoo = useYahooWeek(week, fromYahoo);
  const loading = fromYahoo && yahoo === undefined;

  const side = (m: string): Side => {
    const fromSchedule = game?.sides.find((s) => s.manager === m)?.score ?? null;
    if (!state) return { manager: m, total: null, proj: null, left: null, final: false, rows: null };
    const box = state.boxes?.[String(week)]?.[m];
    const done = weekScore(state, week, m);

    if (fromYahoo) {
      const t = yahoo?.teams.find((x) => x.manager === m);
      const rows = t?.players.map((p): Row => ({
        slot: p.slot,
        p: { id: playerKey(p.name, p.nflTeam), name: p.name, pos: p.position as Pos, team: p.nflTeam },
        points: p.points,
        proj: p.projected,
        status: "",
        line: p.statLine,
        stats: p.line ? { name: p.name, pos: p.position, team: p.nflTeam, game: `Week ${week}`, line: p.line } : null,
      }));
      return {
        manager: m,
        total: fromSchedule,
        proj: t?.projected ?? null,
        left: null,
        final: true,
        rows: rows ?? null,
      };
    }
    if (done !== null) {
      const rows = box?.map((e): Row => ({
        slot: e.slot,
        p: e,
        points: e.points,
        proj: null,
        status: "",
        line: e.line ?? "",
        stats: e.line ? { name: e.name, pos: e.pos, team: e.team, game: `Week ${week}`, line: e.line } : null,
      }));
      return { manager: m, total: done, proj: null, left: null, final: true, rows: rows ?? null };
    }
    if (week !== state.week) return { manager: m, total: null, proj: null, left: null, final: false, rows: null };

    // The week in progress: the team as it stands, with ESPN's live points.
    const thisWeek = liveNow(state, live);
    const rows = state.teams[m].roster.map((r: RosterEntry): Row => {
      const g = thisWeek ? live!.games[r.team] : undefined;
      const started = !!g && g.state !== "pre";
      const { on: playing, pace } = inGame(r);
      return {
        playing,
        pace,
        slot: r.slot,
        p: r,
        points: pointsOf(r),
        proj: shownProjOf(r),
        // The opponent with the kickoff, the score or the final, as on My Team. Second Season's round is known
        // before the live file moves on to it, and a player whose team is out says so, even on the day it lost.
        status: state.ss || g ? gameLabel(gameOf(r.team), true) : thisWeek ? "Bye" : "",
        brief: briefLabel(r.team, state.ss || g ? gameOf(r.team) : thisWeek ? "bye" : null),
        roomy: roomyLabel(r.team, state.ss || g ? gameOf(r.team) : thisWeek ? "bye" : null),
        // The box score at a glance ("4 tgt, 3 rec, 56 yds, 1 TD"); a defense's scoring line.
        line: started
          ? (() => {
              const e = liveEntryOf(live!, r);
              return e?.box ?? e?.line ?? "";
            })()
          : "",
        stats: started ? statsOf(r) : null,
      };
    });
    const pr = projection(week, m);
    return {
      manager: m,
      total: score(week, m).points,
      proj: pr?.total ?? null,
      left: pr?.left ?? null,
      pace: pr?.pace ?? null,
      final: false,
      rows,
    };
  };
  return { sides: [side(managers[0]), side(managers[1])], loading };
}

/**
 * What the team that's behind this week needs from its best player still to play to pass the other
 * one (everyone else playing to projection), and the chance he gets there. Null once the week's over.
 */
function useNeed(week: number, a: string, b: string) {
  const { state, pointsOf, projOf, leftOf } = useBeta();
  const projection = useTeamProjection();
  if (!state || week !== state.week || !state.teams[a] || !state.teams[b]) return null;
  const pa = projection(week, a);
  const pb = projection(week, b);
  if (!pa || !pb || pa.total === pb.total) return null;
  const [behind, ahead, from, target] = pa.total < pb.total ? [a, b, pa.total, pb.total] : [b, a, pb.total, pa.total];
  const players = state.teams[behind].roster
    .filter((r) => r.slot !== "BN" && r.slot !== "IR")
    .map((r): NeedPlayer => ({
      name: r.name,
      points: pointsOf(r) ?? 0,
      projected: projOf(r) ?? 0,
      // The same share of each game still to play that the projections use.
      left: leftOf(r),
      defense: r.pos === "DEF",
    }));
  const need = pointsNeeded({ projection: from, players }, target);
  return need ? { team: behind, opponent: ahead, need } : null;
}

// --- The matchup window -----------------------------------------------------------

function MatchupView({ week, a, b, onClose }: { week: number; a: string; b: string; onClose: () => void }) {
  const { me, league, state } = useBeta();
  const schedule = useSchedule();
  const records = useRecords();
  const projection = useTeamProjection();
  const sw = schedule.find((w) => w.week === week);
  const game = sw ? gameFor(sw, a) : null;
  const { sides, loading } = useSides(week, [a, b], game?.sides[1].manager === b ? game : null);
  const [left, right] = sides;
  const pa = projection(week, a);
  const pb = projection(week, b);
  // Decided: the week is final, or nobody in this game has anything left to play.
  const final = ((left.final && right.final) || isOver(pa, pb)) && left.total !== null && right.total !== null;
  const chance = pa && pb && !final ? winChance(pa, pb) : null;
  const winner = final ? (left.total! > right.total! ? a : right.total! > left.total! ? b : null) : null;
  const behind = useNeed(week, a, b);

  // The beta's compact window, every starter on the first screen; the league site keeps its roomier one for now.
  const compact = !league || COMPACT_MATCHUP_ON_LEAGUE_SITE;
  // What the one behind needs goes under the starters: it's tall on a phone, and the starters have to fit on the first screen.
  const extras = compact && behind ? <NeedBox {...needText(behind.team, behind.opponent, behind.need, me)} /> : null;

  return (
    <>
      <DialogTitle
        id="matchup-title"
        sx={{ pr: 6, pb: { xs: 0.5, sm: 1 }, pt: { xs: 1, sm: 2 }, fontSize: { xs: "1.1rem", sm: "1.25rem" } }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}>
          <span>{weekName(state, week)}</span>
          {game?.bracket && (
            <Chip
              size="small"
              label={bracketLabel(game.bracket, game.place)}
              color={game.bracket === "playoffs" ? "primary" : "default"}
            />
          )}
          {game?.source === "yahoo" && !league && <Chip size="small" variant="outlined" label="Played on Yahoo" />}
          {final && <Chip size="small" variant="outlined" label="Final" />}
        </Stack>
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 1.5, sm: 3 } }}>
        {week === state?.week && !final && (
          <LiveFreshness sx={{ justifyContent: "center", mb: compact ? { xs: 0, sm: 0.5 } : 0.5 }} />
        )}
        {compact ? (
          <>
            {/* Scoreboard, kept short so every starter fits on the first screen with no scrolling: on a phone the
            picture sits beside the name with the score under them; on a computer the score sits beside them. */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "1fr auto 1fr",
                alignItems: "center",
                gap: 1,
                py: 0.5,
              }}
            >
              {[left, right].map((s, i) => (
                <Box
                  key={s.manager}
                  sx={{
                    gridColumn: i ? 3 : 1,
                    gridRow: 1,
                    minWidth: 0,
                    display: "grid",
                    alignItems: "center",
                    columnGap: { xs: 1, sm: 1.5 },
                    gridTemplateColumns: {
                      xs: i ? "minmax(0,1fr) auto" : "auto minmax(0,1fr)",
                      sm: "auto minmax(0,1fr) auto",
                    },
                    gridTemplateAreas: {
                      xs: i ? '"who pic" "score score" "proj proj"' : '"pic who" "score score" "proj proj"',
                      sm: i ? '"score who pic" "proj who pic"' : '"pic who score" "pic who proj"',
                    },
                    textAlign: i ? "right" : "left",
                  }}
                >
                  {/* The manager's picture, as on the league site's matchup page. */}
                  <ManagerAvatar
                    name={s.manager}
                    logo={yahooLogos[s.manager]}
                    size={64}
                    sx={{
                      gridArea: "pic",
                      width: { xs: 32, sm: 64 },
                      height: { xs: 32, sm: 64 },
                      fontSize: { xs: 16, sm: 26 },
                    }}
                  />
                  <Box sx={{ gridArea: "who", minWidth: 0 }}>
                    <Typography
                      sx={{ fontWeight: 700, fontSize: { xs: "0.95rem", sm: "1.15rem" }, lineHeight: 1.2 }}
                      noWrap
                    >
                      {s.manager}
                      {winner === s.manager ? " ✓" : ""}
                    </Typography>
                    <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.2 }}>
                      {records[s.manager] ?? ""}
                    </Typography>
                  </Box>
                  <Typography
                    sx={{
                      gridArea: "score",
                      alignSelf: "end",
                      textAlign: { xs: i ? "right" : "left", sm: i ? "left" : "right" },
                      fontWeight: 800,
                      fontSize: { xs: "1.5rem", sm: "2.2rem" },
                      lineHeight: 1.1,
                      mt: { xs: 0.25, sm: 0 },
                      fontVariantNumeric: "tabular-nums",
                      opacity: winner && winner !== s.manager ? 0.55 : 1,
                      color: paceColor(s.pace ?? null),
                    }}
                    data-pace={s.pace ?? undefined}
                  >
                    {s.total === null ? "–" : fmt(s.total)}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{
                      gridArea: "proj",
                      alignSelf: "start",
                      textAlign: { xs: i ? "right" : "left", sm: i ? "left" : "right" },
                      fontVariantNumeric: "tabular-nums",
                      fontSize: { xs: "0.72rem", sm: "0.8rem" },
                      lineHeight: 1.3,
                      whiteSpace: "nowrap",
                      // The same height with or without a projection, so the starters don't move.
                      minHeight: "1.3em",
                    }}
                  >
                    {s.proj !== null && `${s.final ? "Yahoo proj" : "Proj"} ${fmt(s.proj)}`}
                    {s.proj !== null && s.left !== null && !final && " · "}
                    {s.left !== null && !final && (s.left === 0 ? "all played" : `${s.left} to play`)}
                  </Typography>
                </Box>
              ))}
              <Typography color="textSecondary" sx={{ gridColumn: 2, gridRow: 1, fontWeight: 700 }}>
                vs
              </Typography>
            </Box>
          </>
        ) : (
          <>
            {/* Scoreboard. On a phone the picture sits beside the name and the details share a line, so the
            first starters are on the first screen. */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "1fr auto 1fr",
                alignItems: "center",
                gap: 1,
                py: { xs: 0.5, sm: 1 },
              }}
            >
              {[left, right].map((s, i) => (
                <Box
                  key={s.manager}
                  sx={{ textAlign: i ? "right" : "left", gridColumn: i ? 3 : 1, gridRow: 1, minWidth: 0 }}
                >
                  <Stack
                    direction={{ xs: i ? "row-reverse" : "row", sm: "column" }}
                    sx={{
                      alignItems: { xs: "center", sm: i ? "flex-end" : "flex-start" },
                      gap: { xs: 1, sm: 0 },
                      mb: { xs: 0.5, sm: 0 },
                    }}
                  >
                    {/* The manager's picture, as on the league site's matchup page. */}
                    <ManagerAvatar
                      name={s.manager}
                      logo={yahooLogos[s.manager]}
                      size={88}
                      sx={{
                        width: { xs: 44, sm: 88 },
                        height: { xs: 44, sm: 88 },
                        fontSize: { xs: 20, sm: 32 },
                        mb: { xs: 0, sm: 1 },
                        flexShrink: 0,
                      }}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        sx={{ fontWeight: 700, fontSize: { xs: "0.95rem", sm: "1.15rem" }, lineHeight: 1.2 }}
                        noWrap
                      >
                        {s.manager}
                        {winner === s.manager ? " ✓" : ""}
                      </Typography>
                      <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.3 }}>
                        {records[s.manager] ?? ""}
                      </Typography>
                    </Box>
                  </Stack>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: { xs: "1.6rem", sm: "2.4rem" },
                      lineHeight: 1.1,
                      fontVariantNumeric: "tabular-nums",
                      opacity: winner && winner !== s.manager ? 0.55 : 1,
                      color: paceColor(s.pace ?? null),
                    }}
                    data-pace={s.pace ?? undefined}
                  >
                    {s.total === null ? "–" : fmt(s.total)}
                  </Typography>
                  {(s.proj !== null || (s.left !== null && !final)) && (
                    <Typography
                      variant="body2"
                      color="textSecondary"
                      sx={{ fontVariantNumeric: "tabular-nums", fontSize: { xs: "0.75rem", sm: "0.875rem" } }}
                    >
                      {s.proj !== null && `${s.final ? "Yahoo proj" : "Proj"} ${fmt(s.proj)}`}
                      {s.proj !== null && s.left !== null && !final && " · "}
                      {s.left !== null && !final && (s.left === 0 ? "all played" : `${s.left} to play`)}
                    </Typography>
                  )}
                </Box>
              ))}
              <Typography color="textSecondary" sx={{ gridColumn: 2, gridRow: 1, fontWeight: 700 }}>
                vs
              </Typography>
            </Box>
          </>
        )}
        {compact ? (
          <>
            {/* WinBar is shared with the league site: only its gap below is tightened here. */}
            {chance !== null && (
              <Box sx={{ "& > *": { mb: { xs: 0.75, sm: 1.25 } } }}>
                <WinBar a={a} b={b} chance={chance} me={me} />
              </Box>
            )}
          </>
        ) : (
          <>
            {chance !== null && <WinBar a={a} b={b} chance={chance} me={me} />}
            {behind && (
              <Box sx={{ mt: 1.5 }}>
                <NeedBox {...needText(behind.team, behind.opponent, behind.need, me)} />
              </Box>
            )}
          </>
        )}
        <Typography
          variant="body2"
          color="textSecondary"
          sx={{
            textAlign: "center",
            mt: compact ? 0 : { xs: 0, sm: 1 },
            mb: 1,
            fontSize: { xs: "0.75rem", sm: "0.875rem" },
          }}
          data-testid="series"
        >
          {seriesText(history, a, b, me)}
        </Typography>

        {loading ? (
          <Typography color="textSecondary" sx={{ py: 3 }}>
            Loading lineups…
          </Typography>
        ) : !left.rows || !right.rows ? (
          <>
            <Typography color="textSecondary" sx={{ py: 3 }}>
              {left.total === null && right.total === null
                ? "This game hasn't started yet. Lineups show up here once it's the current week."
                : "Only the final scores were saved for this week, not the lineups."}
            </Typography>
            {extras}
          </>
        ) : (
          <Lineups
            left={left.rows}
            right={right.rows}
            showProj={!left.final}
            week={week}
            managers={[a, b]}
            afterStarters={extras}
            compact={compact}
          />
        )}
      </DialogContent>
    </>
  );
}

function Lineups({
  left,
  right,
  showProj,
  week,
  managers,
  afterStarters,
  compact,
}: {
  left: Row[];
  right: Row[];
  showProj: boolean;
  week: number;
  managers: [string, string];
  /** Shown between the starters and the bench. */
  afterStarters?: ReactNode;
  /** Rows a fixed height, every starter on the first screen (the beta's look). */
  compact: boolean;
}) {
  const { state } = useBeta();
  const { starterSlots } = rulesOf(state);
  const l = arrange(left, starterSlots);
  const r = arrange(right, starterSlots);
  const pad = (x: Row[], n: number, slot: string) => [
    ...x,
    ...Array.from({ length: n - x.length }, (): Row => ({
      slot,
      p: null,
      points: null,
      proj: null,
      status: "",
      line: "",
    })),
  ];
  const sections: { label: string; pairs: [Row, Row][] }[] = [
    { label: "Starters", pairs: l.starters.map((x, i) => [x, r.starters[i]]) },
  ];
  for (const [label, xs, ys, slot] of [
    ["Bench", l.bench, r.bench, "BN"],
    ["Injured reserve", l.ir, r.ir, "IR"],
  ] as const) {
    const n = Math.max(xs.length, ys.length);
    if (n) sections.push({ label, pairs: pad(xs, n, slot).map((x, i) => [x, pad(ys, n, slot)[i]]) });
  }
  return (
    <Stack spacing={2} sx={{ "--starters": l.starters.length }}>
      {sections.map((s, i) => {
        const sum = (rows: Row[]) => rows.reduce((t, x) => t + (x.points ?? 0), 0);
        const any = s.pairs.some(([x, y]) => x.points !== null || y.points !== null);
        // Starters' totals are the big scores up top; the bench and IR get theirs here once anyone has played.
        const total = (side: 0 | 1) =>
          s.label === "Starters" ? (showProj ? "Pts / proj" : "") : any ? fmt(sum(s.pairs.map((p) => p[side]))) : "";
        return (
          <Box key={s.label}>
            {i === 1 && afterStarters && <Box sx={{ mb: 2 }}>{afterStarters}</Box>}
            <Stack
              direction="row"
              sx={{
                justifyContent: "space-between",
                bgcolor: "action.hover",
                px: 1,
                py: 0.5,
                borderRadius: 1,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 700, minWidth: "4.5rem" }}>
                {total(0)}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {s.label}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700, minWidth: "4.5rem", textAlign: "right" }}>
                {total(1)}
              </Typography>
            </Stack>
            {s.pairs.map(([x, y], j) => (
              <Box
                key={`${s.label}-${j}`}
                data-matchup-starter={s.label === "Starters" ? j : undefined}
                sx={{
                  ...PLAY_ROW,
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "minmax(0,1fr) 2.5rem 2.25rem 2.5rem minmax(0,1fr)",
                    sm: "minmax(0,1fr) 3.5rem 3rem 3.5rem minmax(0,1fr)",
                  },
                  alignItems: "center",
                  columnGap: { xs: 0.5, sm: 1 },
                  // The same height before, during and after his game, so the rows never move and all the
                  // starters fit on the first screen. What doesn't fit on a line ends in "…": tap his points
                  // for the whole stat line.
                  ...(compact ? { height: ROW_HEIGHT, boxSizing: "border-box", containerType: "size" } : { py: 1 }),
                  borderBottom: 1,
                  borderColor: "divider",
                }}
              >
                <LiveSide row={x} side="left" />
                <LiveSide row={y} side="right" />
                <PlayerCell row={x} side="left" week={week} manager={managers[0]} compact={compact} />
                <Points row={x} other={y} showProj={showProj} align="right" />
                <Typography
                  variant="caption"
                  color="textSecondary"
                  sx={{
                    textAlign: "center",
                    fontWeight: 700,
                    fontSize: { xs: "0.6875rem", sm: "0.75rem" },
                    whiteSpace: "nowrap",
                  }}
                >
                  {slotShort(state, x.slot)}
                </Typography>
                <Points row={y} other={x} showProj={showProj} align="left" />
                <PlayerCell row={y} side="right" week={week} manager={managers[1]} compact={compact} />
              </Box>
            ))}
          </Box>
        );
      })}
      {sections.length === 1 && afterStarters && <Box>{afterStarters}</Box>}
    </Stack>
  );
}

/** Behind and over one player's half of the row: a tint while he's playing, and his plays as they come in. */
function LiveSide({ row, side }: { row: Row; side: "left" | "right" }) {
  // Half the row, short of the slot in the middle.
  const half = {
    position: "absolute",
    top: 2,
    bottom: 2,
    width: { xs: "calc(50% - 1.15rem)", sm: "calc(50% - 1.6rem)" },
  };
  return (
    <>
      {row.playing && <InGameGlow edge={side} sx={{ ...half, inset: undefined, [side]: 0 }} />}
      <PlayOverlay p={row.p} sx={{ ...half, inset: undefined, [side]: 0 }} />
    </>
  );
}

function Points({ row, other, showProj, align }: { row: Row; other: Row; showProj: boolean; align: "left" | "right" }) {
  const ahead =
    row.points !== null && other.points !== null && row.points > other.points && row.slot !== "BN" && row.slot !== "IR";
  return (
    <Box sx={{ position: "relative", textAlign: align, fontVariantNumeric: "tabular-nums" }}>
      <PlayDelta p={row.p} align={align} under />
      <Typography
        data-pace={row.pace ?? undefined}
        sx={{
          fontWeight: ahead || row.playing ? 800 : 500,
          fontSize: row.playing ? { xs: "0.92rem", sm: "1.1rem" } : { xs: "0.85rem", sm: "0.95rem" },
          color: paceColor(row.pace ?? null),
        }}
      >
        {row.p ? (
          row.points === null ? (
            "–"
          ) : (
            <StatsPoints points={row.points} stats={row.stats}>
              {row.points.toFixed(2)}
            </StatsPoints>
          )
        ) : (
          ""
        )}
      </Typography>
      {showProj && row.p && row.proj !== null && (
        <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.1 }}>
          {row.proj.toFixed(2)}
        </Typography>
      )}
    </Box>
  );
}

/** A stat line on one line, ending in "…" if it's long (the whole line is in the popup on his points). */
const StatLine = ({ line, sx }: { line: string; sx: object }) => (
  <Typography variant="caption" color="textSecondary" sx={{ ...ONE_LINE, lineHeight: 1.3, ...sx }}>
    {/* An empty line keeps its height. */}
    {line || "\u00a0"}
  </Typography>
);

/** The league site's stat line, that shows every stat, breaking only between them ("245 yds" stays together). */
const WrappedStatLine = ({ line, sx }: { line: string; sx: object }) => (
  <Typography variant="caption" color="textSecondary" sx={{ lineHeight: 1.35, ...sx }}>
    {line.replace(/([^,·]) /g, "$1\u00a0")}
  </Typography>
);

function PlayerCell({
  row,
  side,
  week,
  manager,
  compact,
}: {
  row: Row;
  side: "left" | "right";
  week: number;
  manager: string;
  compact: boolean;
}) {
  const { me, league, state } = useBeta();
  if (!row.p) {
    return (
      <Typography variant="body2" color="textDisabled" sx={{ textAlign: side, fontStyle: "italic" }}>
        Empty
      </Typography>
    );
  }
  const p = row.p;
  // Phones: his game on one line, "@ DAL Sun 1p", "Q3 4:12" or "LAC W 24-14" (his position's in the middle column).
  const brief = row.brief ?? [p.team];
  const where = brief.length > 1 ? /^\S+ ((?:@|vs) .*)$/.exec(brief[0]) : null;
  const gameLine = where ? `${where[1]} ${brief[1]}` : brief.join(" · ");
  // React to the other team's lineup: "Daniel laughed at Nicholas starting Justin Tucker" goes to the league chat.
  const target =
    me && manager !== me
      ? ({
          kind: "lineup",
          week,
          manager,
          playerId: p.id,
          name: p.name,
          slot: row.slot,
          ...(league ? { yahoo: true as const } : {}),
        } as const)
      : null;
  if (!compact)
    return (
      // The league site's roomier rows, until it takes the beta's compact ones.
      <CardReactTarget value={target}>
        {/* Clear of the glowing bar down the edge while he plays. */}
        <Box sx={{ minWidth: 0, [side === "left" ? "pl" : "pr"]: { xs: 0.625, sm: 1 } }}>
          <Stack
            direction={side === "left" ? "row" : "row-reverse"}
            spacing={{ xs: 0.5, sm: 1 }}
            sx={{ alignItems: "center", minWidth: 0 }}
          >
            {/* Pictures on every screen, like the league site's matchup page: smaller on a phone. */}
            <PlayerAvatar p={p} size={{ xs: 28, sm: 44 }} />
            <Box sx={{ minWidth: 0, textAlign: side, flex: 1 }}>
              <Typography
                variant="body2"
                sx={{
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  fontSize: { xs: "0.8rem", sm: "0.875rem" },
                }}
              >
                {/* Phones get "J. Tucker" so the name fits beside the picture. */}
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                  <PlayerName p={p} />
                </Box>
                <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
                  <PlayerName p={p} label={shortName({ name: p.name, position: p.pos })} />
                </Box>
                {/* Hurt, for a game he hasn't played yet. */}
                {week === state?.week && row.points === null && (
                  <>
                    {" "}
                    <InjuryTag p={p} short="always" />
                  </>
                )}
              </Typography>
              {/* Phones: his position's in the middle column, so the room goes to his game, on two lines before kickoff. */}
              <Box
                sx={{
                  display: { xs: "block", sm: "none" },
                  color: "text.secondary",
                  fontSize: "0.75rem",
                  lineHeight: 1.4,
                }}
              >
                {(row.brief ?? [p.team]).map((x, i, all) => (
                  <Box
                    key={x}
                    sx={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      ...(row.playing ? { color: "text.primary", fontWeight: 700 } : {}),
                      ...(x === "Eliminated" && i === all.length - 1 ? { color: "error.main", fontWeight: 700 } : {}),
                    }}
                  >
                    {row.playing && <LiveDot />}
                    {x}
                  </Box>
                ))}
              </Box>
              <Typography
                variant="caption"
                color="textSecondary"
                sx={{
                  display: { xs: "none", sm: "block" },
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {p.pos} · {p.team}
                {row.status ? " · " : ""}
                {/* Second Season: his NFL team is out ("Eliminated"). */}
                {row.status.startsWith("Eliminated") ? (
                  <Box component="span" sx={{ color: "error.main", fontWeight: 700 }}>
                    {row.status}
                  </Box>
                ) : row.playing ? (
                  <Box component="span" sx={{ color: "text.primary", fontWeight: 700 }}>
                    <LiveDot />
                    {row.status}
                  </Box>
                ) : (
                  row.status
                )}
              </Typography>
              {row.line && <WrappedStatLine line={row.line} sx={{ display: { xs: "none", sm: "block" } }} />}
            </Box>
            {target && (
              <Box sx={{ display: { xs: "none", md: "block" } }}>
                <ReactButton compact target={target} />
              </Box>
            )}
          </Stack>
          {/* Phones: under his picture too, so "9 tgt, 6 rec, 84 yds, 1 TD" takes two lines, not four. */}
          {row.line && (
            <WrappedStatLine line={row.line} sx={{ display: { xs: "block", sm: "none" }, textAlign: side, mt: 0.25 }} />
          )}
        </Box>
      </CardReactTarget>
    );
  return (
    // On a phone there's no room for the React button in the row: it's in the top corner of the
    // player's card instead, which opens from his name or picture here knowing this lineup.
    <CardReactTarget value={target}>
      {/* Clear of the glowing bar down the edge while he plays. The same lines whatever his game's state (two on a
          phone, three on a computer), so the row is the same height before, during and after it (ROW_HEIGHT). */}
      <Box sx={{ minWidth: 0, [side === "left" ? "pl" : "pr"]: { xs: 0.625, sm: 1 } }}>
        <Stack
          direction={side === "left" ? "row" : "row-reverse"}
          spacing={{ xs: 0.5, sm: 1 }}
          sx={{ alignItems: "center", minWidth: 0 }}
        >
          {/* Pictures on every screen, like the league site's matchup page: smaller on a phone. */}
          <PlayerAvatar p={p} size={{ xs: 28, sm: 40 }} />
          <Box sx={{ minWidth: 0, textAlign: side, flex: 1 }}>
            <Typography
              variant="body2"
              sx={{
                ...ONE_LINE,
                fontWeight: 600,
                fontSize: { xs: "0.8rem", sm: "0.875rem" },
                lineHeight: { xs: 1.2, sm: 1.3 },
              }}
            >
              {/* Phones get "J. Tucker" so the name fits beside the picture. */}
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                <PlayerName p={p} />
              </Box>
              <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
                <PlayerName p={p} label={shortName({ name: p.name, position: p.pos })} />
              </Box>
              {/* Hurt, for a game he hasn't played yet. */}
              {week === state?.week && row.points === null && (
                <>
                  {" "}
                  <InjuryTag p={p} short="always" />
                </>
              )}
            </Typography>
            {/* Phones: his game, on one line in a short row and two in a roomier one (ROOMY). */}
            <Box
              sx={{
                display: { xs: "block", sm: "none" },
                color: "text.secondary",
                fontSize: "0.7rem",
                lineHeight: 1.25,
                // While he plays the clock stands out; Second Season's "Eliminated" is red.
                ...(row.playing ? { color: "text.primary", fontWeight: 700 } : {}),
                ...(brief[brief.length - 1] === "Eliminated" ? { color: "error.main", fontWeight: 700 } : {}),
                [ROOMY]: { fontSize: "0.75rem", lineHeight: 1.3 },
              }}
            >
              <Box sx={{ ...ONE_LINE, [ROOMY]: { display: "none" } }}>
                {row.playing && <LiveDot />}
                {gameLine}
              </Box>
              {(row.roomy ?? brief).map((x, i, all) => {
                // While he plays: the score in plain type so it fits, and the dot and the clock under it in bold.
                const clock = row.playing && i === all.length - 1;
                return (
                  <Box
                    key={i}
                    sx={{
                      ...ONE_LINE,
                      display: "none",
                      [ROOMY]: { display: "block" },
                      ...(row.playing && !clock ? { fontWeight: 400 } : {}),
                    }}
                  >
                    {clock && <LiveDot />}
                    {x}
                  </Box>
                );
              })}
            </Box>
            <Typography
              variant="caption"
              color="textSecondary"
              sx={{ ...ONE_LINE, display: { xs: "none", sm: "block" }, lineHeight: 1.3 }}
            >
              {p.pos} · {p.team}
              {row.status ? " · " : ""}
              {/* Second Season: his NFL team is out ("Eliminated"). */}
              {row.status.startsWith("Eliminated") ? (
                <Box component="span" sx={{ color: "error.main", fontWeight: 700 }}>
                  {row.status}
                </Box>
              ) : row.playing ? (
                <Box component="span" sx={{ color: "text.primary", fontWeight: 700 }}>
                  <LiveDot />
                  {row.status}
                </Box>
              ) : (
                row.status
              )}
            </Typography>
            {/* Computers: his stat line, or an empty line before he's played. */}
            <StatLine line={row.line} sx={{ display: { xs: "none", sm: "block" } }} />
          </Box>
          {target && (
            <Box sx={{ display: { xs: "none", md: "block" } }}>
              <ReactButton compact target={target} />
            </Box>
          )}
        </Stack>
      </Box>
    </CardReactTarget>
  );
}

// --- The Matchups tab: one week's games ------------------------------------------------

/** `landing`: this is the page the site opened on, not one the manager went to. */
export function BetaMatchups({ landing = false }: { landing?: boolean }) {
  const { state, me, league } = useBeta();
  const schedule = useSchedule();
  const [week, setWeek] = useState(state ? Math.min(state.week, lastWeekOf(state)) : 1);
  const sw = schedule.find((w) => w.week === week);
  // Keep the chosen week in the middle of the strip: on a phone the strip only fits about six weeks,
  // and it would otherwise open on the early weeks with this week out of sight.
  const strip = useRef<HTMLDivElement>(null);
  const ready = !!state && !!sw;

  // Phones open straight to your own game this week; swipe the sheet down to see the rest of the league.
  // The league site does that on every screen when you first open it, once the weekly recap is closed
  // and unless the link was to another matchup.
  const { isOpen: recapOpen } = useRecap();
  const openMatchup = useOpenMatchup();
  const opened = useRef(false);
  const thisWeek = state ? schedule.find((w) => w.week === state.week) : undefined;
  const myGame = thisWeek && me ? gameFor(thisWeek, me) : null;
  const opponent = myGame?.sides[1].manager ?? null;
  useEffect(() => {
    if (opened.current || !state || !me || !opponent || (league && recapOpen)) return;
    opened.current = true;
    if (league && parseHash(window.location.hash).anchor) return;
    if ((league && landing) || window.matchMedia("(max-width: 599.95px)").matches)
      openMatchup(state.week, me, opponent);
  }, [state, me, opponent, openMatchup, league, landing, recapOpen]);

  useEffect(() => {
    if (!ready) return;
    const center = () => {
      const scroller = strip.current?.querySelector<HTMLElement>(".MuiTabs-scroller");
      const tab = strip.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!scroller || !tab) return;
      scroller.scrollLeft = tab.offsetLeft - (scroller.clientWidth - tab.offsetWidth) / 2;
    };
    center();
    // Again once fonts and the scroll buttons have settled the widths.
    const t = window.setTimeout(center, 300);
    return () => window.clearTimeout(t);
  }, [week, ready]);
  if (!state || !sw) return null;
  // Your own game first.
  const games = [...sw.games].sort(
    (x, y) => Number(y.sides.some((s) => s.manager === me)) - Number(x.sides.some((s) => s.manager === me)),
  );
  return (
    // On a phone the games come right under the weeks, small enough that all six fit on the first
    // screen; the notes go below them.
    <Stack useFlexGap sx={{ gap: { xs: 0.75, sm: 2 } }}>
      <Tabs
        ref={strip}
        value={week}
        onChange={(_, w: number) => setWeek(w)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label="Week"
        sx={{
          borderBottom: 1,
          borderColor: "divider",
          minHeight: { xs: 34, sm: 40 },
          "& .MuiTab-root": { minWidth: 44, minHeight: { xs: 34, sm: 40 }, px: 1, py: { xs: 0.5, sm: 1.5 } },
        }}
      >
        {schedule.map((w) => (
          <Tab
            key={w.week}
            value={w.week}
            label={weekShort(state, w.week)}
            aria-label={`${weekName(state, w.week)}${w.week === state.week ? " (this week)" : ""}`}
            sx={w.week === state.week ? { fontWeight: 800 } : undefined}
          />
        ))}
      </Tabs>
      <Typography
        variant="body2"
        color="textSecondary"
        sx={{ order: { xs: 1, sm: 0 }, fontSize: { xs: "0.75rem", sm: "0.875rem" } }}
      >
        <strong>
          {weekName(state, week)}
          {week === state.week ? (state.ss ? " (this round)" : " (this week)") : ""}.
        </strong>{" "}
        {state.ss
          ? week === FIRST_ROUND && losersThrough(state)
            ? `Win and you're through. So are the ${losersThrough(state)} losers with the most points; the rest are out, and their teams go to waivers. `
            : "Lose and your whole team goes to waivers. "
          : sw.kind === "postseason"
            ? "Playoffs and Toilet Bowl. "
            : "Regular season. "}
        {sw.games[0]?.source === "yahoo"
          ? league
            ? "Yahoo's final scores. Tap a game to see both lineups."
            : "Played on Yahoo before the beta started."
          : sw.games.some((g) => g.source === "tbd")
            ? "Filled in as the bracket's earlier rounds finish."
            : week === state.week
              ? "Scored live. Tap a game to see both lineups."
              : "Tap a game to see both lineups."}
        {league && week === state.week && ` ${league.lineups}`}
      </Typography>
      {week === state.week && <LiveFreshness sx={{ order: { xs: 1, sm: 0 }, mt: { xs: -0.25, sm: -1.25 } }} />}
      {games.length === 0 && (
        <Typography color="textSecondary">No games set up for {weekName(state, week)} yet.</Typography>
      )}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "1fr 1fr" },
          gap: { xs: 0.75, sm: 1.5 },
        }}
      >
        {games.map((g, i) => (
          <GameCard
            key={`${g.sides[0].label}-${g.sides[1].label}-${i}`}
            game={g}
            current={week === state.week}
            mine={g.sides.some((s) => s.manager === me)}
          />
        ))}
      </Box>
      {state.ss && week === FIRST_ROUND && <BestLosers games={sw.games} week={week} />}
      {sw.byes.length > 0 && (
        <Box>
          <Typography
            variant="body2"
            color="textSecondary"
            sx={{ mb: { xs: 0.5, sm: 1 }, fontSize: { xs: "0.75rem", sm: "0.875rem" } }}
          >
            <strong>On a bye.</strong>{" "}
            {state.ss
              ? "Through to the next round, whatever they score."
              : "Points still count toward the Most Points prize."}
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
              gap: { xs: 0.75, sm: 1.5 },
            }}
          >
            {sw.byes.map((m) => (
              <ByeCard key={m} manager={m} week={week} mine={m === me} />
            ))}
          </Box>
        </Box>
      )}
    </Stack>
  );
}

/** A team with no opponent this week: its lineup is scored all the same. */
function ByeCard({ manager, week, mine }: { manager: string; week: number; mine: boolean }) {
  const { points } = useTeamScore()(week, manager);
  const proj = useTeamProjection()(week, manager);
  return (
    <Card
      variant="outlined"
      data-testid="bye"
      sx={{ px: { xs: 1, sm: 1.5 }, py: { xs: 0.375, sm: 1 }, ...(mine ? { borderColor: "primary.main" } : {}) }}
    >
      <Stack direction="row" sx={{ alignItems: "center", gap: 0.75 }}>
        <ManagerAvatar name={manager} logo={yahooLogos[manager]} size={20} sx={{ flexShrink: 0 }} />
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: { xs: "0.875rem", sm: "1rem" } }}>
          {manager}
        </Typography>
        {proj && proj.gamesLeft > 0 && (
          <Typography
            variant="caption"
            color="textSecondary"
            sx={{ display: { xs: "none", sm: "block" }, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}
          >
            proj {fmt(proj.total)}
          </Typography>
        )}
        <Typography
          sx={{
            ...SCORE_COL,
            fontWeight: 600,
            fontSize: { xs: "0.9rem", sm: "1rem" },
            fontVariantNumeric: "tabular-nums",
            color: paceColor(proj?.pace ?? null),
          }}
          data-pace={proj?.pace ?? undefined}
        >
          {points === null ? "–" : fmt(points)}
        </Typography>
      </Stack>
    </Card>
  );
}

/**
 * Second Season's Wild Card round: everyone losing their game, by points. The best few go through, so a game
 * that's lost is still worth chasing. Live while the round is on, and final once it's closed.
 */
function BestLosers({ games, week }: { games: ScheduleGame[]; week: number }) {
  const { state, me } = useBeta();
  const score = useTeamScore();
  if (!state) return null;
  const through = losersThrough(state);
  const final = state.scores[String(week)] !== undefined;
  const rows = games
    .flatMap((g) => {
      const [a, b] = g.sides.map((s) => s.manager);
      if (!a || !b) return [];
      const [x, y] = [score(week, a).points, score(week, b).points];
      if (x === null && y === null) return [];
      const [pa, pb] = [x ?? 0, y ?? 0];
      // A tie goes to the better seed, as when the round is closed.
      const aLoses = pa !== pb ? pa < pb : seedOf(state, a) > seedOf(state, b);
      return [aLoses ? { manager: a, points: pa, to: b } : { manager: b, points: pb, to: a }];
    })
    .sort((p, q) => q.points - p.points || seedOf(state, p.manager) - seedOf(state, q.manager));
  if (!through || !rows.length) return null;
  const isThrough = (m: string, i: number) => (final ? state.ss?.gone?.[m] !== week : i < through);
  return (
    <Section
      title="Best losers"
      meta={final ? `The top ${through} went through` : `The top ${through} go through · as it stands`}
    >
      <DenseTable>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 32 }}>#</TableCell>
            <TableCell>Manager</TableCell>
            <TableCell>{final ? "Lost to" : "Losing to"}</TableCell>
            <TableCell align="right">Points</TableCell>
            <TableCell align="right" />
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => {
            const ok = isThrough(r.manager, i);
            return (
              <TableRow key={r.manager} selected={r.manager === me} data-testid="best-loser">
                <TableCell sx={{ color: "text.secondary", fontWeight: 700 }}>{i + 1}</TableCell>
                <TableCell sx={{ fontWeight: r.manager === me ? 700 : 500 }}>{r.manager}</TableCell>
                <TableCell sx={{ color: "text.secondary" }}>{r.to}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  {fmt(r.points)}
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: ok ? "success.main" : "error.main" }}>
                  {ok ? "Through" : "Out"}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </DenseTable>
    </Section>
  );
}

/** A short phone screen (an iPhone SE in Safari): the cards close up a little more so six still fit. */
const SHORT = "@media (max-height: 620px)";

function GameCard({ game, current, mine }: { game: ScheduleGame; current: boolean; mine: boolean }) {
  const { me } = useBeta();
  const open = useOpenMatchup();
  const score = useTeamScore();
  const projection = useTeamProjection();
  const records = useRecords();
  const [a, b] = game.sides;
  const ready = !!a.manager && !!b.manager;
  const live = (m: string | null) => (m && current ? score(game.week, m) : null);
  const shown = (s: typeof a) => s.score ?? live(s.manager)?.points ?? null;
  const pa = a.manager && current ? projection(game.week, a.manager) : null;
  const pb = b.manager && current ? projection(game.week, b.manager) : null;
  const over = isOver(pa, pb);
  const chance = pa && pb && !over ? winChance(pa, pb) : null;
  const [sa, sb] = [shown(a), shown(b)];
  const result = resultOf(game) ?? (over && sa !== null && sb !== null && sa !== sb ? (sa > sb ? "W" : "L") : null);
  // Phones: two short lines and a word on how it's going. The rest (records, the series) is in the matchup itself.
  const favorite =
    chance === null
      ? null
      : evenly(chance)
        ? "50-50"
        : `${pctOf(chance >= 0.5 ? chance : 1 - chance)}% ${chance >= 0.5 ? a.manager : b.manager}`;
  const phone = (
    <Stack
      direction="row"
      sx={{ display: { xs: "flex", sm: "none" }, alignItems: "center", gap: 1, px: 1, py: 0.5, [SHORT]: { py: 0.125 } }}
      data-testid="phone-game"
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {[a, b].map((s, i) => {
          const pts = shown(s);
          const won = result && (i === 0 ? result === "W" : result === "L");
          const p = i === 0 ? pa : pb;
          return (
            <Stack
              key={i}
              direction="row"
              sx={{ alignItems: "center", gap: 0.75, height: 25, [SHORT]: { height: 21 } }}
            >
              {s.manager && (
                <ManagerAvatar name={s.manager} logo={yahooLogos[s.manager]} size={20} sx={{ flexShrink: 0 }} />
              )}
              <Typography
                noWrap
                sx={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: "0.875rem",
                  fontWeight: s.manager ? 600 : 400,
                  fontStyle: s.manager ? "normal" : "italic",
                  color: s.manager ? "text.primary" : "text.secondary",
                }}
              >
                {s.label}
                {/* After the name, so the projections stay in one column. A tight fit cuts this off before the name. */}
                {p && !over && (
                  <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 0.75 }}>
                    {p.left} left
                  </Typography>
                )}
              </Typography>
              {p && !over && (
                <Typography
                  variant="caption"
                  color="textSecondary"
                  sx={{ fontVariantNumeric: "tabular-nums", flexShrink: 0 }}
                >
                  proj {fmt(p.total)}
                </Typography>
              )}
              <Typography
                sx={{
                  ...SCORE_COL,
                  fontSize: "0.9rem",
                  fontVariantNumeric: "tabular-nums",
                  fontWeight: won ? 800 : 600,
                  opacity: result && !won ? 0.6 : 1,
                  color: paceColor(p?.pace ?? null),
                }}
                data-pace={p?.pace ?? undefined}
              >
                {pts === null ? "–" : fmt(pts)}
              </Typography>
            </Stack>
          );
        })}
      </Box>
      <Box
        sx={{
          width: 82,
          flexShrink: 0,
          textAlign: "right",
          color: "text.secondary",
          "& > span": { display: "block", lineHeight: 1.35 },
        }}
      >
        {game.bracket && (
          <Typography
            variant="caption"
            noWrap
            sx={{ fontWeight: 600, ...(game.bracket === "playoffs" ? { color: "primary.main" } : {}) }}
          >
            {/* "7th place", not "7th place game": the column is narrow on a phone. */}
            {bracketLabel(game.bracket, game.place).replace(/ game$/, "")}
          </Typography>
        )}
        {(over || favorite || result) && (
          <Typography variant="caption" noWrap>
            {over || result ? "Final" : favorite}
          </Typography>
        )}
      </Box>
    </Stack>
  );
  const body = (
    <Box sx={{ p: 1.5, display: { xs: "none", sm: "block" } }}>
      <Stack direction="row" spacing={1} sx={{ mb: game.bracket || mine ? 1 : 0 }}>
        {game.bracket && (
          <Chip
            size="small"
            label={bracketLabel(game.bracket, game.place)}
            color={game.bracket === "playoffs" ? "primary" : "default"}
          />
        )}
        {mine && <Chip size="small" variant="outlined" label="Your game" />}
      </Stack>
      {[a, b].map((s, i) => {
        const pts = shown(s);
        const won = result && (i === 0 ? result === "W" : result === "L");
        const p = i === 0 ? pa : pb;
        return (
          <Stack key={i} direction="row" sx={{ alignItems: "center", py: 0.5 }}>
            {s.manager && (
              <ManagerAvatar name={s.manager} logo={yahooLogos[s.manager]} size={32} sx={{ mr: 1.25, flexShrink: 0 }} />
            )}
            <Typography
              sx={{
                flex: 1,
                fontWeight: s.manager ? 600 : 400,
                fontStyle: s.manager ? "normal" : "italic",
                color: s.manager ? "text.primary" : "text.secondary",
                minWidth: 0,
              }}
              noWrap
            >
              {s.label}
              {s.manager && records[s.manager] && (
                <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 1 }}>
                  {records[s.manager]}
                </Typography>
              )}
              {p && !over && (
                <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 1 }}>
                  {p.left} to play
                </Typography>
              )}
            </Typography>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "baseline", flexShrink: 0 }}>
              {p && !over && (
                <Typography variant="body2" color="textSecondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                  proj {fmt(p.total)}
                </Typography>
              )}
              <Typography
                sx={{
                  ...SCORE_COL,
                  fontVariantNumeric: "tabular-nums",
                  fontWeight: won ? 800 : 600,
                  opacity: result && !won ? 0.6 : 1,
                  color: paceColor(p?.pace ?? null),
                }}
                data-pace={p?.pace ?? undefined}
              >
                {pts === null ? "–" : fmt(pts)}
              </Typography>
            </Stack>
          </Stack>
        );
      })}
      {chance !== null && (
        <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
          {evenly(chance)
            ? "A coin flip: 50% each"
            : `${chance >= 0.5 ? a.manager : b.manager} has ${aPct(pctOf(chance >= 0.5 ? chance : 1 - chance))} chance to win`}
        </Typography>
      )}
      {over && sa !== null && sb !== null && (
        <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
          Final: {sa === sb ? "tied" : `${sa > sb ? a.manager : b.manager} won by ${fmt(Math.abs(sa - sb))}`}
        </Typography>
      )}
      {/* The all-time series between the two managers. */}
      {ready && (
        <Typography
          variant="caption"
          color="textSecondary"
          sx={{ display: "block", mt: chance !== null || over ? 0 : 0.5 }}
          data-testid="card-series"
        >
          {seriesText(history, a.manager!, b.manager!, me)}
        </Typography>
      )}
    </Box>
  );
  return (
    <Card variant="outlined" sx={mine ? { borderColor: "primary.main" } : undefined}>
      {ready ? (
        <CardActionArea onClick={() => open(game.week, a.manager!, b.manager!)}>
          {phone}
          {body}
        </CardActionArea>
      ) : (
        <>
          {phone}
          {body}
        </>
      )}
    </Card>
  );
}

// --- The Schedule tab ---------------------------------------------------------------

const short = (m: string) => m.slice(0, 3);

export function BetaSchedule() {
  const { state, me } = useBeta();
  const teamScore = useTeamScore();
  const schedule = useSchedule();
  const open = useOpenMatchup();
  const managers = useMemo(
    () => (state ? Object.keys(state.teams).sort((x, y) => (x === me ? -1 : y === me ? 1 : x.localeCompare(y))) : []),
    [state, me],
  );
  const [team, setTeam] = useState(me ?? managers[0] ?? "");
  if (!state) return null;

  /** What a manager's cell says for a week, and the game behind it. */
  const entry = (w: ScheduleWeek, m: string): { text: string; game: ScheduleGame | null } => {
    const g = gameFor(w, m);
    if (g) return { text: g.sides[1].manager ?? "TBD", game: g };
    if (w.byes.includes(m)) return { text: "Bye", game: null };
    if ((state.ss?.gone?.[m] ?? Infinity) < w.week) return { text: "Out", game: null };
    if (w.games.some((x) => x.source === "tbd")) return { text: "TBD", game: null };
    return { text: "–", game: null };
  };
  const tone = (g: ScheduleGame | null) => {
    const r = g && resultOf(g);
    return r === "W" ? "success.main" : r === "L" ? "error.main" : undefined;
  };

  return (
    <Stack spacing={1.5}>
      <Box>
        <Stack direction="row" spacing={2} sx={{ alignItems: "center", mb: 1.5, flexWrap: "wrap", rowGap: 1 }}>
          <TextField
            select
            size="small"
            label="Team"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            sx={{ minWidth: 150 }}
          >
            {managers.map((m) => (
              <MenuItem key={m} value={m}>
                {m}
                {m === me ? " (you)" : ""}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
        <Section title={`${team}'s season`} meta="Tap a game to open it" sx={{ maxWidth: { md: 900 } }}>
          <DenseTable>
            <TableHead>
              <TableRow>
                <TableCell>Week</TableCell>
                <TableCell>Opponent</TableCell>
                <TableCell align="center">Result</TableCell>
                <TableCell align="right">Score</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {schedule.map((w) => {
                const { text, game } = entry(w, team);
                const r = game && resultOf(game);
                const started = (week: number) =>
                  !!game?.sides.some((s) => s.manager && teamScore(week, s.manager).points !== null);
                const ready = !!game?.sides[1].manager;
                const [mine, theirs] = game ? game.sides.map((s) => s.score) : [null, null];
                return (
                  <TableRow
                    key={w.week}
                    hover={ready}
                    onClick={ready ? () => open(w.week, team, game!.sides[1].manager!) : undefined}
                    selected={w.week === state.week}
                    sx={{ cursor: ready ? "pointer" : "default" }}
                  >
                    <TableCell>
                      {state.ss ? (
                        <>
                          {/* A phone hasn't the room for "Conference Championships" beside the score. */}
                          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                            {weekName(state, w.week)}
                          </Box>
                          <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
                            {weekShort(state, w.week)}
                          </Box>
                        </>
                      ) : (
                        w.week
                      )}
                      {w.kind === "postseason" && (
                        <Typography
                          component="span"
                          variant="caption"
                          color="textSecondary"
                          sx={{ ml: 0.75, display: { xs: "none", sm: "inline" } }}
                        >
                          {game?.bracket ? bracketLabel(game.bracket, game.place) : "Postseason"}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600, fontStyle: game?.sides[1].manager ? "normal" : "italic" }}>
                      {game ? game.sides[1].label : text}
                    </TableCell>
                    <TableCell align="center" sx={{ color: tone(game), fontWeight: 700 }}>
                      {r ?? (w.week === state.week && game ? (started(w.week) ? "Live" : "This week") : "")}
                    </TableCell>
                    <TableCell align="right">
                      {mine !== null && theirs !== null ? `${fmt(mine)} – ${fmt(theirs)}` : ""}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </DenseTable>
        </Section>
      </Box>

      <Section title="League schedule" meta="Green a win, red a loss">
        <Box sx={{ overflowX: "auto" }}>
          <Table
            size="small"
            sx={{
              "& td, & th": {
                px: 0.75,
                py: 0.5,
                fontSize: { xs: "0.78rem", sm: "0.85rem" },
                whiteSpace: "nowrap",
                textAlign: "center",
              },
              "& th": { fontWeight: 700, color: "text.secondary" },
              "& tbody tr:last-child td": { borderBottom: 0 },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell
                  sx={{
                    position: "sticky",
                    left: 0,
                    bgcolor: "background.paper",
                    zIndex: 1,
                    textAlign: "left !important",
                  }}
                >
                  Team
                </TableCell>
                {schedule.map((w) => (
                  <TableCell key={w.week} sx={{ fontWeight: w.week === state.week ? 800 : 500 }}>
                    {weekShort(state, w.week)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {managers.map((m) => (
                <TableRow key={m}>
                  <TableCell
                    sx={{
                      position: "sticky",
                      left: 0,
                      bgcolor: "background.paper",
                      zIndex: 1,
                      fontWeight: 700,
                      textAlign: "left !important",
                    }}
                  >
                    {m}
                  </TableCell>
                  {schedule.map((w) => {
                    const { text, game } = entry(w, m);
                    const opp = game?.sides[1].manager;
                    return (
                      <TableCell
                        key={w.week}
                        title={game ? `${weekName(state, w.week)}: ${m} vs ${game.sides[1].label}` : undefined}
                        onClick={opp ? () => open(w.week, m, opp) : undefined}
                        sx={{
                          cursor: opp ? "pointer" : "default",
                          color: tone(game) ?? (opp ? "text.primary" : "text.secondary"),
                          fontWeight: game && resultOf(game) ? 700 : 400,
                          bgcolor: w.week === state.week ? "action.selected" : undefined,
                          "&:hover": opp ? { bgcolor: "action.hover" } : undefined,
                        }}
                      >
                        {opp ? short(opp) : text}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Section>
    </Stack>
  );
}

/** A strip for My Team: this week's opponent and score, with a button that opens the matchup. */
export function MatchupStrip({ manager }: { manager: string }) {
  const { state } = useBeta();
  const schedule = useSchedule();
  const open = useOpenMatchup();
  const score = useTeamScore();
  const projection = useTeamProjection();
  if (!state) return null;
  const sw = schedule.find((w) => w.week === state.week);
  if (!sw) return null;
  const g = gameFor(sw, manager);
  const opp = g?.sides[1].manager;
  if (!g) {
    return sw.byes.includes(manager) ? (
      <Typography variant="body2" color="textSecondary">
        {state.ss
          ? `${manager} has a bye in the ${weekName(state, state.week)} round and is through to the next one.`
          : `${manager} is on a bye in Week ${state.week}. Points still count toward the Most Points prize.`}
      </Typography>
    ) : null;
  }
  const mine = score(state.week, manager).points;
  const theirs = opp ? score(state.week, opp).points : null;
  const scored = mine !== null || theirs !== null;
  // Projected totals and the win chance, the same numbers the matchup window shows.
  const pa = projection(state.week, manager);
  const pb = opp ? projection(state.week, opp) : null;
  const over = isOver(pa, pb);
  const pct = pa && pb && !over ? pctOf(winChance(pa, pb)) : null;
  const text = { fontSize: { xs: "0.85rem", sm: "1rem" }, fontVariantNumeric: "tabular-nums" };
  return (
    <Stack
      direction="row"
      spacing={1.5}
      sx={{
        alignItems: "center",
        flexWrap: "wrap",
        rowGap: { xs: 0.25, sm: 0.5 },
        px: { xs: 1, sm: 1.5 },
        py: { xs: 0.25, sm: 1 },
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
      }}
    >
      <Typography sx={{ ...text, fontWeight: 700 }}>
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          {weekName(state, state.week)}{" "}
        </Box>
        vs {g.sides[1].label}
      </Typography>
      {/* On a phone the bracket chip makes way for the score once games start, to stay on one line. */}
      {g.bracket && (
        <Chip
          size="small"
          label={bracketLabel(g.bracket, g.place)}
          sx={{ display: { xs: scored ? "none" : "inline-flex", sm: "inline-flex" } }}
        />
      )}
      {scored && (
        <Typography sx={text}>
          <Box component="span" sx={{ color: paceColor(pa?.pace ?? null) }} data-pace={pa?.pace ?? undefined}>
            {mine === null ? "–" : fmt(mine)}
          </Box>
          {" – "}
          <Box component="span" sx={{ color: paceColor(pb?.pace ?? null) }} data-pace={pb?.pace ?? undefined}>
            {theirs === null ? "–" : fmt(theirs)}
          </Box>
        </Typography>
      )}
      {over && mine !== null && theirs !== null && (
        <Typography
          sx={{
            ...text,
            fontWeight: 700,
            color: mine > theirs ? "success.main" : mine < theirs ? "error.main" : undefined,
          }}
        >
          {mine > theirs ? "Won" : mine < theirs ? "Lost" : "Tied"}
        </Typography>
      )}
      {pa && pb && !over && (
        <Typography color="textSecondary" sx={{ ...text, fontSize: "0.85rem", display: { xs: "none", sm: "block" } }}>
          Proj {fmt(pa.total)} – {fmt(pb.total)}
        </Typography>
      )}
      {pct !== null && (
        <Stack
          direction="row"
          spacing={0.75}
          role="img"
          aria-label={`${manager} ${pct}% to win, ${opp} ${100 - pct}%`}
          title={`${manager} ${pct}% to win`}
          sx={{ alignItems: "center" }}
        >
          {/* Green when you're favored, red when you're not. */}
          <Typography sx={{ ...text, fontWeight: 700, color: pct >= 50 ? "success.main" : "error.main" }}>
            {pct}%
            <Box
              component="span"
              sx={{ display: { xs: "none", sm: "inline" }, fontWeight: 400, color: "text.secondary" }}
            >
              {" "}
              to win
            </Box>
          </Typography>
          <Box
            sx={{
              display: "flex",
              width: { xs: 48, sm: 96 },
              height: 6,
              borderRadius: 3,
              overflow: "hidden",
              bgcolor: "action.selected",
            }}
          >
            <Box sx={{ width: `${pct}%`, bgcolor: pct >= 50 ? "success.main" : "error.main" }} />
          </Box>
        </Stack>
      )}
      {opp && (
        <Button size="small" onClick={() => open(state.week, manager, opp)} sx={{ ml: "auto !important", minWidth: 0 }}>
          View
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            &nbsp;matchup
          </Box>
        </Button>
      )}
    </Stack>
  );
}
