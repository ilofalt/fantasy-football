"use client";

import { useMemo, useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import IconButton from "@mui/material/IconButton";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { isOutStatus, ownerOf } from "@/lib/beta/engine";
import { POSITIONS, ROSTER_SIZE, type BetaPlayer, type Pos } from "@/lib/beta/types";
import { useBeta, useNow } from "./BetaContext";
import { TransactionList } from "./LeaguePanel";
import { yahooActivity } from "@/lib/beta/yahoo";
import { PlayerAvatar, PlayerName } from "./PlayerCard";
import { InjuryTag } from "./PlayerNews";
import PlayerGrid, { useStatValue, type SortDir } from "./PlayerGrid";

const fmtUntil = (ms: number, now: number) => {
  const left = ms - now;
  if (left <= 0) return "clearing now";
  const h = Math.ceil(left / 3_600_000);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`;
};

export function AddDialog({ player, onClose }: { player: BetaPlayer | null; onClose: () => void }) {
  const { me, state, run, busy, lockedOf, injuryOf } = useBeta();
  const now = useNow();
  const [bid, setBid] = useState("0");
  const [dropId, setDropId] = useState("");
  const [toIr, setToIr] = useState(false);
  const team = me && state ? state.teams[me] : null;
  if (!player || !state || !team) return null;
  const waiver = state.onWaivers[player.id];
  const onWaivers = !!waiver && waiver.until > now;
  const full = team.roster.length >= ROSTER_SIZE;
  const canIr = isOutStatus(injuryOf(player)?.status);
  const needDrop = full && !(toIr && canIr);

  const submit = async () => {
    const ok = await run("add", {
      player,
      dropId: dropId || null,
      toIr: toIr && canIr,
      ...(onWaivers ? { bid: Number(bid) } : {}),
    });
    if (ok) onClose();
  };

  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>
        {onWaivers ? "Waiver claim" : "Add"} <PlayerName p={player} />
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography color="text.secondary">
            {player.pos} · {player.team}
            {onWaivers
              ? `. He's on waivers for ${fmtUntil(waiver.until, now)}; the highest FAAB bid wins when it ends, and ties go to whoever is first on the rolling list.`
              : ". He's a free agent, so he joins your team right away."}
          </Typography>
          {onWaivers && (
            <TextField
              label={`FAAB bid ($0 to $${team.faab})`}
              type="number"
              value={bid}
              onChange={(e) => setBid(e.target.value)}
              slotProps={{ htmlInput: { min: 0, max: team.faab, step: 1 } }}
            />
          )}
          <FormControlLabel
            control={<Checkbox checked={toIr && canIr} disabled={!canIr} onChange={(e) => setToIr(e.target.checked)} />}
            label={canIr ? "Put him in my IR spot" : "Put him in my IR spot (only players listed as Out or on injured reserve)"}
          />
          <TextField
            select
            label={needDrop ? "Drop (your roster is full)" : "Drop (optional)"}
            value={dropId}
            onChange={(e) => setDropId(e.target.value)}
            required={needDrop}
          >
            <MenuItem value="">{needDrop ? "Pick a player" : "No one"}</MenuItem>
            {team.roster.map((r) => (
              <MenuItem key={r.id} value={r.id} disabled={!onWaivers && lockedOf(r)}>
                {r.name} ({r.pos} · {r.team}){!onWaivers && lockedOf(r) ? " · game started" : ""}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={busy || (needDrop && !dropId)}>
          {onWaivers ? "Place claim" : "Add player"}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

function PlayerRow({ p, tag, action }: { p: BetaPlayer; tag?: React.ReactNode; action: React.ReactNode }) {
  const { projOf } = useBeta();
  const proj = projOf(p);
  return (
    <Stack component="li" direction="row" spacing={1.5} sx={{ alignItems: "center", py: 1, borderBottom: 1, borderColor: "divider" }}>
      <PlayerAvatar p={p} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600 }}>
            <PlayerName p={p} />
          </Typography>
          <InjuryTag p={p} />
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {p.pos} · {p.team}
          {tag ? <> · {tag}</> : null}
          {proj !== null ? ` · proj ${proj.toFixed(1)}` : ""}
        </Typography>
      </Box>
      {action}
    </Stack>
  );
}

// FLEX is the W/R/T slot: running backs, receivers and tight ends.
const fits = (p: BetaPlayer, want: Pos | "ALL" | "FLEX") => want === "ALL" || (want === "FLEX" ? p.pos === "RB" || p.pos === "WR" || p.pos === "TE" : p.pos === want);

export default function MarketPanels({ mode }: { mode: "players" | "waivers" }) {
  const { me, state, players, poolLoaded, run, busy } = useBeta();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState<Pos | "ALL" | "FLEX">("ALL");
  const [adding, setAdding] = useState<BetaPlayer | null>(null);
  const [show, setShow] = useState<"free" | "wire" | "watch" | "all">("free");
  // Grid sort: any column (see PlayerGrid), highest first; the name sorts A to Z first.
  const [sort, setSort] = useState("proj");
  const [dir, setDir] = useState<SortDir>("desc");
  const [limit, setLimit] = useState(50);
  const { value: statOf, loaded: statsLoaded, season } = useStatValue();
  const onSort = (id: string) => {
    if (id === sort) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(id);
      setDir(id === "name" ? "asc" : "desc");
    }
  };
  // Watch list: kept in this browser, per manager.
  const watchKey = `beta-watch-${me ?? ""}`;
  const [watch, setWatch] = useState<string[]>([]);
  // Load the list when the manager changes (while rendering, not in an effect).
  const [watchFor, setWatchFor] = useState<string | null>(null);
  if (watchFor !== watchKey) {
    setWatchFor(watchKey);
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(watchKey) ?? "[]");
    } catch {}
    setWatch(saved);
  }
  const toggleWatch = (id: string) =>
    setWatch((w) => {
      const next = w.includes(id) ? w.filter((x) => x !== id) : [...w, id];
      try {
        localStorage.setItem(watchKey, JSON.stringify(next));
      } catch {}
      return next;
    });

  const available = useMemo(() => {
    if (!state) return [];
    const q = query.trim().toLowerCase();
    return players
      .filter((p) => {
        const wired = !!state.onWaivers[p.id] && state.onWaivers[p.id].until > now;
        if (show === "all") return true;
        if (show === "watch") return watch.includes(p.id);
        if (ownerOf(state, p.id)) return false;
        return show === "wire" ? wired : true;
      })
      .filter((p) => fits(p, pos))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.team.toLowerCase() === q)
      .sort((a, b) => {
        if (sort === "name") return dir === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        // Players without the stat go to the bottom either way.
        const va = statOf(a, sort);
        const vb = statOf(b, sort);
        const byFpts = (statOf(b, "fpts") ?? -Infinity) - (statOf(a, "fpts") ?? -Infinity) || a.name.localeCompare(b.name);
        if (va === null || vb === null) return va === vb ? byFpts : va === null ? 1 : -1;
        return (dir === "asc" ? va - vb : vb - va) || byFpts;
      });
    // statOf changes when the season stats arrive.
  }, [players, state, query, pos, show, sort, dir, watch, now, statOf]);

  // Dropdown suggestions as you type: names starting with what you typed first
  // (first or last name), then names that merely contain it.
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !state) return [];
    const rank = (p: BetaPlayer) => {
      const n = p.name.toLowerCase();
      if (n.startsWith(q)) return 0;
      if (n.split(" ").some((w) => w.startsWith(q))) return 1;
      return n.includes(q) ? 2 : p.team.toLowerCase() === q ? 3 : 9;
    };
    return players
      .filter((p) => !ownerOf(state, p.id) && (fits(p, pos)) && rank(p) < 9)
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
      .slice(0, 8);
  }, [players, state, query, pos]);

  if (!state || !me) return null;
  const team = state.teams[me];
  const onWire = Object.values(state.onWaivers).filter((w) => w.until > now).sort((a, b) => a.until - b.until);

  if (mode === "players") {
    return (
      <Stack spacing={2}>
        {!poolLoaded || players.length < 40 ? (
          <Typography variant="body2" color="text.secondary">
            The full NFL player list isn&apos;t loaded yet, so only players already in the league show here. The
            commissioner builds it with <code>npm run beta:players</code>.
          </Typography>
        ) : null}
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1, alignItems: "center" }}>
          <Autocomplete
            freeSolo
            autoComplete
            size="small"
            options={suggestions}
            filterOptions={(o) => o}
            getOptionLabel={(o) => (typeof o === "string" ? o : o.name)}
            getOptionKey={(o) => (typeof o === "string" ? o : o.id)}
            inputValue={query}
            onInputChange={(_, v) => setQuery(v)}
            renderOption={({ key, ...props }, o) => (
              <li key={key} {...props}>
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>{o.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {o.pos} · {o.team}
                  </Typography>
                </Box>
              </li>
            )}
            renderInput={(params) => <TextField {...params} label="Search players or team" />}
            sx={{ minWidth: 240 }}
          />
          {(["ALL", ...POSITIONS.flatMap((x) => (x === "TE" ? [x, "FLEX" as const] : [x]))] as const).map((p) => (
            <Chip key={p} label={p === "ALL" ? "All" : p === "FLEX" ? "Flex" : p} color={pos === p ? "primary" : "default"} onClick={() => setPos(p)} />
          ))}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1, alignItems: "center" }}>
          {(
            [
              ["free", "Available"],
              ["wire", "On waivers"],
              ["watch", `Watch list (${watch.length})`],
              ["all", "All players"],
            ] as const
          ).map(([k, l]) => (
            <Chip key={k} size="small" label={l} variant={show === k ? "filled" : "outlined"} color={show === k ? "primary" : "default"} onClick={() => setShow(k)} />
          ))}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {statsLoaded
            ? `${season} season stats from ESPN. FPTS uses the league's scoring. Sort by any stat.`
            : "Loading season stats…"}
        </Typography>
        <PlayerGrid
          rows={available.slice(0, limit)}
          pos={pos}
          sortKey={sort}
          sortDir={dir}
          onSort={onSort}
          value={statOf}
          status={(p) => {
            const w = state.onWaivers[p.id];
            const owner = ownerOf(state, p.id);
            if (owner) return owner === me ? "Your team" : owner;
            return w && w.until > now ? `Waivers · ${fmtUntil(w.until, now)}` : "FA";
          }}
          actions={(p) => {
            const owner = ownerOf(state, p.id);
            const w = state.onWaivers[p.id];
            return (
              <Stack direction="row" sx={{ alignItems: "center" }}>
                <IconButton size="small" aria-label={watch.includes(p.id) ? "Remove from watch list" : "Add to watch list"} onClick={() => toggleWatch(p.id)}>
                  {watch.includes(p.id) ? <StarIcon fontSize="small" color="warning" /> : <StarBorderIcon fontSize="small" />}
                </IconButton>
                {!owner && (
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => setAdding(p)} sx={{ minWidth: 0, px: 1 }}>
                    {w && w.until > now ? "Claim" : "Add"}
                  </Button>
                )}
              </Stack>
            );
          }}
        />
        {available.length > limit && (
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Typography variant="body2" color="text.secondary">
              Showing {limit} of {available.length}.
            </Typography>
            <Button size="small" onClick={() => setLimit((n) => n + 50)}>
              Show 50 more
            </Button>
          </Stack>
        )}
        {available.length === 0 && <Typography color="text.secondary">No players match.</Typography>}
        {adding && <AddDialog key={adding.id} player={adding} onClose={() => setAdding(null)} />}
      </Stack>
    );
  }

  const mine = state.claims.filter((c) => c.manager === me).sort((a, b) => (a.priority ?? a.createdAt) - (b.priority ?? b.createdAt));
  const move = (i: number, d: number) => {
    const ids = mine.map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run("reorder-claims", { ids });
  };
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
          Your claims
        </Typography>
        {mine.length === 0 ? (
          <Typography color="text.secondary">No claims in. Find a player on waivers below or on the Players tab.</Typography>
        ) : (
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {mine.map((c, i) => (
              <PlayerRow
                key={c.id}
                p={c.player}
                tag={
                  <>
                    #{i + 1} · ${c.bid} bid
                    {c.dropId && (
                      <>
                        {" · drops "}
                        {(() => {
                          const d = team.roster.find((r) => r.id === c.dropId);
                          return d ? <PlayerName p={d} /> : "a player";
                        })()}
                      </>
                    )}
                    {c.toIr ? " · to IR" : ""}
                  </>
                }
                action={
                  <Stack direction="row" sx={{ alignItems: "center" }}>
                    <IconButton size="small" aria-label="Move claim up" disabled={busy || i === 0} onClick={() => move(i, -1)}>
                      <KeyboardArrowUpIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" aria-label="Move claim down" disabled={busy || i === mine.length - 1} onClick={() => move(i, 1)}>
                      <KeyboardArrowDownIcon fontSize="small" />
                    </IconButton>
                    <Button size="small" disabled={busy} onClick={() => run("cancel-claim", { claimId: c.id })}>
                      Cancel
                    </Button>
                  </Stack>
                }
              />
            ))}
          </Box>
        )}
        {mine.length > 1 && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Claims are settled in this order. If #1 wins, it’s done before #2 is looked at, so put the claim you care about most (and any that drop the same player) first.
          </Typography>
        )}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Your FAAB: ${team.faab}. Other managers can&apos;t see your bids.
        </Typography>
      </Box>

      <Box>
        <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
          On waivers now
        </Typography>
        {onWire.length === 0 ? (
          <Typography color="text.secondary">Nobody is on waivers.</Typography>
        ) : (
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {onWire.map((w) => (
              <PlayerRow
                key={w.player.id}
                p={w.player}
                tag={`clears in ${fmtUntil(w.until, now)}`}
                action={
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => setAdding(w.player)}>
                    {mine.some((c) => c.player.id === w.player.id) ? "Change claim" : "Claim"}
                  </Button>
                }
              />
            ))}
          </Box>
        )}
      </Box>

      <Box>
        <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
          Recent transactions
        </Typography>
        <TransactionList entries={state.log.filter((l) => (l.kind === "add" || l.kind === "drop" || l.kind === "waiver" || l.kind === "trade") && !l.text.includes("failed")).slice(0, 25)} empty="Nothing yet in the beta." />
        <Typography variant="subtitle2" sx={{ mt: 2 }}>
          Earlier this season (Yahoo)
        </Typography>
        <TransactionList entries={yahooActivity().slice(0, 25)} dateOnly />
      </Box>

      <Box>
        <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
          Waiver order and FAAB
        </Typography>
        <Box component="ol" sx={{ m: 0, pl: 3 }}>
          {state.waiverPriority.map((m) => (
            <li key={m}>
              <Typography sx={{ fontWeight: m === me ? 700 : 400 }}>
                {m} · ${state.teams[m]?.faab ?? 0}
              </Typography>
            </li>
          ))}
        </Box>
      </Box>
      {adding && <AddDialog key={adding.id} player={adding} onClose={() => setAdding(null)} />}
    </Stack>
  );
}
