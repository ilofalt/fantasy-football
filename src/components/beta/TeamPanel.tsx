"use client";

import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { ELIGIBLE, SLOT_LIMITS, SLOT_ORDER, type RosterEntry } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { InjuryTag, NewsButton, injuryLabel } from "./PlayerNews";

const SLOT_LABEL: Record<string, string> = { BN: "Bench", IR: "IR" };
const fmt = (n: number) => n.toFixed(2);

export default function TeamPanel() {
  const { me, state, run, busy, pointsOf, injuryOf } = useBeta();
  const [viewing, setViewing] = useState(me ?? "");
  const team = state?.teams[viewing];
  const mine = viewing === me;
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);

  // Start from the saved lineup whenever the team or the saved roster changes.
  const saved = useMemo(() => Object.fromEntries((team?.roster ?? []).map((r) => [r.id, r.slot])), [team]);
  useEffect(() => {
    setDraft(saved);
    setNote(null);
  }, [saved]);

  if (!state || !team) return null;

  const dirty = team.roster.some((r) => draft[r.id] !== r.slot);
  const slotOf = (r: RosterEntry) => draft[r.id] ?? r.slot;

  // Move a player to a slot; if it's full, the player there trades places with him.
  const move = (r: RosterEntry, to: string) => {
    const from = slotOf(r);
    if (from === to) return;
    const next = { ...draft, [r.id]: to };
    const inTo = team.roster.filter((x) => x.id !== r.id && next[x.id] === to);
    if (inTo.length >= SLOT_LIMITS[to]) {
      const other = inTo[0];
      if (!ELIGIBLE[from].includes(other.pos)) {
        setNote(`${other.name} can't move to ${SLOT_LABEL[from] ?? from}, so he can't swap with ${r.name}.`);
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

  const rows = SLOT_ORDER.flatMap((slot) => {
    const have = team.roster.filter((r) => slotOf(r) === slot);
    const empties = Math.max(0, (slot === "BN" || slot === "IR" ? 0 : SLOT_LIMITS[slot]) - have.length);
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
        {rows.map(({ slot, r }, i) => (
          <Stack
            component="li"
            key={r ? r.id : `${slot}-empty-${i}`}
            direction="row"
            spacing={1.5}
            sx={{ alignItems: "center", py: 1, borderBottom: 1, borderColor: "divider", opacity: slot === "BN" || slot === "IR" ? 0.85 : 1 }}
          >
            <Typography sx={{ width: 52, fontWeight: 700, flexShrink: 0 }} color="text.secondary" variant="body2">
              {slot}
            </Typography>
            {r ? (
              <>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 600 }}>
                      {r.name}
                    </Typography>
                    <InjuryTag p={r} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {r.pos} · {r.team}
                  </Typography>
                </Box>
                <NewsButton p={r} />
                {pointsOf(r) !== null && (
                  <Typography sx={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{fmt(pointsOf(r)!)}</Typography>
                )}
                {mine && (
                  <>
                    <Select
                      size="small"
                      value={slotOf(r)}
                      onChange={(e) => move(r, e.target.value)}
                      disabled={state.settings.lineupsLocked}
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
                      disabled={busy}
                      onClick={() => window.confirm(`Drop ${r.name}? He goes on waivers for 2 days.`) && run("drop", { playerId: r.id })}
                    >
                      Drop
                    </Button>
                  </>
                )}
              </>
            ) : (
              <Typography color="text.secondary" sx={{ flex: 1 }}>
                (empty)
              </Typography>
            )}
          </Stack>
        ))}
      </Box>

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
