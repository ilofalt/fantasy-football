"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { act, fetchBeta, loadInjuries, loadLive, loadPool, nameKey, type Injury, type PoolPlayer } from "@/lib/beta/client";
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
  /** Points this week for a rostered player, or null if his game hasn't started. */
  pointsOf: (p: BetaPlayer) => number | null;
}

const Ctx = createContext<BetaContextValue | null>(null);
export const useBeta = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBeta outside BetaProvider");
  return v;
};

export default function BetaProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const [state, setState] = useState<BetaState | null>(null);
  const [commissioner, setCommissioner] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pool, setPool] = useState<PoolPlayer[]>([]);
  const [poolLoaded, setPoolLoaded] = useState(false);
  const [live, setLive] = useState<LivePoints | null>(null);
  const [injuries, setInjuries] = useState<Record<string, Injury>>({});

  const reload = useCallback(async () => {
    const res = await fetchBeta();
    if (res.error !== undefined) setError(res.error);
    else {
      setState(res.view.state);
      setCommissioner(res.view.commissioner);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setState(null);
      setLoaded(true);
      return;
    }
    reload();
    loadInjuries().then(setInjuries);
    // Waivers and trade reviews settle with time, so refresh now and then.
    const t = setInterval(reload, 60_000);
    return () => clearInterval(t);
  }, [ready, user, reload]);

  useEffect(() => {
    if (!user) return;
    loadPool().then((p) => {
      setPool(p);
      setPoolLoaded(true);
    });
    loadLive().then(setLive);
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

  const value: BetaContextValue = {
    me: user?.manager ?? null,
    commissioner,
    state,
    loaded,
    error,
    busy,
    clearError: () => setError(null),
    run,
    reload,
    players,
    poolLoaded,
    live,
    injuryOf,
    espnIdOf,
    pointsOf,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
