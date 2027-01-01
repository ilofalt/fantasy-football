"use client";

import { useMemo, useState, type ReactNode } from "react";
import LockIcon from "@mui/icons-material/Lock";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { alpha, type SxProps, type Theme } from "@mui/material/styles";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { activeCount, irProblem, isOutStatus, staysOnIr } from "@/lib/beta/engine";
import { canBench, rulesOf, weekName } from "@/lib/beta/rules";
import { SLOT_ORDER, type RosterEntry } from "@/lib/beta/types";
import { lineupProblems, optimalLineup, type LineupPlayer, type LineupProblem } from "@/lib/beta/lineup";
import { useBeta } from "./BetaContext";
import { KeeperPicks } from "./CommissionerTools";
import { PlayerAvatar, PlayerName } from "./PlayerCard";
import { InjuryTag, injuryLabel } from "./PlayerNews";
import { useStatValue } from "./PlayerGrid";
import { gameLabel, isEliminated, MatchupStrip, teamLabel } from "./Matchups";
import StatsPoints from "./StatsPopover";
import {
  InGameGlow,
  inGameTint,
  LiveDot,
  paceColor,
  PLAY_ROW,
  PlayDelta,
  PlayOverlay,
  PlayTableRow,
  useInGame,
} from "./LivePlay";
import VsRank from "./VsRank";
import { useWeatherRows, WeatherBackdrop, WeatherSticker } from "./Weather";
import { SecondBonuses, SecondNotes } from "./Second";
import YahooLock from "./YahooLock";
import { DialogError, posBadgeSx } from "./ui";
import { LineupOverlay, type IssueKind } from "./LineupFx";

const SLOT_LABEL: Record<string, string> = { BN: "Bench", IR: "IR" };
/** What to call a slot: `short` for its badge ("FLEX"), `label` and `full` in a sentence. */
function useSlotNames() {
  const short = (slot: string) => (slot === "W/R/T" ? "FLEX" : slot);
  const label = (slot: string) => SLOT_LABEL[slot] ?? slot;
  return { short, label, full: (slot: string) => (slot === "W/R/T" ? "FLEX" : label(slot)) };
}
// A starter who's Out (or on IR) gets a red edge and a light red tint, so the hole in the lineup is hard to miss.
const outTint = (t: Theme) => alpha(t.palette.error.main, t.palette.mode === "dark" ? 0.16 : 0.07);
const outEdge = (t: Theme) => `inset 3px 0 0 ${t.palette.error.main}`;
const fmt = (n: number) => n.toFixed(2);

const cell = (v: number | null, digits = 2) => (v === null ? "–" : v.toFixed(digits));
const SECTIONS: { label: string; slots: readonly string[] }[] = [
  { label: "Starters", slots: SLOT_ORDER.filter((x) => x !== "BN" && x !== "IR") },
  { label: "Bench", slots: ["BN"] },
  { label: "Injured reserve", slots: ["IR"] },
];

