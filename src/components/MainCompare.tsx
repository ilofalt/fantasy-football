"use client";

import { useEffect, useMemo, useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import PlayerCompare, { MAX_COMPARE, type ComparePlayer } from "./PlayerCompare";
import type { PoolPlayer, SeasonStats } from "@/lib/beta/client";
import { playerKey, yahooTeam } from "@/lib/live/types";
import { useLivePoints } from "@/lib/live/liveStore";
import { currentMatchups } from "@/content/matchups";
import type { RosterPlayer } from "@/lib/matchups/types";

// The league site's player comparison, opened from a player's card: the same side-by-side view as
// the beta's Players tab, for any NFL player. Nothing to do from it here (no adds or trades on the
// league site), it's just for looking. Season stats come from ESPN through /api/stats (public).

let poolOnce: Promise<PoolPlayer[]> | null = null;
let photosOnce: Promise<Record<string, string>> | null = null;
let statsOnce: Promise<SeasonStats | null> | null = null;

async function getJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url);
    return res.ok ? ((await res.json()) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** This week's rostered players: who has each one, and Yahoo's projection for him. */
function rostered(): Map<string, { manager: string; projected: number }> {
  const out = new Map<string, { manager: string; projected: number }>();
  const teams = [...currentMatchups.matchups.flatMap((m) => m.teams), ...(currentMatchups.byes ?? []).map((b) => b.team)];
  for (const t of teams) for (const p of t.players) out.set(playerKey(p.name, p.nflTeam), { manager: t.manager, projected: p.projected });
  return out;
}

export default function MainCompare({ first, onClose }: { first: RosterPlayer; onClose: () => void }) {
  const firstId = playerKey(first.name, first.nflTeam);
  const [ids, setIds] = useState<string[]>([firstId]);
  const [pool, setPool] = useState<PoolPlayer[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [stats, setStats] = useState<SeasonStats | null>(null);
  const [query, setQuery] = useState("");
  const live = useLivePoints();
  const rosters = useMemo(() => rostered(), []);

  useEffect(() => {
    poolOnce ??= getJson<PoolPlayer[]>("/beta/players.json", []);
    photosOnce ??= getJson<Record<string, string>>("/beta/photos.json", {});
    statsOnce ??= getJson<SeasonStats | null>("/api/stats", null).then((s) => {
      if (s && !(s as { unavailable?: boolean }).unavailable) return s;
      // A failed load isn't kept: the next comparison asks again.
      statsOnce = null;
      return null;
    });
    poolOnce.then(setPool);
    photosOnce.then(setPhotos);
    statsOnce.then(setStats);
  }, []);

  // The player whose card this opened from, even if the NFL player list spells him differently.
  const byId = useMemo(() => {
    const m = new Map(pool.map((p) => [p.id, p]));
    if (!m.has(firstId)) m.set(firstId, { id: firstId, name: first.name, pos: first.position as PoolPlayer["pos"], team: yahooTeam(first.nflTeam) });
    return m;
  }, [pool, firstId, first]);
  const column = useMemo(() => new Map((stats?.columns ?? []).map((c, i) => [c, i])), [stats]);
  const photoOf = (p: PoolPlayer) => {
    if (p.pos === "DEF") return `https://a.espncdn.com/i/teamlogos/nfl/500/${(p.team === "WAS" ? "wsh" : p.team).toLowerCase()}.png`;
    return photos[p.id] ?? (p.espn ? `https://a.espncdn.com/i/headshots/nfl/players/full/${p.espn}.png` : undefined);
  };
  const shown: ComparePlayer[] = ids
    .map((id) => byId.get(id))
    .filter((p): p is PoolPlayer => !!p)
    .map((p) => ({ id: p.id, name: p.name, pos: p.pos, team: p.team, photo: photoOf(p), note: rosters.get(p.id)?.manager }));

  const thisWeek = live && live.seasonType === 2 && live.week === currentMatchups.week ? live : null;
  const value = (cp: ComparePlayer, id: string): number | null => {
    const p = byId.get(cp.id);
    if (!p) return null;
    if (id === "proj") return rosters.get(p.id)?.projected ?? null;
    if (id === "wk") {
      const g = thisWeek?.games[p.team];
      if (!g || g.state === "pre") return null;
      return (p.pos === "DEF" ? thisWeek!.defenses[p.team] : thisWeek!.players[p.id])?.points ?? 0;
    }
    if (p.pos === "DEF") {
      const d = stats?.defenses?.[p.team];
      return !d ? null : id === "fpts" ? d.fpts : id === "gamesPlayed" ? d.games : id === "fptsPerGame" ? d.fpts / d.games : null;
    }
    const row = p.espn && stats ? stats.players[p.espn] : undefined;
    if (!row) return null;
    const at = (c: string) => row[column.get(c) ?? -1] ?? null;
    if (id === "fptsPerGame") {
      const gp = at("gamesPlayed");
      const f = at("fpts");
      return gp && f !== null ? f / gp : null;
    }
    return at(id);
  };

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const rank = (p: PoolPlayer) => {
      const n = p.name.toLowerCase();
      return n.startsWith(q) ? 0 : n.split(" ").some((w) => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : 9;
    };
    return pool.filter((p) => !ids.includes(p.id) && rank(p) < 9).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, 8);
  }, [pool, ids, query]);

  return (
    <PlayerCompare
      players={shown}
      value={value}
      onRemove={(id) => setIds((x) => x.filter((y) => y !== id))}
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
            if (p) setIds((x) => (x.includes(p.id) || x.length >= MAX_COMPARE ? x : [...x, p.id]));
            setQuery("");
          }}
          noOptionsText={query ? "No players match" : "Type a name"}
          renderOption={({ key, ...props }, o) => (
            <li key={key} {...props}>
              <Box>
                <Typography sx={{ fontWeight: 600 }}>{o.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {o.pos} · {o.team}
                  {rosters.get(o.id) ? ` · ${rosters.get(o.id)!.manager}` : ""}
                </Typography>
              </Box>
            </li>
          )}
          renderInput={(params) => <TextField {...params} label="Add a player to compare" autoFocus={ids.length < 2} />}
        />
      }
      footer={
        <Typography variant="caption" color="text.secondary">
          Season stats from ESPN in the league&apos;s scoring. Projections are Yahoo&apos;s, for players on a league roster.
          {!stats && pool.length > 0 ? " Season stats are loading or unavailable right now." : ""}
        </Typography>
      }
    />
  );
}
