"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { act, fetchBeta, loadInjuries, loadLive, loadNflSchedule, loadPhotos, loadPool, loadProjections, nameKey, type Injury, type NflGame, type PoolPlayer } from "@/lib/beta/client";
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
  /** An NFL team's game this week (opponent, kickoff, status); "bye" if it has none; null if not known yet. */
  gameOf: (team: string) => NflGame | "bye" | null;
}

const Ctx = createContext<BetaContextValue | null>(null);
export const useBeta = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBeta outside BetaProvider");
  return v;
};

// A clock for render code (waiver countdowns, the trade deadline): it ticks every 30 seconds, so
// components stay pure instead of calling Date.now() while rendering.
/** The old value when the new one has the same content, so React skips a re-render. */
function keepIfSame<T>(old: T, next: T): T {
  return JSON.stringify(old) === JSON.stringify(next) ? old : next;
}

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
  // Stable, so a dialog can clear old errors once when it opens (DialogError) without wiping new ones.
  const clearError = useCallback(() => setError(null), []);
  const [busy, setBusy] = useState(false);
  const [pool, setPool] = useState<PoolPlayer[]>([]);
  const [poolLoaded, setPoolLoaded] = useState(false);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [projections, setProjections] = useState<{ week: number; players: Record<string, number> } | null>(null);
  const [live, setLive] = useState<LivePoints | null>(null);
  const [injuries, setInjuries] = useState<Record<string, Injury>>({});
  const [nfl, setNfl] = useState<Awaited<ReturnType<typeof loadNflSchedule>>>(null);

  // The newest league version this page has shown. Responses can arrive out of order (a background
  // check that started before your own change finishes after it), so an older one is ignored.
  const version = useRef(-1);
  const apply = useCallback((res: Awaited<ReturnType<typeof fetchBeta>>, quiet = false) => {
    if (res.error !== undefined) {
      // A background check that hits a network blip shouldn't pop an error; the next one will retry.
      if (!quiet) setError(res.error);
    } else if (res.view.version > version.current || (!quiet && res.view.version === version.current)) {
      version.current = res.view.version;
      setState(res.view.state);
      setCommissioner(res.view.commissioner);
    }
    setLoaded(true);
  }, []);
  const reload = useCallback(() => fetchBeta().then((res) => apply(res)), [apply]);

  // Nothing here checks on a timer. The page keeps a WebSocket open (/ws), and the server sends a
  // short note only when something actually happened: a trade, claim, drop or lineup was saved,
  // something came due (waivers clearing, a trade review ending), the injury report changed, or live
  // scores moved. The page then reloads just that piece, and only re-renders if it really differs.
  useEffect(() => {
    if (!ready || !user) return;
    const loadLeague = () => fetchBeta().then((res) => apply(res, true));
    const loadInj = () => loadInjuries().then((i) => Object.keys(i).length > 0 && setInjuries((old) => keepIfSame(old, i)));
    const loadScores = () => loadLive().then((l) => setLive((old) => keepIfSame(old, l)));
    const catchUp = () => Promise.all([loadLeague(), loadInj(), loadScores()]);

    fetchBeta().then((res) => apply(res));
    loadInj();
    loadScores();

    // The local test servers have no WebSocket endpoint; there the page catches up when you come back to it.
    const pushable = !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    let ws: WebSocket | null = null;
    let stopped = false;
    let retries = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let hiddenAt = 0;

    const connect = () => {
      if (stopped || ws || !pushable) return;
      const sock = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
      ws = sock;
      let opened = false;
      sock.onopen = () => {
        opened = true;
        // Anything that happened while there was no connection (a reconnect, a phone waking up).
        if (retries > 0 || hiddenAt) catchUp();
        retries = 0;
      };
      sock.onmessage = (e) => {
        let msg: { type?: string; version?: number };
        try {
          msg = JSON.parse(String(e.data));
        } catch {
          return;
        }
        if (msg.type === "beta" && (msg.version ?? Infinity) > version.current) loadLeague();
        else if (msg.type === "injuries") loadInj();
        else if (msg.type === "live") loadScores();
      };
      sock.onclose = () => {
        if (ws === sock) ws = null;
        if (stopped) return;
        if (!opened) retries++;
        else retries = 1; // dropped after working: reconnect soon and catch up
        // Off screen, it reconnects when you come back instead.
        if (document.visibilityState === "visible") retry = setTimeout(connect, Math.min(30_000, 1_000 * 2 ** (retries - 1)));
      };
    };
    connect();

    // API Gateway closes a connection after 10 quiet minutes; a tiny ping keeps it open.
    const ping = setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send('{"action":"ping"}'), 9 * 60_000);

    const onVisibility = () => {
      if (document.visibilityState !== "visible") {
        hiddenAt = Date.now();
        return;
      }
      clearTimeout(retry);
      if (ws && ws.readyState <= WebSocket.OPEN) {
        // A phone that slept for a while may have a connection that died quietly.
        if (hiddenAt && Date.now() - hiddenAt > 60_000) catchUp();
      } else if (pushable) connect();
      else catchUp();
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearInterval(ping);
      document.removeEventListener("visibilitychange", onVisibility);
      ws?.close();
    };
  }, [ready, user, apply]);

  useEffect(() => {
    if (!user) return;
    loadPhotos().then(setPhotos);
    loadProjections().then(setProjections);
    loadPool().then((p) => {
      setPool(p);
      setPoolLoaded(true);
    });
  }, [user]);

  // The season's NFL schedule: opponents and kickoffs.
  useEffect(() => {
    if (!user) return;
    loadNflSchedule().then(setNfl);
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
      version.current = Math.max(version.current, res.view.version);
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
  // Active, healthy and probable players have no injury to show.
  const injuryOf = useCallback(
    (p: BetaPlayer) => {
      const i = p.pos === "DEF" ? null : (injuries[nameKey(p.name)] ?? null);
      return i && !/^(active|healthy|probable)$/i.test(i.status.trim()) ? i : null;
    },
    [injuries]
  );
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

  const gameOf = useCallback(
    (team: string): NflGame | "bye" | null => {
      const week = nfl && state && nfl.season === state.season ? nfl.weeks[String(state.week)] : undefined;
      if (!week) return null;
      const g = week[team];
      if (!g) return "bye";
      // On game days the live file (written every minute) has the status and any moved kickoff.
      const l = live && state && live.seasonType === 2 && live.week === state.week ? live.games[team] : undefined;
      return l ? { ...g, state: l.state, detail: l.detail, start: l.start ?? g.start } : g;
    },
    [nfl, live, state]
  );

  const value: BetaContextValue = {
    me: user?.manager ?? null,
    commissioner,
    // Signed out: no league to show, and nothing left to load.
    state: user ? state : null,
    loaded: loaded || (ready && !user),
    error,
    busy,
    clearError,
    run,
    reload,
    players,
    poolLoaded,
    live,
    lockedOf,
    gameOf,
    injuryOf,
    espnIdOf,
    photoOf,
    projOf,
    pointsOf,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