export default function TeamPanel() {
  const {
    league,
    me,
    state,
    run,
    busy,
    pointsOf,
    statsOf,
    projOf,
    leftOf,
    liveProjOf,
    shownProjOf,
    injuryOf,
    injuriesLoaded,
    lockedOf,
    gameOf,
  } = useBeta();
  const { value: statOf } = useStatValue();
  const names = useSlotNames();
  const inGame = useInGame();
  const [viewing, setViewing] = useState(me ?? "");
  const team = state?.teams[viewing];
  const mine = viewing === me;
  // On the league site lineups are set on Yahoo: the controls show, greyed out.
  const canEdit = mine && !league;
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  // Desktop drag and drop: the player being dragged and the row he is over.
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const wide = useMediaQuery((t: Theme) => t.breakpoints.up("md"));
  // Phones: the player whose swap sheet is open.
  const [swapId, setSwapId] = useState<string | null>(null);
  // The empty spot (a slot) whose sheet is open: pick who moves into it.
  const [fillSlot, setFillSlot] = useState<string | null>(null);
  // The best projected lineup's preview.
  const [showBest, setShowBest] = useState(false);
  // Game-day weather.
  const weather = useWeatherRows();

  // Start from the saved lineup whenever the team or its saved lineup changes. The page reloads the
  // league every minute; that mustn't wipe moves you haven't saved yet, so compare by content.
  const saved = useMemo(() => Object.fromEntries((team?.roster ?? []).map((r) => [r.id, r.slot])), [team]);
  const savedKey = `${viewing}:${JSON.stringify(saved)}`;
  const [prevSaved, setPrevSaved] = useState<string | null>(null);
  if (savedKey !== prevSaved) {
    setPrevSaved(savedKey);
    setDraft(saved);
    setNote(null);
  }

  if (!state || !team) return null;

  /** His game's weather, and opening its forecast. */
  const weatherBits = (r: RosterEntry) => weather.bitsOf(r);

  const { eligible, slotLimits, slotOrder, starterSlots, activeSize, bench } = rulesOf(state);
  const sections = SECTIONS.filter((x) => x.slots.some((slot) => slotOrder.includes(slot)));
  // Second Season after the cut: 7 spots and no bench, except for players on a bye.
  const tight = !!state.ss?.cut;
  const dirty = team.roster.some((r) => draft[r.id] !== r.slot);
  const slotOf = (r: RosterEntry) => draft[r.id] ?? r.slot;

  /**
   * The lineup after moving a player to a slot, or why he can't go there. A starter can go to the bench and
   * leave his spot empty. If the slot is full, someone in it who fits the old spot trades places with him:
   * `target`, when he was dropped on somebody.
   */
  const plan = (r: RosterEntry, to: string, target?: RosterEntry | null): Record<string, string> | string => {
    const from = slotOf(r);
    if (lockedOf(r)) return `${r.name}'s game has started, so he's locked where he is until next week.`;
    if (to === "BN" && !canBench(state, r)) return `Only players on a bye can be benched, and ${r.name} isn't on one.`;
    if (!eligible[to].includes(r.pos)) return `${r.name} can't play ${names.full(to)}.`;
    // Only players listed as Out or on injured reserve can go on IR (anyone already there can stay).
    if (to === "IR" && r.slot !== "IR" && !isOutStatus(injuryOf(r)?.status))
      return `Only players listed as Out or on injured reserve can go on IR, and ${r.name} isn't.`;
    const next = { ...draft, [r.id]: to };
    const inTo = team.roster.filter((x) => x.id !== r.id && next[x.id] === to);
    if (inTo.length < slotLimits[to]) return next;
    if (to === "BN") return "Your bench spots are taken.";
    // Who could trade places with him, and what's stopping each of them.
    const partners = target && inTo.some((x) => x.id === target.id) ? [target] : inTo;
    const stops = partners.map((x) => {
      if (lockedOf(x)) return `${x.name}'s game has started`;
      if (!eligible[from].includes(x.pos)) return `${x.name} can't play ${names.full(from)}`;
      if (from === "BN" && !canBench(state, x)) return `${x.name} isn't on a bye, so he can't be benched`;
      if (from === "IR" && x.slot !== "IR" && !isOutStatus(injuryOf(x)?.status)) return `${x.name} can't go on IR`;
      return null;
    });
    const i = stops.indexOf(null);
    if (i >= 0) return { ...next, [partners[i].id]: from };
    const free = partners.find((x) => !lockedOf(x) && canBench(state, x));
    const hint =
      free && from !== "BN" && slotOrder.includes("BN") ? ` Bench ${free.name} first, then move ${r.name}.` : "";
    return `${stops.join(", and ")}, so ${partners.length > 1 ? "nobody there can swap" : "they can't swap"}.${hint}`;
  };
  const move = (r: RosterEntry, to: string, target?: RosterEntry | null) => {
    if (slotOf(r) === to) return;
    const next = plan(r, to, target);
    if (typeof next === "string") return setNote(next);
    setNote(null);
    setDraft(next);
  };

  const starters = team.roster.filter((r) => slotOf(r) !== "BN" && slotOf(r) !== "IR");
  const pts = starters.reduce((s, r) => s + (pointsOf(r) ?? 0), 0);
  const hurt = starters.filter((r) => {
    const i = injuryOf(r);
    // Once his game has started there's nothing left to decide. On your own team, starters who are Out
    // are in the problem bar instead.
    return (
      i &&
      !lockedOf(r) &&
      /out|injured reserve|doubtful|questionable|suspend/i.test(i.status) &&
      !(mine && isOutStatus(i.status))
    );
  });
  const anyPts = team.roster.some((r) => pointsOf(r) !== null);
  // Projected total: points so far plus the projection for what's left of each game, as in the matchup.
  const proj = starters.reduce((s, r) => s + (liveProjOf(r) ?? pointsOf(r) ?? 0), 0);
  const anyProj = starters.some((r) => projOf(r) !== null);

  const draggingIn = dragId ? team.roster.find((x) => x.id === dragId) : undefined;
  const rows = slotOrder.flatMap((slot) => {
    const have = team.roster.filter((r) => slotOf(r) === slot);
    // Show the bench's 5 spots and the IR spot even when open, so there's somewhere to drop a player.
    // While a starter (or IR player) is being dragged, the bench always shows one more open spot.
    const benchRoom =
      draggingIn && slotOf(draggingIn) !== "BN" && !tight ? Math.max(1, bench - have.length) : bench - have.length;
    const empties = Math.max(0, slot === "BN" ? benchRoom : slotLimits[slot] - have.length);
    return [...have.map((r) => ({ slot, r })), ...Array.from({ length: empties }, () => ({ slot, r: null }))];
  });

  // Everyone the player can trade places with: he must fit their slot and they must fit his. Open
  // starting spots count too, and a starter can always go to the bench.
  const outOrIr = (x: RosterEntry) => x.slot === "IR" || isOutStatus(injuryOf(x)?.status);
  const swapOptions = (r: RosterEntry): SwapOption[] => {
    const from = slotOf(r);
    const out: SwapOption[] = [];
    for (const x of team.roster) {
      const to = slotOf(x);
      if (x.id === r.id || to === from || lockedOf(x)) continue;
      if (!eligible[to].includes(r.pos) || !eligible[from].includes(x.pos)) continue;
      if ((to === "BN" && !canBench(state, r)) || (from === "BN" && !canBench(state, x))) continue;
      if ((to === "IR" && !outOrIr(r)) || (from === "IR" && !outOrIr(x))) continue;
      out.push({ key: x.id, slot: to, other: x });
    }
    for (const slot of slotOrder) {
      if (slot === from || slot === "BN" || !eligible[slot].includes(r.pos) || (slot === "IR" && !outOrIr(r))) continue;
      const open = slotLimits[slot] - team.roster.filter((x) => x.id !== r.id && slotOf(x) === slot).length;
      if (open > 0) out.push({ key: `open-${slot}`, slot, other: null });
    }
    const benchOpen = !tight || team.roster.filter((x) => slotOf(x) === "BN").length < bench;
    if (from !== "BN" && benchOpen && canBench(state, r)) out.push({ key: "bench", slot: "BN", other: null });
    const rank = (o: SwapOption) => slotOrder.indexOf(o.slot);
    return out.sort(
      (a, b) => rank(a) - rank(b) || (b.other ? (projOf(b.other) ?? 0) : -1) - (a.other ? (projOf(a.other) ?? 0) : -1),
    );
  };
  const swapping = swapId ? team.roster.find((x) => x.id === swapId) : undefined;

  // Everyone who can move into an empty spot: for the bench, any starter (his spot is left empty);
  // for a starting spot, anyone who can play it (bench players first); for IR, players listed as Out.
  const fillOptions = (slot: string): RosterEntry[] => {
    const where = (x: RosterEntry) => slotOrder.indexOf(slotOf(x));
    const benchFirst = (x: RosterEntry) => (slotOf(x) === "BN" ? 0 : 1);
    return team.roster
      .filter(
        (x) =>
          slotOf(x) !== slot &&
          !lockedOf(x) &&
          eligible[slot].includes(x.pos) &&
          (slot !== "BN" || canBench(state, x)) &&
          (slot !== "IR" || outOrIr(x)),
      )
      .sort((a, b) =>
        slot === "BN" ? where(a) - where(b) : benchFirst(a) - benchFirst(b) || (projOf(b) ?? -1) - (projOf(a) ?? -1),
      );
  };
  const canFill = canEdit && !state.settings.lineupsLocked && !busy;

  // The lineup as it stands (unsaved moves included), for the problem check and the best lineup.
  const onBye = (r: RosterEntry) => gameOf(r.team) === "bye";
  const lineupNow = team.roster.map((r): LineupPlayer & { bye: boolean } => ({
    id: r.id,
    name: r.name,
    pos: r.pos,
    slot: slotOf(r),
    proj: projOf(r),
    locked: lockedOf(r),
    unusable: onBye(r) || isOutStatus(injuryOf(r)?.status),
    bye: onBye(r),
  }));
  // An empty spot only counts while someone could still move into it.
  const problems =
    mine && !tight && !state.settings.lineupsLocked
      ? lineupProblems(lineupNow, starterSlots).filter((x) => x.kind !== "empty" || fillOptions(x.slot).length > 0)
      : [];
  const best = optimalLineup(lineupNow, starterSlots);
  // The lineup check's animation plays on these rows (LineupFx.tsx): your own lineup's empty spots, and starters
  // who won't play whose game hasn't started (on a bye, ruled Out, or their team out of the playoffs).
  const rowIssue = (r: RosterEntry | null, slot: string): IssueKind | null => {
    if (!mine || slot === "BN" || slot === "IR") return null;
    if (!r) return "empty";
    if (lockedOf(r)) return null;
    const g = gameOf(r.team);
    if (g === "out") return "gone";
    if (g === "bye") return "bye";
    return isOutStatus(injuryOf(r)?.status) ? "out" : null;
  };
  const canOptimize =
    mine && !tight && !state.settings.lineupsLocked && team.roster.some((r) => !lockedOf(r) && slotOf(r) !== "IR");

  // A healthy player on IR blocks every add and claim until he's moved or dropped.
  const irBlock = canEdit && injuriesLoaded ? irProblem(team, (p) => staysOnIr(injuryOf(p)?.status)) : null;
  const onIr = team.roster.find((r) => r.slot === "IR");
  const droppable = (r: RosterEntry) => !lockedOf(r) || r.slot === "BN" || r.slot === "IR";

  // Phones get the compact sizes (so the whole lineup fits); desktops keep the roomier ones.
  const chip = wide ? "medium" : "small";
  return (
    <Stack spacing={{ xs: 1, md: 2 }}>
      <Stack
        direction="row"
        spacing={{ xs: 1, md: 2 }}
        sx={{ alignItems: "center", flexWrap: "wrap", rowGap: { xs: 0.75, md: 1 } }}
      >
        <TextField
          select
          size="small"
          label="Team"
          value={viewing}
          onChange={(e) => setViewing(e.target.value)}
          sx={{
            minWidth: { xs: 140, md: 150 },
            "& .MuiSelect-select": { py: { xs: 0.5, md: "8.5px" }, fontSize: { xs: "0.85rem", md: "1rem" } },
          }}
        >
          {Object.keys(state.teams).map((m) => (
            <MenuItem key={m} value={m}>
              {m}
              {m === me ? " (you)" : ""}
            </MenuItem>
          ))}
        </TextField>
        <Chip size={chip} label={`FAAB $${team.faab}`} variant="outlined" />
        <Chip
          size={chip}
          label={`${activeCount(team)}/${activeSize} active${onIr ? " + IR" : ""}`}
          variant="outlined"
        />
        {anyPts && <Chip size={chip} color="primary" label={`${weekName(state, state.week)} · ${fmt(pts)} pts`} />}
        {state.settings.lineupsLocked && <Chip size={chip} color="warning" label="Lineups locked" />}
        {canOptimize && problems.length === 0 && (
          <YahooLock sx={{ ml: "auto !important" }}>
            <Button
              size="small"
              startIcon={<AutoFixHighIcon />}
              onClick={() => setShowBest(true)}
              sx={{ ml: "auto !important", py: { xs: 0, md: 0.5 } }}
            >
              Best lineup
            </Button>
          </YahooLock>
        )}
      </Stack>

      <MatchupStrip manager={viewing} />
      {mine && state.ss && <SecondNotes />}
      {/* On a phone the lineup comes first, so this goes under it. */}
      {mine && state.ss && wide && <SecondBonuses />}

      {irBlock && onIr && (
        <Alert
          severity="warning"
          sx={{ py: { xs: 0, md: 0.5 } }}
          action={
            activeCount(team) < activeSize ? (
              <Button
                color="inherit"
                size="small"
                disabled={busy}
                onClick={() =>
                  run("lineup", {
                    slots: team.roster.map((r) => ({ id: r.id, slot: r.id === onIr.id ? "BN" : r.slot })),
                  })
                }
              >
                Move to bench
              </Button>
            ) : (
              <Button
                color="inherit"
                size="small"
                disabled={busy}
                onClick={() =>
                  window.confirm(`Drop ${onIr.name}? He goes on waivers for at least 2 days.`) &&
                  run("drop", { playerId: onIr.id })
                }
              >
                Drop him
              </Button>
            )
          }
        >
          {irBlock}
          {activeCount(team) >= activeSize ? " Your bench is full, so drop someone to make room for him." : ""}
        </Alert>
      )}
      {mine && state.keepers?.open && <KeeperPicks />}

      {problems.length > 0 && <ProblemBar problems={problems} onFix={() => setShowBest(true)} />}

      {hurt.length > 0 && (
        // Phones skip this: each row already carries its injury tag, and the lineup has to fit.
        <Alert
          severity="warning"
          variant="outlined"
          data-testid="hurt-starters"
          sx={{ display: { xs: "none", md: "flex" }, alignItems: "center", py: 0.25, bgcolor: "background.paper" }}
          action={
            mine && canOptimize ? (
              <YahooLock>
                <Button
                  color="warning"
                  size="small"
                  variant="contained"
                  disableElevation
                  startIcon={<AutoFixHighIcon />}
                  onClick={() => setShowBest(true)}
                >
                  Fix my lineup
                </Button>
              </YahooLock>
            ) : undefined
          }
        >
          <Box component="span" sx={{ fontWeight: 700 }}>
            {mine ? "Hurt starter" : `${viewing} has a hurt starter`}
            {hurt.length > 1 ? "s" : ""}:
          </Box>{" "}
          {hurt.map((r, i) => (
            <span key={r.id}>
              {i > 0 ? ", " : ""}
              <PlayerName p={r} /> ({injuryLabel(r, injuryOf)})
            </span>
          ))}
          .
        </Alert>
      )}

      {!mine && (
        <Typography variant="body2" color="textSecondary" sx={{ fontSize: { xs: "0.8rem", md: "0.875rem" } }}>
          You&apos;re looking at {viewing}&apos;s team.{league ? "" : ` Only ${viewing} can change it.`}
        </Typography>
      )}
      {league && (
        <Typography variant="body2" color="textSecondary" sx={{ fontSize: { xs: "0.75rem", md: "0.875rem" } }}>
          {league.lineups} Changes are made on Yahoo.
        </Typography>
      )}

      <Box
        sx={{
          display: { xs: "none", md: "block" },
          // A row's weather is as wide as this (100cqw).
          containerType: "inline-size",
          overflowX: "auto",
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
        }}
      >
        <Table size="small" sx={{ "& td, & th": { whiteSpace: "nowrap", px: 1, fontVariantNumeric: "tabular-nums" } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700, width: 56 }}>Slot</TableCell>
              <TableCell sx={{ fontWeight: 700, minWidth: 200 }}>Player</TableCell>
              <TableCell
                sx={{ fontWeight: 700 }}
                title="The opponent. The number after it is how that defense ranks against the position this season: 1st gives up the most (a good matchup), 32nd the fewest."
              >
                Game
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }} title="Projected points this week">
                Proj
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }} title="Points this week">
                Pts
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }} title="Fantasy points this season">
                FPTS
              </TableCell>
              {mine && <TableCell sx={{ fontWeight: 700 }}>Move</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {sections.map((section) => {
              const sectionRows = rows.filter((x) => section.slots.includes(x.slot));
              return [
                <TableRow key={`${section.label}-head`}>
                  <TableCell colSpan={mine ? 7 : 6} sx={{ bgcolor: "action.hover", fontWeight: 700, py: 0.5 }}>
                    {section.label}
                  </TableCell>
                </TableRow>,
                ...sectionRows.map(({ slot, r }, i) => {
                  const key = r ? r.id : `${slot}-empty-${section.label}-${i}`;
                  const dragging = dragId ? team.roster.find((x) => x.id === dragId) : undefined;
                  const locked = !!r && lockedOf(r);
                  const out = !!r && section.label === "Starters" && isOutStatus(injuryOf(r)?.status);
                  // Can the player being dragged land here? If not, why not (shown while he's held over the row).
                  const aiming =
                    canEdit &&
                    !state.settings.lineupsLocked &&
                    !!dragging &&
                    dragging.id !== r?.id &&
                    slotOf(dragging) !== slot;
                  const landing = aiming ? plan(dragging, slot, r) : null;
                  const why = typeof landing === "string" ? landing : null;
                  const canDrop = !!landing && !why;
                  const { on: playing, pace } = inGame(r);
                  const wx = r ? weatherBits(r) : null;
                  return (
                    <PlayTableRow
                      key={key}
                      player={r}
                      data-starter={section.label === "Starters" ? slot : undefined}
                      hover
                      draggable={canEdit && !!r && !locked && !state.settings.lineupsLocked}
                      onDragStart={(e) => {
                        if (!r) return;
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", r.id);
                        setDragId(r.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOver(null);
                      }}
                      onDragOver={(e) => {
                        if (!aiming) return;
                        // Taking the drop even when it can't work, so letting go there says why.
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (over !== key) setOver(key);
                      }}
                      onDragLeave={(e) => {
                        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                        if (over === key) setOver(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragging && aiming) move(dragging, slot, r);
                        setDragId(null);
                        setOver(null);
                      }}
                      sx={{
                        opacity: dragId === r?.id ? 0.4 : 1,
                        cursor: canEdit && r && !locked && !state.settings.lineupsLocked ? "grab" : undefined,
                        bgcolor:
                          over === key
                            ? why
                              ? outTint
                              : "action.selected"
                            : canDrop
                              ? "action.hover"
                              : out
                                ? outTint
                                : playing
                                  ? inGameTint
                                  : undefined,
                        boxShadow: out ? outEdge : undefined,
                        outline: over === key ? "2px dashed" : undefined,
                        outlineColor: why ? "error.main" : "primary.main",
                        outlineOffset: -2,
                        // The weather goes behind the whole row, from the first cell.
                        ...(wx && PLAY_ROW),
                      }}
                    >
                      <TableCell sx={{ position: "relative" }}>
                        {wx && r && <WeatherBackdrop w={wx.w} seed={r.id} across />}
                        {playing && !out && <InGameGlow bar sx={{ zIndex: 0 }} />}
                        <Tooltip open={over === key && !!why} title={why ?? ""} placement="top-start" arrow>
                          <Box
                            sx={
                              [
                                {
                                  display: "inline-block",
                                  minWidth: 44,
                                  textAlign: "center",
                                  fontWeight: 700,
                                  fontSize: "0.75rem",
                                  px: 0.75,
                                  py: 0.25,
                                  borderRadius: 2,
                                  border: 1,
                                },
                                posBadgeSx(r?.pos, slot),
                              ] as SxProps<Theme>
                            }
                          >
                            {names.short(slot)}
                          </Box>
                        </Tooltip>
                      </TableCell>
                      {r ? (
                        <>
                          <TableCell sx={{ position: "relative" }}>
                            <PlayOverlay p={r} flash={false} sx={{ top: 3, bottom: 3 }} />
                            <LineupOverlay
                              issue={rowIssue(r, slot)}
                              index={section.label === "Starters" ? i : undefined}
                            />
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0 }}>
                              {wx ? (
                                <Box sx={{ position: "relative", flexShrink: 0, display: "flex" }}>
                                  <PlayerAvatar p={r} size={32} />
                                  <WeatherSticker w={wx.w} onOpen={wx.open} />
                                </Box>
                              ) : (
                                <PlayerAvatar p={r} size={32} />
                              )}
                              <Box sx={{ minWidth: 0 }}>
                                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                  <Typography
                                    variant="body2"
                                    sx={{
                                      fontWeight: 600,
                                      maxWidth: 170,
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                    }}
                                  >
                                    <PlayerName p={r} />
                                  </Typography>
                                  <InjuryTag p={r} />
                                  {locked && (
                                    <LockIcon
                                      aria-label="Game started: locked"
                                      titleAccess="Game started: locked"
                                      sx={{ fontSize: 15, color: "text.secondary" }}
                                    />
                                  )}
                                </Stack>
                                <Typography variant="caption" color="textSecondary">
                                  {r.pos} · {r.team}
                                </Typography>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ color: "text.secondary" }}>
                            <Typography
                              variant="caption"
                              sx={
                                isEliminated(gameOf(r.team))
                                  ? { color: "error.main", fontWeight: 700 }
                                  : playing
                                    ? { color: "text.primary", fontWeight: 700 }
                                    : undefined
                              }
                            >
                              {playing && <LiveDot />}
                              {gameLabel(gameOf(r.team))}
                            </Typography>
                            {r && <VsRank team={r.team} pos={r.pos} />}
                          </TableCell>
                          <TableCell align="right" sx={{ color: "text.secondary" }}>
                            {cell(shownProjOf(r))}
                          </TableCell>
                          <TableCell
                            align="right"
                            data-pace={pace ?? undefined}
                            sx={{
                              fontWeight: playing ? 800 : 700,
                              fontSize: playing ? "1.05rem" : undefined,
                              color: paceColor(pace),
                            }}
                          >
                            <Box component="span" sx={{ position: "relative", display: "inline-block" }}>
                              <PlayDelta p={r} />
                              <StatsPoints points={pointsOf(r)} stats={statsOf(r)}>
                                {cell(pointsOf(r), 2)}
                              </StatsPoints>
                            </Box>
                          </TableCell>
                          <TableCell align="right">{cell(statOf(r, "fpts"))}</TableCell>
                          {mine && (
                            <TableCell>
                              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                <YahooLock>
                                  <Select
                                    size="small"
                                    value={slotOf(r)}
                                    onChange={(e) => move(r, e.target.value)}
                                    disabled={state.settings.lineupsLocked || locked}
                                    inputProps={{ "aria-label": `Slot for ${r.name}` }}
                                    sx={{ minWidth: 92, "& .MuiSelect-select": { py: 0.5 } }}
                                  >
                                    {slotOrder
                                      .filter(
                                        (x) =>
                                          eligible[x].includes(r.pos) &&
                                          (x !== "BN" || r.slot === "BN" || canBench(state, r)) &&
                                          (x !== "IR" || r.slot === "IR" || isOutStatus(injuryOf(r)?.status)),
                                      )
                                      .map((x) => {
                                        // A move that can't work is greyed out, with the reason under it.
                                        const to = canEdit && x !== slotOf(r) ? plan(r, x) : null;
                                        return (
                                          <MenuItem
                                            key={x}
                                            value={x}
                                            disabled={typeof to === "string"}
                                            sx={{ display: "block", maxWidth: 280, whiteSpace: "normal" }}
                                          >
                                            {names.label(x)}
                                            {typeof to === "string" && (
                                              <Typography variant="caption" sx={{ display: "block", lineHeight: 1.3 }}>
                                                {to}
                                              </Typography>
                                            )}
                                          </MenuItem>
                                        );
                                      })}
                                  </Select>
                                </YahooLock>
                                <YahooLock>
                                  <Button
                                    size="small"
                                    color="error"
                                    disabled={busy || !droppable(r)}
                                    onClick={() =>
                                      window.confirm(`Drop ${r.name}? He goes on waivers for at least 2 days.`) &&
                                      run("drop", { playerId: r.id })
                                    }
                                    sx={{ minWidth: 0 }}
                                  >
                                    Drop
                                  </Button>
                                </YahooLock>
                              </Stack>
                            </TableCell>
                          )}
                        </>
                      ) : (
                        <TableCell colSpan={mine ? 6 : 5} sx={{ color: "text.secondary", position: "relative" }}>
                          <LineupOverlay
                            issue={rowIssue(null, slot)}
                            index={section.label === "Starters" ? i : undefined}
                          />
                          (empty)
                          {canFill && !dragId && (
                            <Button size="small" onClick={() => setFillSlot(slot)} sx={{ ml: 1, py: 0, minWidth: 0 }}>
                              Fill
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </PlayTableRow>
                  );
                }),
                ...(section.label === "Starters"
                  ? [
                      <TableRow key="starters-total">
                        <TableCell colSpan={3} sx={{ fontWeight: 700 }}>
                          Starters total
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700, color: "text.secondary" }}>
                          {anyProj ? fmt(proj) : "–"}
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>
                          {anyPts ? fmt(pts) : "–"}
                        </TableCell>
                        <TableCell colSpan={mine ? 2 : 1} />
                      </TableRow>,
                    ]
                  : []),
              ];
            })}
          </TableBody>
        </Table>
      </Box>

      {/* Phones: one card per player instead of a wide table, so nothing scrolls sideways. */}
      <Box sx={{ display: { xs: "block", md: "none" } }}>
        {sections.map((section) => (
          <Box key={section.label} sx={{ mb: 1 }}>
            <Stack
              direction="row"
              sx={{
                justifyContent: "space-between",
                alignItems: "baseline",
                bgcolor: "action.hover",
                px: 1,
                py: 0.25,
                borderRadius: 1,
              }}
            >
              <Typography
                sx={{ fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.04em" }}
              >
                {section.label}
              </Typography>
              {section.label === "Starters" && (
                <Typography sx={{ fontSize: "0.75rem", fontVariantNumeric: "tabular-nums" }}>
                  {anyPts ? `${fmt(pts)} pts` : ""}
                  {anyPts && anyProj ? " · " : ""}
                  {anyProj ? `proj ${fmt(proj)}` : ""}
                </Typography>
              )}
            </Stack>
            {rows
              .filter((x) => section.slots.includes(x.slot))
              .map(({ slot, r }, i) => {
                if (!r) {
                  // On your own team an empty spot opens the same sheet: pick who moves into it.
                  return mine ? (
                    <ButtonBase
                      key={`${slot}-m-empty-${section.label}-${i}`}
                      data-starter={section.label === "Starters" ? slot : undefined}
                      disabled={!canFill}
                      onClick={() => setFillSlot(slot)}
                      aria-label={`Fill the empty ${names.label(slot)} spot`}
                      sx={{
                        display: "flex",
                        position: "relative",
                        width: "100%",
                        justifyContent: "flex-start",
                        gap: 0.75,
                        alignItems: "center",
                        py: 0.375,
                        px: 0.5,
                        minHeight: 36,
                        borderBottom: 1,
                        borderColor: "divider",
                        fontSize: "0.75rem",
                        color: "text.secondary",
                        "&:hover": { bgcolor: "action.hover" },
                      }}
                    >
                      <Box
                        sx={{
                          width: 46,
                          flexShrink: 0,
                          textAlign: "center",
                          fontWeight: 700,
                          fontSize: "0.75rem",
                          py: 0.25,
                          borderRadius: 2,
                          border: 1,
                          borderStyle: "dashed",
                          borderColor: "divider",
                        }}
                      >
                        {names.short(slot)}
                      </Box>
                      <Box>{canFill ? "Empty · tap to fill" : "(empty)"}</Box>
                      <LineupOverlay
                        issue={rowIssue(null, slot)}
                        index={section.label === "Starters" ? i : undefined}
                      />
                    </ButtonBase>
                  ) : (
                    <Stack
                      key={`${slot}-m-empty-${section.label}-${i}`}
                      data-starter={section.label === "Starters" ? slot : undefined}
                      direction="row"
                      spacing={1}
                      sx={{
                        position: "relative",
                        py: 0.5,
                        px: 0.5,
                        borderBottom: 1,
                        borderColor: "divider",
                        fontSize: "0.75rem",
                        color: "text.secondary",
                      }}
                    >
                      <Box sx={{ width: 40, fontWeight: 700, pl: 0.5 }}>{slot}</Box>
                      <Box>(empty)</Box>
                      <LineupOverlay
                        issue={rowIssue(null, slot)}
                        index={section.label === "Starters" ? i : undefined}
                      />
                    </Stack>
                  );
                }
                const locked = lockedOf(r);
                const out = section.label === "Starters" && isOutStatus(injuryOf(r)?.status);
                const g = gameOf(r.team);
                const p = pointsOf(r);
                const { on: playing, pace } = inGame(r);
                const wx = weatherBits(r);
                return (
                  <Stack
                    key={r.id}
                    data-starter={section.label === "Starters" ? slot : undefined}
                    direction="row"
                    spacing={0.75}
                    // By gap, so his play laid over the row doesn't shift what's in it.
                    useFlexGap
                    sx={{
                      ...PLAY_ROW,
                      alignItems: "center",
                      py: 0.375,
                      px: 0.5,
                      borderBottom: 1,
                      borderColor: "divider",
                      bgcolor: out ? outTint : undefined,
                      boxShadow: out ? outEdge : undefined,
                    }}
                  >
                    {wx && <WeatherBackdrop w={wx.w} seed={r.id} />}
                    {playing && !out && <InGameGlow />}
                    <PlayOverlay p={r} />
                    <LineupOverlay issue={rowIssue(r, slot)} index={section.label === "Starters" ? i : undefined} />
                    {/* On your own team the slot label is the lineup picker. */}
                    {canEdit ? (
                      // Tapping the slot opens the swap sheet, Sleeper-style.
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={state.settings.lineupsLocked || locked || busy}
                        onClick={() => setSwapId(r.id)}
                        aria-label={`Move ${r.name} (now ${names.label(slotOf(r))})`}
                        sx={
                          [
                            {
                              width: 46,
                              minWidth: 0,
                              flexShrink: 0,
                              px: 0,
                              py: 0.25,
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              lineHeight: 1.6,
                              borderRadius: 2,
                            },
                            posBadgeSx(r.pos, slotOf(r)),
                          ] as SxProps<Theme>
                        }
                      >
                        {names.short(slotOf(r))}
                      </Button>
                    ) : mine ? (
                      <YahooLock plain>
                        <Box
                          sx={
                            [
                              {
                                width: 46,
                                flexShrink: 0,
                                textAlign: "center",
                                fontWeight: 700,
                                fontSize: "0.75rem",
                                py: 0.25,
                                borderRadius: 2,
                                border: 1,
                              },
                              posBadgeSx(r.pos, slot),
                            ] as SxProps<Theme>
                          }
                        >
                          {names.short(slot)}
                        </Box>
                      </YahooLock>
                    ) : (
                      <Box
                        sx={
                          [
                            {
                              width: 46,
                              flexShrink: 0,
                              textAlign: "center",
                              fontWeight: 700,
                              fontSize: "0.75rem",
                              py: 0.25,
                              borderRadius: 2,
                              border: 1,
                            },
                            posBadgeSx(r.pos, slot),
                          ] as SxProps<Theme>
                        }
                      >
                        {names.short(slot)}
                      </Box>
                    )}
                    {wx ? (
                      <Box sx={{ position: "relative", flexShrink: 0, display: "flex" }}>
                        <PlayerAvatar p={r} size={26} />
                        <WeatherSticker w={wx.w} onOpen={wx.open} />
                      </Box>
                    ) : (
                      <PlayerAvatar p={r} size={26} />
                    )}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
                        <Typography noWrap sx={{ fontWeight: 600, minWidth: 0, fontSize: "0.82rem", lineHeight: 1.25 }}>
                          <PlayerName p={r} />
                        </Typography>
                        <InjuryTag p={r} short="always" />
                        {locked && (
                          <LockIcon
                            aria-label="Game started: locked"
                            titleAccess="Game started: locked"
                            sx={{ fontSize: 13, color: "text.secondary", flexShrink: 0 }}
                          />
                        )}
                      </Stack>
                      <Typography
                        noWrap
                        color="textSecondary"
                        sx={{ display: "block", fontSize: "0.75rem", lineHeight: 1.3 }}
                      >
                        {/* His position's on the badge, unless he's in a flex, bench or IR spot. */}
                        {playing || slot === r.pos ? "" : `${r.pos} · `}
                        {isEliminated(g) ? (
                          <>
                            {r.team} ·{" "}
                            <Box component="span" sx={{ color: "error.main", fontWeight: 700 }}>
                              {gameLabel(g, true)}
                            </Box>
                          </>
                        ) : playing ? (
                          <Box component="span" sx={{ color: "text.primary", fontWeight: 700 }}>
                            <LiveDot />
                            {teamLabel(r.team, g)}
                          </Box>
                        ) : (
                          teamLabel(r.team, g)
                        )}
                        {!playing && <VsRank team={r.team} pos={r.pos} />}
                      </Typography>
                    </Box>
                    {/* Season points get their own column, so a long game line can't cut them off. */}
                    <Box sx={{ flexShrink: 0, minWidth: 42, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                      <Typography color="textSecondary" sx={{ fontWeight: 600, fontSize: "0.75rem", lineHeight: 1.15 }}>
                        {cell(statOf(r, "fpts"))}
                      </Typography>
                      <Typography color="textSecondary" sx={{ fontSize: "0.6875rem", lineHeight: 1.1 }}>
                        season
                      </Typography>
                    </Box>
                    {/* Points once his game starts, over his live projection until it ends; before that his projection, in gray. */}
                    <Box
                      sx={{
                        position: "relative",
                        flexShrink: 0,
                        // Room for "proj 12.34" whether or not he's playing, so the season points beside it line up.
                        minWidth: 54,
                        textAlign: "right",
                        fontVariantNumeric: "tabular-nums",
                        lineHeight: 1.15,
                      }}
                    >
                      <PlayDelta p={r} />
                      {p !== null ? (
                        <>
                          <Typography
                            data-pace={pace ?? undefined}
                            sx={{
                              fontWeight: playing ? 800 : 700,
                              fontSize: playing ? "0.95rem" : "0.85rem",
                              lineHeight: playing ? 1.2 : undefined,
                              color: paceColor(pace),
                            }}
                          >
                            <StatsPoints points={p} stats={statsOf(r)}>
                              {p.toFixed(2)}
                            </StatsPoints>
                          </Typography>
                          {leftOf(r) > 0 && liveProjOf(r) !== null && (
                            <Typography
                              color="textSecondary"
                              sx={{ fontSize: "0.6875rem", lineHeight: 1.1, whiteSpace: "nowrap" }}
                            >
                              proj {cell(liveProjOf(r))}
                            </Typography>
                          )}
                        </>
                      ) : (
                        <>
                          <Typography
                            color="textSecondary"
                            sx={{ fontWeight: 600, fontSize: "0.8rem", lineHeight: 1.15 }}
                          >
                            {cell(projOf(r))}
                          </Typography>
                          <Typography color="textSecondary" sx={{ fontSize: "0.6875rem", lineHeight: 1.1 }}>
                            proj
                          </Typography>
                        </>
                      )}
                    </Box>
                  </Stack>
                );
              })}
          </Box>
        ))}
      </Box>

      {canEdit && !state.settings.lineupsLocked && (
        <Typography variant="body2" color="textSecondary" sx={{ display: { xs: "none", md: "block" } }}>
          {state.ss
            ? tight
              ? "Drag a player onto another spot, then save. Only players on a bye can go on the bench, and only players listed as Out or on injured reserve on IR."
              : "Drag the players you're keeping into the starting spots, then save. A player listed as Out or on injured reserve can be kept in the IR spot too."
            : `Drag a player onto another spot, the bench or IR (only players listed as Out or on injured reserve), then save. A starter you bench leaves his spot empty. Players whose game has started are locked.`}
        </Typography>
      )}

      {/* Why a move didn't happen, on screen wherever the page is scrolled to. */}
      {note && (
        <Snackbar
          key={note}
          open
          autoHideDuration={7000}
          onClose={(_, reason) => reason !== "clickaway" && setNote(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
          sx={{ bottom: { xs: 88, sm: 24 } }}
        >
          <Alert severity="warning" variant="filled" onClose={() => setNote(null)} sx={{ maxWidth: 480 }}>
            {note}
          </Alert>
        </Snackbar>
      )}
      {mine && (
        <Stack
          direction="row"
          spacing={1}
          // An app update waits for moves that aren't saved (AppUpdate.tsx).
          data-unsaved={dirty || undefined}
          sx={{ display: { xs: dirty ? "flex" : "none", md: "flex" } }}
        >
          <YahooLock>
            <Button
              size={chip}
              variant="contained"
              disabled={!dirty || busy || state.settings.lineupsLocked}
              onClick={() => run("lineup", { slots: team.roster.map((r) => ({ id: r.id, slot: slotOf(r) })) })}
            >
              Save lineup
            </Button>
          </YahooLock>
          {!league && (
            <Button size={chip} disabled={!dirty} onClick={() => setDraft(saved)}>
              Undo
            </Button>
          )}
        </Stack>
      )}

      {mine && state.ss && !wide && <SecondBonuses />}

      {mine && fillSlot && (
        <FillSheet
          slot={fillSlot}
          options={fillOptions(fillSlot)}
          slotOf={slotOf}
          onClose={() => setFillSlot(null)}
          onPick={async (p) => {
            const next = { ...draft, [p.id]: fillSlot };
            // Saves right away, like a swap.
            if (await run("lineup", { slots: team.roster.map((r) => ({ id: r.id, slot: next[r.id] ?? r.slot })) }))
              setFillSlot(null);
          }}
        />
      )}
      {weather.sheet}
      {mine && showBest && (
        <BestLineupSheet
          roster={team.roster}
          slotOf={slotOf}
          best={best}
          onClose={() => setShowBest(false)}
          onUse={async () => {
            if (await run("lineup", { slots: team.roster.map((r) => ({ id: r.id, slot: best[r.id] ?? slotOf(r) })) }))
              setShowBest(false);
          }}
        />
      )}
      {mine && swapping && (
        <SwapSheet
          player={swapping}
          from={slotOf(swapping)}
          options={swapOptions(swapping)}
          onClose={() => setSwapId(null)}
          onPick={async (o) => {
            const next = { ...draft, [swapping.id]: o.slot };
            if (o.other) next[o.other.id] = slotOf(swapping);
            // Sleeper saves a swap the moment you make it, so this does too.
            if (await run("lineup", { slots: team.roster.map((r) => ({ id: r.id, slot: next[r.id] ?? r.slot })) }))
              setSwapId(null);
          }}
        />
      )}
    </Stack>
  );
}

/** One lineup problem in a few words: "Kelce on a bye", "Empty FLEX", "Nacua is Out". */
function problemText(x: LineupProblem, names: ReturnType<typeof useSlotNames>): string {
  const last = (name?: string) => (name ?? "").split(" ").slice(1).join(" ") || name || "";
  if (x.kind === "empty") return `Empty ${names.short(x.slot)}`;
  return x.kind === "bye" ? `${last(x.name)} on a bye` : `${last(x.name)} is Out`;
}

/** The warning above your lineup: how many problems, what they are, and a button to fix them. */
function ProblemBar({ problems, onFix }: { problems: LineupProblem[]; onFix: () => void }) {
  const names = useSlotNames();
  const n = problems.length;
  return (
    <Stack
      direction="row"
      spacing={1}
      role="alert"
      data-testid="lineup-problems"
      sx={(t) => ({
        alignItems: "center",
        px: { xs: 1, md: 1.5 },
        py: { xs: 0.25, md: 0.75 },
        borderRadius: 1,
        border: 1,
        borderColor: "warning.main",
        bgcolor: alpha(t.palette.warning.main, t.palette.mode === "dark" ? 0.14 : 0.08),
      })}
    >
      <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: { xs: "0.78rem", md: "0.875rem" } }}>
        <Box component="span" sx={{ fontWeight: 700, color: "warning.main" }}>
          {n} lineup problem{n === 1 ? "" : "s"}:
        </Box>{" "}
        {problems.map((x) => problemText(x, names)).join(" · ")}
      </Typography>
      <YahooLock>
        <Button
          size="small"
          variant="outlined"
          color="warning"
          startIcon={<AutoFixHighIcon />}
          onClick={onFix}
          sx={{ flexShrink: 0, py: { xs: 0, md: 0.25 } }}
        >
          Fix
        </Button>
      </YahooLock>
    </Stack>
  );
}

/**
 * The best projected lineup, as a preview: who moves in, who sits, and the new projected total.
 * Nothing changes until you tap "Set this lineup" (which saves right away).
 */
function BestLineupSheet({
  roster,
  slotOf,
  best,
  onClose,
  onUse,
}: {
  roster: RosterEntry[];
  slotOf: (r: RosterEntry) => string;
  best: Record<string, string>;
  onClose: () => void;
  onUse: () => void;
}) {
  const { busy, state, pointsOf, liveProjOf } = useBeta();
  const starting = (slot: string) => slot !== "BN" && slot !== "IR";
  const value = (r: RosterEntry) => liveProjOf(r) ?? pointsOf(r) ?? 0;
  const slotIn = (r: RosterEntry) => best[r.id] ?? slotOf(r);
  const total = (slot: (r: RosterEntry) => string) =>
    roster.filter((r) => starting(slot(r))).reduce((s, r) => s + value(r), 0);
  const before = total(slotOf);
  const after = total(slotIn);
  const order = (slot: string) => rulesOf(state).slotOrder.indexOf(slot);
  const moved = roster.filter((r) => slotIn(r) !== slotOf(r));
  // Starters who change spots (a receiver moving to the flex) count as moving in too.
  const ins = moved.filter((r) => starting(slotIn(r))).sort((a, b) => order(slotIn(a)) - order(slotIn(b)));
  const outs = moved.filter((r) => !starting(slotIn(r)) && starting(slotOf(r)));
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="best-title">
      <Box sx={{ px: 2, pt: 0.5, pb: 1 }}>
        <Typography id="best-title" sx={{ fontWeight: 700, fontSize: "1.05rem" }}>
          Best projected lineup
        </Typography>
        <Typography color="textSecondary" sx={{ fontSize: "0.8rem" }}>
          The most projected points your roster can start, from this week&apos;s ESPN projections. Players whose game
          has started stay where they are, and nobody on a bye or listed as Out starts.
        </Typography>
      </Box>
      <DialogError sx={{ mx: 1, mb: 1, width: "auto" }} />
      {moved.length === 0 ? (
        <Typography sx={{ px: 2, py: 2, fontSize: "0.9rem" }}>
          Your lineup is already the best projected one.
        </Typography>
      ) : (
        <Box sx={{ pb: 1 }}>
          {[
            { label: "Starting", items: ins, slot: slotIn },
            { label: "To the bench", items: outs, slot: slotIn },
          ]
            .filter((g) => g.items.length > 0)
            .map((g) => (
              <Box key={g.label}>
                <Typography
                  sx={{
                    px: 2,
                    pt: 1,
                    pb: 0.5,
                    fontWeight: 700,
                    fontSize: "0.7rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: "text.secondary",
                  }}
                >
                  {g.label}
                </Typography>
                {g.items.map((r) => (
                  <Stack
                    key={r.id}
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: "center", px: 2, py: 0.75, borderBottom: 1, borderColor: "divider" }}
                  >
                    <SheetRow p={r} slot={g.slot(r)} />
                  </Stack>
                ))}
              </Box>
            ))}
          <Typography sx={{ px: 2, pt: 1.5, fontSize: "0.9rem", fontVariantNumeric: "tabular-nums" }}>
            Projected {fmt(before)} → <strong>{fmt(after)}</strong>
            {after > before + 0.005 && (
              <Box component="span" sx={{ color: "success.main", fontWeight: 700 }}>
                {" "}
                (+{fmt(after - before)})
              </Box>
            )}
          </Typography>
        </Box>
      )}
      <Stack direction="row" spacing={1} sx={{ px: 2, pt: 1, pb: 2, justifyContent: "flex-end" }}>
        <Button onClick={onClose}>{moved.length === 0 ? "Close" : "Keep mine"}</Button>
        {moved.length > 0 && (
          <Button variant="contained" disabled={busy} onClick={onUse}>
            Set this lineup
          </Button>
        )}
      </Stack>
    </ResponsiveDialog>
  );
}

