"use client";

import { useMemo, useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import PlayerCompare, { MAX_COMPARE, type ComparePlayer } from "@/components/PlayerCompare";
import { ownerOf, waiverUntil } from "@/lib/beta/engine";
import type { BetaPlayer } from "@/lib/beta/types";
import { useBeta, useNow } from "./BetaContext";
import YahooLock from "./YahooLock";
import { useStatValue } from "./PlayerGrid";

// The Players tab's comparison: tick up to three players (the arrows button on each row), then
// compare them side by side. From the comparison you can add a free agent straight away.

/** The players picked to compare, by id, and the ways to change the list. */
export function useCompareList() {
  const [ids, setIds] = useState<string[]>([]);
  const toggle = (id: string) =>
    setIds((x) => (x.includes(id) ? x.filter((y) => y !== id) : x.length >= MAX_COMPARE ? x : [...x, id]));
  return {
    ids,
    toggle,
    add: (id: string) => setIds((x) => (x.includes(id) || x.length >= MAX_COMPARE ? x : [...x, id])),
    remove: (id: string) => setIds((x) => x.filter((y) => y !== id)),
    clear: () => setIds([]),
  };
}

/** The bar above the grid once anyone's picked: who's in, Compare, and Clear. */
export function CompareBar({
  ids,
  onRemove,
  onOpen,
  onClear,
}: {
  ids: string[];
  onRemove: (id: string) => void;
  onOpen: () => void;
  onClear: () => void;
}) {
  const { players } = useBeta();
  if (ids.length === 0) return null;
  const byId = new Map(players.map((p) => [p.id, p]));
  return (
    <Stack
      direction="row"
      spacing={1}
      data-testid="compare-bar"
      sx={{
        alignItems: "center",
        px: 1,
        py: 0.5,
        border: 1,
        borderColor: "primary.main",
        borderRadius: 1,
        flexWrap: "wrap",
        rowGap: 0.5,
      }}
    >
      <CompareArrowsIcon fontSize="small" color="primary" />
      {ids.map((id) => (
        <Chip key={id} size="small" label={byId.get(id)?.name ?? id} onDelete={() => onRemove(id)} />
      ))}
      <Box sx={{ flex: 1 }} />
      <Button size="small" onClick={onClear} sx={{ minWidth: 0 }}>
        Clear
      </Button>
      <Button size="small" variant="contained" disabled={ids.length < 2} onClick={onOpen}>
        Compare{ids.length < 2 ? " (pick 2+)" : ` ${ids.length}`}
      </Button>
    </Stack>
  );
}

export function BetaCompare({
  ids,
  onAdd,
  onRemove,
  onClose,
  onPickup,
}: {
  ids: string[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
  onPickup: (p: BetaPlayer) => void;
}) {
  const { league, me, state, players, photoOf, lockedOf } = useBeta();
  const { value } = useStatValue();
  const now = useNow();
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const chosen = ids.map((id) => byId.get(id)).filter((p): p is BetaPlayer => !!p);
  const owner = (p: BetaPlayer) => (state ? ownerOf(state, p.id) : null);
  const shown: ComparePlayer[] = chosen.map((p) => {
    const o = owner(p);
    return {
      id: p.id,
      name: p.name,
      pos: p.pos,
      team: p.team,
      photo: photoOf(p),
      note: o ? (o === me ? "Your team" : o) : "FA",
    };
  });
  // Search the whole player list, names starting with what you typed first.
  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const rank = (p: BetaPlayer) => {
      const n = p.name.toLowerCase();
      return n.startsWith(q) ? 0 : n.split(" ").some((w) => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : 9;
    };
    return players
      .filter((p) => !ids.includes(p.id) && rank(p) < 9)
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
      .slice(0, 8);
  }, [players, ids, query]);
  const free = chosen.filter((p) => !owner(p));
  return (
    <PlayerCompare
      players={shown}
      value={(cp, id) => {
        const p = byId.get(cp.id);
        return p ? value(p, id) : null;
      }}
      onRemove={onRemove}
      onClose={onClose}
      picker={
        <Autocomplete
          size="small"
          options={options}
          filterOptions={(o) => o}
          getOptionLabel={(o) => o.name}
          getOptionKey={(o) => o.id}
          inputValue={query}
          onInputChange={(_, v, reason) => setQuery(reason === "reset" ? "" : v)}
          value={null}
          onChange={(_, p) => {
            if (p) onAdd(p.id);
            setQuery("");
          }}
          noOptionsText={query ? "No players match" : "Type a name"}
          renderOption={({ key, ...props }, o) => (
            <li key={key} {...props}>
              <Box>
                <Typography sx={{ fontWeight: 600 }}>{o.name}</Typography>
                <Typography variant="body2" color="textSecondary">
                  {o.pos} · {o.team}
                </Typography>
              </Box>
            </li>
          )}
          renderInput={(params) => <TextField {...params} label="Add a player to compare" />}
        />
      }
      footer={
        free.length > 0 && (
          <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
            {free.map((p) => (
              <YahooLock key={p.id}>
                <Button size="small" variant="outlined" onClick={() => onPickup(p)}>
                  {state && (waiverUntil(state, p, now) !== null || (!league && lockedOf(p))) ? "Claim" : "Add"}{" "}
                  {p.name}
                </Button>
              </YahooLock>
            ))}
          </Stack>
        )
      }
    />
  );
}
