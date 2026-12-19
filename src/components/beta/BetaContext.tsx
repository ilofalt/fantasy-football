"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { act, fetchBeta, loadInjuries, loadLive, loadPhotos, loadPool, loadProjections, nameKey, type Injury, type PoolPlayer } from "@/lib/beta/client";
import type { BetaPlayer, BetaState, RosterEntry } from "@/lib/beta/types";
import { playerKey, type LivePoints } from "@/lib/live/types";

interface BetaContextValue {
  /** Logged-in manager and whether they're the commissioner. */
  me: string | null;
  commissioner: boolean;
  /** Null until the commissioner starts the beta. */
  state: BetaState | null;
  loaded: boolean;
  error: string | null;
  busy: boolean;
  clearError: () => void;
  /** Runs a change. Returns true if it worked; otherwise `error` says why. */
  run: (action: string, body?: Record<string, unknown>) => Promise<boolean>;
  reload: () => Promise<void>;
  /** NFL players the page knows about (the pool file, plus everyone already on a team or on waivers). */
  players: PoolPlayer[];
  poolLoaded: boolean;
  live: LivePoints | null;
  /** His injury status from ESPN, or null if he isn't on the report. */
  injuryOf: (p: BetaPlayer) => Injury | null;
  /** ESPN's id for him (from the player list), used to look up news. */
  espnIdOf: (p: BetaPlayer) => string | null;
  /** A picture for him: the main site's photo if it has one, else ESPN's headshot. */
  photoOf: (p: BetaPlayer) => string | undefined;
  /** His projected points for the current week, or null when there is no projection for him. */
  projOf: (p: BetaPlayer) => number | null;
  /** Points this week for a rostered player, or null if his game hasn't started. */
  pointsOf: (p: BetaPlayer) => number | null;
  /** True once his NFL game has kicked off this week: he's locked in his slot and can't be dropped. */
  lockedOf: (p: BetaPlayer) => boolean;
}

const Ctx = createContext<BetaContextValue | null>(null);
export const useBeta = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBeta outside BetaProvider");
  return v;
};

// A clock for render code (waiver countdowns, the trade deadline): it ticks every 30 seconds, so
// components stay pure instead of calling Date.now() while rendering.
let nowSnap = 0;
const subscribeNow = (onChange: () => void) => {
  const t = setInterval(() => {
    nowSnap = Date.now();
    onChange();
  }, 30_000);
  return () => clearInterval(t);
};
const readNow = () => nowSnap || (nowSnap = Date.now());
export const useNow = () => useSyncExternalStore(subscribeNow, readNow, () => 0);

export default function BetaProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const [state, setState] = useState<BetaState | null>(null);
  const [commissioner, setCommissioner] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pool, setPool] = useState<PoolPlayer[]>([]);
  const [poolLoaded, setPoolLoaded] = useState(false);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [projections, setProjections] = useState<{ week: number; players: Record<string, number> } | null>(null);
  const [live, setLive] = useState<LivePoints | null>(null);
  const [injuries, setInjuries] = useState<Record<string, Injury>>({});

  const apply = useCallback((res: Awaited<ReturnType<typeof fetchBeta>>) => {
    if (res.error !== undefined) setError(res.error);
    else {
      setState(res.view.state);
      setCommissioner(res.view.commissioner);
    }
    setLoaded(true);
  }, []);
  const reload = useCallback(() => fetchBeta().then(apply), [apply]);

  useEffect(() => {
    if (!ready) return;
    if (!user) return;
    fetchBeta().then(apply);
    loadInjuries().then(setInjuries);
    // Waivers and trade reviews settle with time, so refresh now and then.
    const t = setInterval(reload, 60_000);
    return () => clearInterval(t);
  }, [ready, user, apply, reload]);

  useEffect(() => {
    if (!user) return;
    loadPhotos().then(setPhotos);
    loadProjections().then(setProjections);
    loadPool().then((p) => {
      setPool(p);
      setPoolLoaded(true);
    });
    loadLive().then(setLive);
    // Live points and kickoffs (which lock players) change through game day.
    const t = setInterval(() => loadLive().then(setLive), 60_000);
    return () => clearInterval(t);
  }, [user]);

  const run = useCallback(
    async (action: string, body: Record<string, unknown> = {}) => {
      setBusy(true);
      setError(null);
      const res = await act(action, body);
      setBusy(false);
      if (res.error !== undefined) {
        setError(res.error);
        return false;
      }
      setState(res.view.state);
      setCommissioner(res.view.commissioner);
      return true;
    },
    []
  );

  const players = useMemo(() => {
    const byId = new Map<string, PoolPlayer>();
    for (const p of pool) byId.set(p.id, p);
    if (state) {
      for (const t of Object.values(state.teams)) for (const r of t.roster as RosterEntry[]) byId.set(r.id, { id: r.id, name: r.name, pos: r.pos, team: r.team });
      for (const w of Object.values(state.onWaivers)) byId.set(w.player.id, w.player);
    }
    return [...byId.values()];
  }, [pool, state]);

  const espnIds = useMemo(() => new Map(pool.filter((p) => p.espn).map((p) => [p.id, p.espn!])), [pool]);
  const injuryOf = useCallback((p: BetaPlayer) => (p.pos === "DEF" ? null : (injuries[nameKey(p.name)] ?? null)), [injuries]);
  const espnIdOf = useCallback((p: BetaPlayer) => espnIds.get(p.id) ?? null, [espnIds]);
  const projOf = useCallback(
    (p: BetaPlayer): number | null => {
      if (!projections || !state || projections.week !== state.week) return null;
      return projections.players[p.id] ?? null;
    },
    [projections, state]
  );
  const photoOf = useCallback(
    (p: BetaPlayer) => {
      if (p.pos === "DEF") return `https://a.espncdn.com/i/teamlogos/nfl/500/${(p.team === "WAS" ? "wsh" : p.team).toLowerCase()}.png`;
      if (photos[p.id]) return photos[p.id];
      const espn = espnIds.get(p.id);
      return espn ? `https://a.espncdn.com/i/headshots/nfl/players/full/${espn}.png` : undefined;
    },
    [photos, espnIds]
  );

  const pointsOf = useCallback(
    (p: BetaPlayer): number | null => {
      if (!live || !state || live.seasonType !== 2 || live.week !== state.week) return null;
      const game = live.games[p.team];
      if (!game || game.state === "pre") return null;
      const entry = p.pos === "DEF" ? live.defenses[p.team] : live.players[playerKey(p.name, p.team)];
      return entry?.points ?? 0;
    },
    [live, state]
  );

  const lockedOf = useCallback(
    (p: BetaPlayer) => {
      if (!live || !state || live.seasonType !== 2 || live.week !== state.week) return false;
      const game = live.games[p.team];
      return !!game && game.state !== "pre";
    },
    [live, state]
  );

  const value: BetaContextValue = {
    me: user?.manager ?? null,
    commissioner,
    // Signed out: no league to show, and nothing left to load.
    state: user ? state : null,
    loaded: loaded || (ready && !user),
    error,
    busy,
    clearError: () => setError(null),
    run,
    reload,
    players,
    poolLoaded,
    live,
    lockedOf,
    injuryOf,
    espnIdOf,
    photoOf,
    projOf,
    pointsOf,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