/** One place the player in the swap sheet can go: a slot, and whoever is in it now (who takes his old spot). */
interface SwapOption {
  key: string;
  slot: string;
  other: RosterEntry | null;
}

/** The phone's swap sheet: everyone this player can trade places with, starters first, then the bench. */
function SwapSheet({
  player,
  from,
  options,
  onClose,
  onPick,
}: {
  player: RosterEntry;
  from: string;
  options: SwapOption[];
  onClose: () => void;
  onPick: (o: SwapOption) => void;
}) {
  const { busy } = useBeta();
  const groups = [
    { label: "Starting lineup", items: options.filter((o) => o.slot !== "BN" && o.slot !== "IR") },
    { label: "Bench", items: options.filter((o) => o.slot === "BN") },
    { label: "Injured reserve", items: options.filter((o) => o.slot === "IR") },
  ].filter((g) => g.items.length > 0);
  const row = (p: RosterEntry | null, slot: string, extra?: ReactNode) => <SheetRow p={p} slot={slot} extra={extra} />;
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="swap-title">
      <Box sx={{ px: 2, pt: 0.5, pb: 1 }}>
        <Typography id="swap-title" sx={{ fontWeight: 700, fontSize: "1.05rem" }}>
          Swap {player.name}
        </Typography>
        <Typography color="textSecondary" sx={{ fontSize: "0.8rem" }}>
          Pick who trades places with him. It saves right away.
        </Typography>
      </Box>
      <DialogError sx={{ mx: 1, mb: 1, width: "auto" }} />
      {/* The player being moved, highlighted, so it's clear who is swapping. */}
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", mx: 1, px: 1, py: 1, borderRadius: 2, bgcolor: "action.selected" }}
      >
        {row(player, from)}
      </Stack>
      <Box sx={{ pb: 2 }}>
        {groups.length === 0 && (
          <Typography color="textSecondary" sx={{ px: 2, py: 2, fontSize: "0.85rem" }}>
            Nobody on your roster can trade places with {player.name} right now.
          </Typography>
        )}
        {groups.map((g) => (
          <Box key={g.label}>
            <Typography
              sx={{
                px: 2,
                pt: 1.5,
                pb: 0.5,
                fontWeight: 700,
                fontSize: "0.7rem",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "text.secondary",
              }}
            >
              {g.label}
            </Typography>
            {g.items.map((o) => (
              <ButtonBase
                key={o.key}
                disabled={busy}
                onClick={() => onPick(o)}
                sx={{
                  display: "flex",
                  width: "100%",
                  gap: 1,
                  alignItems: "center",
                  px: 2,
                  py: 1,
                  minHeight: 52,
                  borderBottom: 1,
                  borderColor: "divider",
                  "&:hover": { bgcolor: "action.hover" },
                }}
              >
                {row(
                  o.other,
                  o.slot,
                  o.other ? undefined : from === "BN" ? "He moves into the lineup." : "His spot stays empty.",
                )}
              </ButtonBase>
            ))}
          </Box>
        ))}
      </Box>
    </ResponsiveDialog>
  );
}

