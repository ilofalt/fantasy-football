"use client";

import { useMemo, useState } from "react";
import LockIcon from "@mui/icons-material/Lock";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { BENCH_AND_IR, ELIGIBLE, SLOT_LIMITS, SLOT_ORDER, type RosterEntry } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { PlayerAvatar, PlayerName } from "./PlayerCard";
import { InjuryTag, injuryLabel } from "./PlayerNews";

const SLOT_LABEL: Record<string, string> = { BN: "Bench", IR: "IR" };
const fmt = (n: number) => n.toFixed(2);

export default function TeamPanel() {
  const { me, state, run, busy, pointsOf, projOf, injuryOf, lockedOf } = useBeta();
  const [viewing, setViewing] = useState(me ?? "");
  const team = state?.teams[viewing];
  const mine = viewing === me;
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  // Desktop drag and drop: the player being dragged and the row he is over.
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  // Start from the saved lineup whenever the team or the saved roster changes.
  const saved = useMemo(() => Object.fromEntries((team?.roster ?? []).map((r) => [r.id, r.slot])), [team]);
  const [prevSaved, setPrevSaved] = useState<typeof saved | null>(null);
  if (saved !== prevSaved) {
    setPrevSaved(saved);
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
    const next = { ...draft, [r.id]: to };
    const others = team.roster.filter((x) => x.id !== r.id);
    const inTo = others.filter((x) => next[x.id] === to);
    const parking = to === "BN" || to === "IR";
    const parked = others.filter((x) => next[x.id] === "BN" || next[x.id] === "IR").length;
    if (inTo.length >= SLOT_LIMITS[to] || (parking && parked >= BENCH_AND_IR)) {
      const other = inTo.find((x) => ELIGIBLE[from].includes(x.pos) && !lockedOf(x));
      if (!other) {
        setNote(inTo.some(lockedOf) && inTo.every((x) => lockedOf(x) || !ELIGIBLE[from].includes(x.pos)) ? `${SLOT_LABEL[to] ?? to} is held by a player whose game has started.` : parking ? "Your bench and IR are full. Drop someone first." : `Nobody in ${SLOT_LABEL[to] ?? to} can take ${SLOT_LABEL[from] ?? from}, so ${r.name} can't swap in.`);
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

  const rows = SLOT_ORDER.flatMap((slot) => {
    const have = team.roster.filter((r) => slotOf(r) === slot);
    // Show the bench's 5 spots and the IR spot even when open, so there's somewhere to drop a player.
    const empties = Math.max(0, (slot === "BN" ? 5 : SLOT_LIMITS[slot]) - have.length);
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
        {anyProj && <Chip variant="outlined" label={`Projected ${fmt(proj)}`} />}
        {state.settings.lineupsLocked && <Chip color="warning" label="Lineups locked" />}
      </Stack>

      {hurt.length > 0 && (
        <Typography variant="body2" color="warning.main">
          {mine ? "Check your lineup: " : `${viewing} has `}
          {hurt.map((r) => `${r.name} (${injuryLabel(r, injuryOf)})`).join(", ")}
          {mine ? " in your starting lineup." : " hurt in the starting lineup."}
        </Typography>
      )}

      {!mine && (
        <Typography variant="body2" color="text.secondary">
          You&apos;re looking at {viewing}&apos;s team. Only {viewing} can change it.
        </Typography>
      )}

      <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
        {rows.map(({ slot, r }, i) => {
          const key = r ? r.id : `${slot}-empty-${i}`;
          const dragging = dragId ? team.roster.find((x) => x.id === dragId) : undefined;
          const locked = !!r && lockedOf(r);
          const canDrop =
            mine && !state.settings.lineupsLocked && !!dragging && ELIGIBLE[slot].includes(dragging.pos) && dragging.id !== r?.id && !locked;
          return (
          <Stack
            component="li"
            key={key}
            direction="row"
            spacing={0}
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
            onDragLeave={() => over === key && setOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              if (dragging && canDrop) move(dragging, slot);
              setDragId(null);
              setOver(null);
            }}
            sx={{
              alignItems: "center",
              flexWrap: "wrap",
              columnGap: 1,
              rowGap: 0.5,
              py: 1,
              px: 0.5,
              borderBottom: 1,
              borderColor: "divider",
              opacity: dragId === r?.id ? 0.4 : slot === "BN" || slot === "IR" ? 0.85 : 1,
              cursor: mine && r && !locked && !state.settings.lineupsLocked ? "grab" : undefined,
              bgcolor: over === key ? "action.selected" : canDrop ? "action.hover" : undefined,
              outline: over === key ? "2px dashed" : undefined,
              outlineColor: "primary.main",
              outlineOffset: -2,
            }}
          >
            {/* The player: slot, picture, name and points. On a phone the controls drop to a row below. */}
            <Stack direction="row" sx={{ alignItems: "center", columnGap: { xs: 1, md: 1.5 }, flex: "1 1 220px", minWidth: 0 }}>
            <Typography sx={{ width: { xs: 38, md: 52 }, fontWeight: 700, flexShrink: 0 }} color="text.secondary" variant="body2">
              {slot}
            </Typography>
            {r ? (
              <>
                <PlayerAvatar p={r} size={36} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 600, minWidth: 0, flex: "0 1 auto" }}>
                      <PlayerName p={r} />
                    </Typography>
                    <Box sx={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 0.5 }}>
                      <InjuryTag p={r} />
                      {locked && <LockIcon aria-label="Game started: locked" titleAccess="Game started: locked" sx={{ fontSize: 16, color: "text.secondary", flexShrink: 0 }} />}
                    </Box>
                  </Stack>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {r.pos} · {r.team}
                  </Typography>
                </Box>
                {pointsOf(r) !== null ? (
                  <Typography sx={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{fmt(pointsOf(r)!)}</Typography>
                ) : (
                  projOf(r) !== null && (
                    <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
                      proj {fmt(projOf(r)!)}
                    </Typography>
                  )
                )}
              </>
            ) : (
              <Typography color="text.secondary" sx={{ flex: 1 }}>
                (empty)
              </Typography>
            )}
            </Stack>
            {r && (
              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", flex: "0 0 auto", ml: { xs: "46px", md: 0 }, minHeight: 0 }}>
                {mine && (
                  <>
                    <Select
                      size="small"
                      value={slotOf(r)}
                      onChange={(e) => move(r, e.target.value)}
                      disabled={state.settings.lineupsLocked || locked}
                      inputProps={{ "aria-label": `Slot for ${r.name}` }}
                    >
                      {[...new Set(SLOT_ORDER)]
                        .filter((s) => ELIGIBLE[s].includes(r.pos))
                        .map((s) => (
                          <MenuItem key={s} value={s}>
                            {SLOT_LABEL[s] ?? s}
                          </MenuItem>
                        ))}
                    </Select>
                    <Button
                      size="small"
                      color="error"
                      disabled={busy || locked}
                      onClick={() => window.confirm(`Drop ${r.name}? He goes on waivers for 2 days.`) && run("drop", { playerId: r.id })}
                    >
                      Drop
                    </Button>
                  </>
                )}
              </Stack>
            )}
          </Stack>
          );
        })}
      </Box>

      {mine && !state.settings.lineupsLocked && (
        <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", md: "block" } }}>
          Drag a player onto another spot, the bench or IR, then save. A starter you bench leaves his spot empty. Players whose game has started are locked.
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
