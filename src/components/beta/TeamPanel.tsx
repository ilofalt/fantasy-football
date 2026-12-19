"use client";

import { useMemo, useState } from "react";
import LockIcon from "@mui/icons-material/Lock";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { isOutStatus } from "@/lib/beta/engine";
import { ELIGIBLE, SLOT_LIMITS, SLOT_ORDER, type RosterEntry } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { PlayerAvatar, PlayerName } from "./PlayerCard";
import { InjuryTag, injuryLabel } from "./PlayerNews";
import { useStatValue } from "./PlayerGrid";
import { gameStatus, MatchupStrip } from "./Matchups";

const SLOT_LABEL: Record<string, string> = { BN: "Bench", IR: "IR" };
const fmt = (n: number) => n.toFixed(2);

const cell = (v: number | null, digits = 1) => (v === null ? "–" : v.toFixed(digits));
const SECTIONS: { label: string; slots: string[] }[] = [
  { label: "Starters", slots: SLOT_ORDER.filter((x) => x !== "BN" && x !== "IR") },
  { label: "Bench", slots: ["BN"] },
  { label: "Injured reserve", slots: ["IR"] },
];

export default function TeamPanel() {
  const { me, state, run, busy, pointsOf, projOf, injuryOf, lockedOf, live } = useBeta();
  const { value: statOf } = useStatValue();
  const [viewing, setViewing] = useState(me ?? "");
  const team = state?.teams[viewing];
  const mine = viewing === me;
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  // Desktop drag and drop: the player being dragged and the row he is over.
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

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

  const dirty = team.roster.some((r) => draft[r.id] !== r.slot);
  const slotOf = (r: RosterEntry) => draft[r.id] ?? r.slot;

  // Move a player to a slot. A starter can go to the bench and leave his spot empty. If the
  // slot is full, someone in it who fits the old spot trades places with him.
  const move = (r: RosterEntry, to: string) => {
    const from = slotOf(r);
    if (from === to) return;
    if (lockedOf(r)) {
      setNote(`${r.name}'s game has started, so he's locked where he is until next week.`);
      return;
    }
    if (!ELIGIBLE[to].includes(r.pos)) {
      setNote(`${r.name} can't play ${SLOT_LABEL[to] ?? to}.`);
      return;
    }
    // Only players listed as Out or on injured reserve can go on IR (anyone already there can stay).
    if (to === "IR" && r.slot !== "IR" && !isOutStatus(injuryOf(r)?.status)) {
      setNote(`Only players listed as Out or on injured reserve can go on IR, and ${r.name} isn't.`);
      return;
    }
    const next = { ...draft, [r.id]: to };
    const others = team.roster.filter((x) => x.id !== r.id);
    const inTo = others.filter((x) => next[x.id] === to);
    const parking = to === "BN" || to === "IR";
    if (inTo.length >= SLOT_LIMITS[to]) {
      const other = inTo.find((x) => ELIGIBLE[from].includes(x.pos) && !lockedOf(x) && (from !== "IR" || x.slot === "IR" || isOutStatus(injuryOf(x)?.status)));
      if (!other) {
        setNote(inTo.some(lockedOf) && inTo.every((x) => lockedOf(x) || !ELIGIBLE[from].includes(x.pos)) ? `${SLOT_LABEL[to] ?? to} is held by a player whose game has started.` : parking ? "Your IR spot is taken." : `Nobody in ${SLOT_LABEL[to] ?? to} can take ${SLOT_LABEL[from] ?? from}, so ${r.name} can't swap in.`);
        return;
      }
      next[other.id] = from;
    }
    setNote(null);
    setDraft(next);
  };

  const starters = team.roster.filter((r) => slotOf(r) !== "BN" && slotOf(r) !== "IR");
  const pts = starters.reduce((s, r) => s + (pointsOf(r) ?? 0), 0);
  const hurt = starters.filter((r) => {
    const i = injuryOf(r);
    return i && /out|injured reserve|doubtful|questionable|suspend/i.test(i.status);
  });
  const anyPts = team.roster.some((r) => pointsOf(r) !== null);
  // Projected total: points already scored plus projections for players who haven't played.
  const proj = starters.reduce((s, r) => s + (pointsOf(r) ?? projOf(r) ?? 0), 0);
  const anyProj = starters.some((r) => projOf(r) !== null);

  const draggingIn = dragId ? team.roster.find((x) => x.id === dragId) : undefined;
  const rows = SLOT_ORDER.flatMap((slot) => {
    const have = team.roster.filter((r) => slotOf(r) === slot);
    // Show the bench's 5 spots and the IR spot even when open, so there's somewhere to drop a player.
    // While a starter (or IR player) is being dragged, the bench always shows one more open spot.
    const benchRoom = draggingIn && slotOf(draggingIn) !== "BN" ? Math.max(1, 5 - have.length) : 5 - have.length;
    const empties = Math.max(0, slot === "BN" ? benchRoom : SLOT_LIMITS[slot] - have.length);
    return [...have.map((r) => ({ slot, r })), ...Array.from({ length: empties }, () => ({ slot, r: null }))];
  });

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
        <TextField select size="small" label="Team" value={viewing} onChange={(e) => setViewing(e.target.value)} sx={{ minWidth: 150 }}>
          {Object.keys(state.teams).map((m) => (
            <MenuItem key={m} value={m}>
              {m}
              {m === me ? " (you)" : ""}
            </MenuItem>
          ))}
        </TextField>
        <Chip label={`FAAB $${team.faab}`} variant="outlined" />
        <Chip label={`${team.roster.length}/15 players`} variant="outlined" />
        {anyPts && <Chip color="primary" label={`Week ${state.week} · ${fmt(pts)} pts`} />}
        {state.settings.lineupsLocked && <Chip color="warning" label="Lineups locked" />}
      </Stack>

      <MatchupStrip manager={viewing} />

      {hurt.length > 0 && (
        <Typography variant="body2" color="warning.main">
          {mine ? "Check your lineup: " : `${viewing} has `}
          {hurt.map((r, i) => (
            <span key={r.id}>
              {i > 0 ? ", " : ""}
              <PlayerName p={r} /> ({injuryLabel(r, injuryOf)})
            </span>
          ))}
          {mine ? " in your starting lineup." : " hurt in the starting lineup."}
        </Typography>
      )}

      {!mine && (
        <Typography variant="body2" color="text.secondary">
          You&apos;re looking at {viewing}&apos;s team. Only {viewing} can change it.
        </Typography>
      )}

      <Box sx={{ display: { xs: "none", md: "block" }, overflowX: "auto", border: 1, borderColor: "divider", borderRadius: 1 }}>
        <Table size="small" sx={{ "& td, & th": { whiteSpace: "nowrap", px: 1, fontVariantNumeric: "tabular-nums" } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700, width: 56 }}>Slot</TableCell>
              <TableCell sx={{ fontWeight: 700, minWidth: 200 }}>Player</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Game</TableCell>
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
            {SECTIONS.map((section) => {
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
                  const canDrop =
                    mine && !state.settings.lineupsLocked && !!dragging && ELIGIBLE[slot].includes(dragging.pos) && dragging.id !== r?.id && !locked;
                  const game = r && live && live.week === state.week ? live.games[r.team] : undefined;
                  return (
                    <TableRow
                      key={key}
                      hover
                      draggable={mine && !!r && !locked && !state.settings.lineupsLocked}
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
                        if (!canDrop) return;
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
                        if (dragging && canDrop) move(dragging, slot);
                        setDragId(null);
                        setOver(null);
                      }}
                      sx={{
                        opacity: dragId === r?.id ? 0.4 : 1,
                        cursor: mine && r && !locked && !state.settings.lineupsLocked ? "grab" : undefined,
                        bgcolor: over === key ? "action.selected" : canDrop ? "action.hover" : undefined,
                        outline: over === key ? "2px dashed" : undefined,
                        outlineColor: "primary.main",
                        outlineOffset: -2,
                      }}
                    >
                      <TableCell sx={{ fontWeight: 700, color: "text.secondary" }}>{slot}</TableCell>
                      {r ? (
                        <>
                          <TableCell>
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0 }}>
                              <PlayerAvatar p={r} size={32} />
                              <Box sx={{ minWidth: 0 }}>
                                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                  <Typography variant="body2" sx={{ fontWeight: 600, maxWidth: 170, overflow: "hidden", textOverflow: "ellipsis" }}>
                                    <PlayerName p={r} />
                                  </Typography>
                                  <InjuryTag p={r} />
                                  {locked && <LockIcon aria-label="Game started: locked" titleAccess="Game started: locked" sx={{ fontSize: 15, color: "text.secondary" }} />}
                                </Stack>
                                <Typography variant="caption" color="text.secondary">
                                  {r.pos} · {r.team}
                                </Typography>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ color: "text.secondary" }}>
                            <Typography variant="caption">{game ? gameStatus(game) : live && live.week === state.week ? "Bye" : ""}</Typography>
                          </TableCell>
                          <TableCell align="right" sx={{ color: "text.secondary" }}>
                            {cell(projOf(r))}
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            {cell(pointsOf(r), 2)}
                          </TableCell>
                          <TableCell align="right">{cell(statOf(r, "fpts"))}</TableCell>
                          {mine && (
                            <TableCell>
                              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                <Select
                                  size="small"
                                  value={slotOf(r)}
                                  onChange={(e) => move(r, e.target.value)}
                                  disabled={state.settings.lineupsLocked || locked}
                                  inputProps={{ "aria-label": `Slot for ${r.name}` }}
                                  sx={{ minWidth: 92, "& .MuiSelect-select": { py: 0.5 } }}
                                >
                                  {[...new Set(SLOT_ORDER)]
                                    .filter((x) => ELIGIBLE[x].includes(r.pos) && (x !== "IR" || r.slot === "IR" || isOutStatus(injuryOf(r)?.status)))
                                    .map((x) => (
                                      <MenuItem key={x} value={x}>
                                        {SLOT_LABEL[x] ?? x}
                                      </MenuItem>
                                    ))}
                                </Select>
                                <Button
                                  size="small"
                                  color="error"
                                  disabled={busy || locked}
                                  onClick={() => window.confirm(`Drop ${r.name}? He goes on waivers for 2 days.`) && run("drop", { playerId: r.id })}
                                  sx={{ minWidth: 0 }}
                                >
                                  Drop
                                </Button>
                              </Stack>
                            </TableCell>
                          )}
                        </>
                      ) : (
                        <TableCell colSpan={mine ? 6 : 5} sx={{ color: "text.secondary" }}>
                          (empty)
                        </TableCell>
                      )}
                    </TableRow>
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
        {SECTIONS.map((section) => (
          <Box key={section.label} sx={{ mb: 2 }}>
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "baseline", bgcolor: "action.hover", px: 1.5, py: 0.5, borderRadius: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {section.label}
              </Typography>
              {section.label === "Starters" && (
                <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>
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
                  return (
                    <Stack key={`${slot}-m-empty-${section.label}-${i}`} direction="row" spacing={1.5} sx={{ py: 1.25, px: 1, borderBottom: 1, borderColor: "divider" }}>
                      <Typography variant="body2" color="text.secondary" sx={{ width: 38, fontWeight: 700 }}>
                        {slot}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        (empty)
                      </Typography>
                    </Stack>
                  );
                }
                const locked = lockedOf(r);
                const game = live && live.week === state.week ? live.games[r.team] : undefined;
                const status = game ? gameStatus(game) : live && live.week === state.week ? "Bye" : "";
                const p = pointsOf(r);
                return (
                  <Box key={r.id} sx={{ py: 1, px: 1, borderBottom: 1, borderColor: "divider" }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <Typography variant="body2" color="text.secondary" sx={{ width: 30, fontWeight: 700, flexShrink: 0 }}>
                        {slot}
                      </Typography>
                      <PlayerAvatar p={r} size={40} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
                          <Typography noWrap sx={{ fontWeight: 600, minWidth: 0 }}>
                            <PlayerName p={r} />
                          </Typography>
                          <InjuryTag p={r} />
                          {locked && <LockIcon aria-label="Game started: locked" titleAccess="Game started: locked" sx={{ fontSize: 15, color: "text.secondary", flexShrink: 0 }} />}
                        </Stack>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          {r.pos} · {r.team}
                          {status ? ` · ${status}` : ""}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          Proj {cell(projOf(r))} · Season {cell(statOf(r, "fpts"))}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                        <Typography sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{p === null ? "–" : p.toFixed(2)}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          pts
                        </Typography>
                      </Box>
                    </Stack>
                    {mine && (
                      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", alignItems: "center", mt: 0.75 }}>
                        <Select
                          size="small"
                          value={slotOf(r)}
                          onChange={(e) => move(r, e.target.value)}
                          disabled={state.settings.lineupsLocked || locked}
                          inputProps={{ "aria-label": `Slot for ${r.name}` }}
                          sx={{ minWidth: 110, "& .MuiSelect-select": { py: 0.5 } }}
                        >
                          {[...new Set(SLOT_ORDER)]
                            .filter((x) => ELIGIBLE[x].includes(r.pos) && (x !== "IR" || r.slot === "IR" || isOutStatus(injuryOf(r)?.status)))
                            .map((x) => (
                              <MenuItem key={x} value={x}>
                                {SLOT_LABEL[x] ?? x}
                              </MenuItem>
                            ))}
                        </Select>
                        <Button
                          size="small"
                          color="error"
                          disabled={busy || locked}
                          onClick={() => window.confirm(`Drop ${r.name}? He goes on waivers for 2 days.`) && run("drop", { playerId: r.id })}
                          sx={{ minWidth: 0 }}
                        >
                          Drop
                        </Button>
                      </Stack>
                    )}
                  </Box>
                );
              })}
          </Box>
        ))}
      </Box>

      {mine && !state.settings.lineupsLocked && (
        <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", md: "block" } }}>
          Drag a player onto another spot, the bench or IR (only players listed as Out or on injured reserve), then save. A starter you bench leaves his spot empty. Players whose game has started are locked.
        </Typography>
      )}

      {note && (
        <Typography variant="body2" color="error">
          {note}
        </Typography>
      )}
      {mine && (
        <Stack direction="row" spacing={1}>
          <Button
            variant="contained"
            disabled={!dirty || busy || state.settings.lineupsLocked}
            onClick={() => run("lineup", { slots: team.roster.map((r) => ({ id: r.id, slot: slotOf(r) })) })}
          >
            Save lineup
          </Button>
          <Button disabled={!dirty} onClick={() => setDraft(saved)}>
            Undo
          </Button>
        </Stack>
      )}
    </Stack>
  );
}