/** One row in the swap and fill sheets: the slot, the player (or the empty spot) and his points. */
function SheetRow({
  p,
  slot,
  extra,
  title,
}: {
  p: RosterEntry | null;
  slot: string;
  extra?: ReactNode;
  title?: string;
}) {
  const { pointsOf, projOf, gameOf, injuryOf, photoOf } = useBeta();
  const names = useSlotNames();
  const score = (p: RosterEntry) => {
    const pts = pointsOf(p);
    return pts !== null ? { v: pts.toFixed(2), proj: false } : { v: cell(projOf(p)), proj: true };
  };
  return (
    <>
      <Box
        sx={
          [
            {
              width: 48,
              flexShrink: 0,
              textAlign: "center",
              fontSize: "0.75rem",
              fontWeight: 700,
              py: 0.25,
              borderRadius: 2,
              border: 1,
            },
            posBadgeSx(p?.pos, slot),
          ] as SxProps<Theme>
        }
      >
        {names.short(slot)}
      </Box>
      {/* A plain picture: PlayerAvatar is a button, and the row already is one. */}
      {p ? (
        <Avatar
          variant="rounded"
          src={photoOf(p)}
          alt=""
          sx={{
            width: 32,
            height: 32,
            flexShrink: 0,
            fontSize: 13,
            bgcolor: "action.hover",
            color: "text.secondary",
            "& img": { objectFit: "cover" },
          }}
        >
          {p.pos}
        </Avatar>
      ) : (
        <Box sx={{ width: 32, flexShrink: 0 }} />
      )}
      <Box sx={{ flex: 1, minWidth: 0, textAlign: "left" }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600, fontSize: "0.9rem", minWidth: 0 }}>
            {p ? p.name : title ? title : slot === "BN" ? "Move to the bench" : `Empty ${names.full(slot)} spot`}
          </Typography>
          {/* Plain text, not the tappable tag: the whole row is already a button. */}
          {p && injuryLabel(p, injuryOf) && (
            <Typography
              component="span"
              noWrap
              sx={{
                flexShrink: 0,
                fontSize: "0.7rem",
                fontWeight: 700,
                color: isOutStatus(injuryOf(p)?.status) ? "error.main" : "warning.main",
              }}
            >
              {injuryOf(p)?.status}
            </Typography>
          )}
        </Stack>
        <Typography noWrap color="textSecondary" sx={{ fontSize: "0.75rem" }}>
          {p
            ? `${p.pos} · ${p.team}${gameLabel(gameOf(p.team), true) ? ` · ${gameLabel(gameOf(p.team), true)}` : ""}`
            : extra}
        </Typography>
      </Box>
      {p && (
        <Box sx={{ flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums", lineHeight: 1.15 }}>
          <Typography
            sx={{ fontWeight: 700, fontSize: "0.85rem" }}
            color={score(p).proj ? "textSecondary" : "textPrimary"}
          >
            {score(p).v}
          </Typography>
          {score(p).proj && (
            <Typography color="textSecondary" sx={{ fontSize: "0.6875rem" }}>
              proj
            </Typography>
          )}
        </Box>
      )}
    </>
  );
}

/** An empty spot's sheet: everyone who can move into it. Picking one saves right away. */
function FillSheet({
  slot,
  options,
  slotOf,
  onClose,
  onPick,
}: {
  slot: string;
  options: RosterEntry[];
  slotOf: (r: RosterEntry) => string;
  onClose: () => void;
  onPick: (p: RosterEntry) => void;
}) {
  const { busy } = useBeta();
  const names = useSlotNames();
  const name = names.full(slot);
  const groups = [
    { label: "Starting lineup", items: options.filter((p) => slotOf(p) !== "BN" && slotOf(p) !== "IR") },
    { label: "Bench", items: options.filter((p) => slotOf(p) === "BN") },
    { label: "Injured reserve", items: options.filter((p) => slotOf(p) === "IR") },
  ]
    .filter((g) => g.items.length > 0)
    // Filling a starting spot, the bench is who you'd want: list it first.
    .sort((a, b) => (slot !== "BN" && slot !== "IR" ? Number(b.label === "Bench") - Number(a.label === "Bench") : 0));
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="fill-title">
      <Box sx={{ px: 2, pt: 0.5, pb: 1 }}>
        <Typography id="fill-title" sx={{ fontWeight: 700, fontSize: "1.05rem" }}>
          Fill the empty {slot === "BN" ? "bench" : name} spot
        </Typography>
        <Typography color="textSecondary" sx={{ fontSize: "0.8rem" }}>
          {slot === "BN"
            ? "Pick a player to move to the bench. His spot is left empty."
            : "Pick who moves in. It saves right away."}
        </Typography>
      </Box>
      <DialogError sx={{ mx: 1, mb: 1, width: "auto" }} />
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", mx: 1, px: 1, py: 1, borderRadius: 2, bgcolor: "action.selected" }}
      >
        <SheetRow p={null} slot={slot} title={slot === "BN" ? "Empty bench spot" : `Empty ${name} spot`} extra="Open" />
      </Stack>
      <Box sx={{ pb: 2 }}>
        {groups.length === 0 && (
          <Typography color="textSecondary" sx={{ px: 2, py: 2, fontSize: "0.85rem" }}>
            Nobody on your roster can move into this spot right now.
          </Typography>
        )}
        {groups.map((g) => (
          <Box key={g.label}>
            <Typography
              sx={{
                px: 2,
                pt: 1.5,
                pb: 0.5,
                fontWeight: 700,
                fontSize: "0.7rem",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "text.secondary",
              }}
            >
              {g.label}
            </Typography>
            {g.items.map((p) => (
              <ButtonBase
                key={p.id}
                disabled={busy}
                onClick={() => onPick(p)}
                sx={{
                  display: "flex",
                  width: "100%",
                  gap: 1,
                  alignItems: "center",
                  px: 2,
                  py: 1,
                  minHeight: 52,
                  borderBottom: 1,
                  borderColor: "divider",
                  "&:hover": { bgcolor: "action.hover" },
                }}
              >
                <SheetRow p={p} slot={slotOf(p)} />
              </ButtonBase>
            ))}
          </Box>
        ))}
      </Box>
    </ResponsiveDialog>
  );
}
