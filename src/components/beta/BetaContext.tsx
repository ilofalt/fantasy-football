"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/AuthProvider";
import { usePrefs } from "@/components/PrefsProvider";
import {
  act,
  fetchBeta,
  loadChat,
  loadChatArchive,
  removeChat,
  reactToChat,
  sendChat,
  loadInjuries,
  loadLive,
  loadNflSchedule,
  loadPhotos,
  loadPool,
  loadProjections,
  loadEspnProjections,
  nameKey,
  type Injury,
  type NflGame,
  type PoolPlayer,
} from "@/lib/beta/client";
import { eliminated, liveNow, onBye, rulesOf } from "@/lib/beta/rules";
import type { ChatMessage, ChatTargetInput } from "@/lib/beta/chat";
import type { BetaPlayer, BetaState, RosterEntry } from "@/lib/beta/types";
import { playerKey, type LivePoints } from "@/lib/live/types";
import { keepLast } from "@/lib/live/keep";
import { COMMISSIONER } from "@/content/managers";
import type { BetaBracketData } from "./useBrackets";

/** The real Yahoo league, for the league site (see LeagueSource). The beta has none and runs its own. */
export interface LeagueData {
  state: BetaState;
  live: LivePoints | null;
  /** Points so far and Yahoo's projections for everyone on a roster, by player id. */
  points: Map<string, number>;
  projected: Map<string, number>;
  /** How current the lineups are, e.g. "Yahoo lineups as of Dec 20." */
  lineups: string;
  brackets: BetaBracketData;
}

interface BetaContextValue {
  /** Set on the league site: these pages are showing the Yahoo league, read-only. Null in the beta. */
  league: LeagueData | null;
  /** This is Second Season (/ss.html): the beta's pages over its own league and chat. */
  second: boolean;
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
  /** The injury report has loaded (without it, nobody is called healthy). */
  injuriesLoaded: boolean;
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
  /** An NFL team's game this week (opponent, kickoff, status); "bye" if it has none, "out" if it's out of the
   * playoffs (Second Season); null if not known yet. */
  /** Second Season: "tbd" while a playoff team's game in the round isn't set yet. */
  gameOf: (team: string) => NflGame | "bye" | "out" | "tbd" | null;
  /** The league chat, oldest first (reactions to trades, moves and lineups are messages too). */
  chat: ChatMessage[];
  chatLoaded: boolean;
  /** How many older messages each season's archive holds ({ "2026": 140 }). */
  chatArchived: Record<string, number>;
  /** One season's archived messages, oldest first (null if they couldn't load). */
  loadChatArchive: (season: number) => Promise<ChatMessage[] | null>;
  /** Posts a message or a reaction. Returns an error to show, or null when it posted. */
  postChat: (body: { text?: string; reaction?: string; target?: ChatTargetInput }) => Promise<string | null>;
  deleteChat: (id: string) => Promise<string | null>;
  /** Puts your quick reaction on a message, or takes it back if it's already there. */
  reactChat: (id: string, reaction: string) => Promise<string | null>;
  /** Messages from others since you last had the chat open, or last posted or reacted yourself. */
  unreadChat: number;
  /** Marks everything in the chat as read (the chat page calls this while it's open). */
  markChatRead: () => void;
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

export default function BetaProvider({
  children,
  league = null,
  second = false,
}: {
  children: ReactNode;
  league?: LeagueData | null;
  second?: boolean;
}) {
  const { user, ready } = useAuth();
  const yahoo = league !== null;
  const api = second ? "ss" : "beta";
  const [betaState, setState] = useState<BetaState | null>(null);
  const state = league ? league.state : betaState;
  const [betaCommissioner, setCommissioner] = useState(false);
  const commissioner = yahoo ? user?.manager === COMMISSIONER : betaCommissioner;
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Stable, so a dialog can clear old errors once when it opens (DialogError) without wiping new ones.
  const clearError = useCallback(() => setError(null), []);
  const [busy, setBusy] = useState(false);
  const [pool, setPool] = useState<PoolPlayer[]>([]);
  const [poolLoaded, setPoolLoaded] = useState(false);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [projections, setProjections] = useState<{ week: number; players: Record<string, number> } | null>(null);
  const [espnProj, setEspnProj] = useState<Awaited<ReturnType<typeof loadEspnProjections>>>(null);
  const [betaLive, setLive] = useState<LivePoints | null>(null);
  const live = league ? league.live : betaLive;
  const [injuries, setInjuries] = useState<Record<string, Injury>>({});
  const [nfl, setNfl] = useState<Awaited<ReturnType<typeof loadNflSchedule>>>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatLoaded, setChatLoaded] = useState(false);
  const [chatArchived, setChatArchived] = useState<Record<string, number>>({});
  // When you last had the chat open, saved with your settings so it follows you between devices.
  const { prefs, save: savePrefs } = usePrefs();
  const chatReadAt = prefs.chatRead?.[api] ?? 0;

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
  const reload = useCallback(() => fetchBeta(api).then((res) => apply(res)), [apply, api]);

  // Nothing here checks on a timer. The page keeps a WebSocket open (/ws), and the server sends a
  // short note only when something actually happened: a trade, claim, drop or lineup was saved,
  // something came due (waivers clearing, a trade review ending), the injury report changed, or live
  // scores moved. The page then reloads just that piece, and only re-renders if it really differs.
  useEffect(() => {
    if (!ready || !user) return;
    // The league site has the league and its live points already (LeagueSource); only the rest is loaded here.
    const loadLeague = () => (yahoo ? Promise.resolve() : fetchBeta(api).then((res) => apply(res, true)));
    const loadInj = () =>
      loadInjuries().then((i) => Object.keys(i).length > 0 && setInjuries((old) => keepIfSame(old, i)));
    // Points never drop off: anyone ESPN skipped this minute keeps his last points (same week only).
    const loadScores = () =>
      yahoo ? Promise.resolve() : loadLive().then((l) => setLive((old) => keepIfSame(old, keepLast(old, l))));
    const loadMessages = () =>
      loadChat(api).then((res) => {
        if (res.messages) {
          setChat((old) => keepIfSame(old, res.messages));
          setChatArchived((old) => keepIfSame(old, res.archived));
        }
        setChatLoaded(true);
      });
    const catchUp = () => Promise.all([loadLeague(), loadInj(), loadScores(), loadMessages()]);

    if (!yahoo) fetchBeta(api).then((res) => apply(res));
    loadInj();
    loadScores();
    loadMessages();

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
        if (msg.type === api && (msg.version ?? Infinity) > version.current) loadLeague();
        else if (msg.type === "injuries") loadInj();
        else if (msg.type === "live") loadScores();
        else if (msg.type === (second ? "ss-chat" : "chat")) loadMessages();
      };
      sock.onclose = () => {
        if (ws === sock) ws = null;
        if (stopped) return;
        if (!opened) retries++;
        else retries = 1; // dropped after working: reconnect soon and catch up
        // Off screen, it reconnects when you come back instead.
        if (document.visibilityState === "visible")
          retry = setTimeout(connect, Math.min(30_000, 1_000 * 2 ** (retries - 1)));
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
  }, [ready, user, apply, yahoo, api, second]);

  // The league site is open to everyone; the beta is for logged-in managers.
  const viewing = !!user || yahoo;
  useEffect(() => {
    if (!viewing) return;
    loadPhotos().then(setPhotos);
    loadProjections().then(setProjections);
    loadPool().then((p) => {
      setPool(p);
      setPoolLoaded(true);
    });
  }, [viewing]);

  // ESPN's projections for the beta's week, loaded again when the week moves on.
  const week = state?.week;
  useEffect(() => {
    if (!user || week === undefined) return;
    loadEspnProjections(api).then(setEspnProj);
  }, [user, week, api]);

  // The season's NFL schedule: opponents and kickoffs.
  useEffect(() => {
    if (!viewing) return;
    loadNflSchedule().then(setNfl);
  }, [viewing]);

  const run = useCallback(
    async (action: string, body: Record<string, unknown> = {}) => {
      // Every control that changes the league is greyed out there (YahooLock); this is the backstop.
      if (yahoo) return false;
      setBusy(true);
      setError(null);
      const res = await act(action, body, api);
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
    [yahoo, api],
  );

  const postChat = useCallback(
    async (body: { text?: string; reaction?: string; target?: ChatTargetInput }) => {
      const res = await sendChat(body, api);
      if (res.error !== undefined) return res.error;
      setChat(res.messages);
      setChatArchived((old) => keepIfSame(old, res.archived));
      return null;
    },
    [api],
  );
  const deleteChat = useCallback(
    async (id: string) => {
      const res = await removeChat(id, api);
      if (res.error !== undefined) return res.error;
      setChat(res.messages);
      return null;
    },
    [api],
  );
  const reactChat = useCallback(
    async (id: string, reaction: string) => {
      const res = await reactToChat(id, reaction, api);
      if (res.error !== undefined) return res.error;
      setChat(res.messages);
      return null;
    },
    [api],
  );
  const loadArchive = useCallback((season: number) => loadChatArchive(season, api), [api]);
  const me = user?.manager ?? null;
  // Your own posts and reactions are never new to you, and neither is anything from before them: you'd
  // seen the chat by then, even if it was on another device.
  const unreadChat = useMemo(() => {
    const seenTo = chat.reduce(
      (at, m) => (me && (m.manager === me || m.reactions?.[me]) ? Math.max(at, m.at) : at),
      chatReadAt,
    );
    return chat.filter((m) => m.at > seenTo && m.manager !== me).length;
  }, [chat, chatReadAt, me]);
  const lastChatAt = chat.length ? chat[chat.length - 1].at : 0;
  const markChatRead = useCallback(() => {
    if (!lastChatAt || lastChatAt <= chatReadAt) return;
    savePrefs({ chatRead: { [api]: lastChatAt } });
  }, [lastChatAt, chatReadAt, savePrefs, api]);

  const players = useMemo(() => {
    const byId = new Map<string, PoolPlayer>();
    const rostered = new Set<string>();
    for (const p of pool) byId.set(p.id, p);
    if (state) {
      for (const t of Object.values(state.teams))
        for (const r of t.roster as RosterEntry[]) {
          byId.set(r.id, { id: r.id, name: r.name, pos: r.pos, team: r.team });
          rostered.add(r.id);
        }
      for (const w of Object.values(state.onWaivers)) byId.set(w.player.id, w.player);
    }
    // Second Season has no kickers or defenses, and nobody whose team is out unless he's on a team (where he
    // shows as eliminated): never a free agent or on waivers.
    if (state?.ss)
      return [...byId.values()].filter(
        (p) => rulesOf(state).positions.includes(p.pos) && (!eliminated(state, p) || rostered.has(p.id)),
      );
    return [...byId.values()];
  }, [pool, state]);

  const espnIds = useMemo(() => new Map(pool.filter((p) => p.espn).map((p) => [p.id, p.espn!])), [pool]);
  // Active, healthy and probable players have no injury to show.
  const injuryOf = useCallback(
    (p: BetaPlayer) => {
      const i = p.pos === "DEF" ? null : (injuries[nameKey(p.name)] ?? null);
      return i && !/^(active|healthy|probable)$/i.test(i.status.trim()) ? i : null;
    },
    [injuries],
  );
  const espnIdOf = useCallback((p: BetaPlayer) => espnIds.get(p.id) ?? null, [espnIds]);
  // ESPN's projection (in the league's scoring) for everyone, free agents included; Yahoo's file only
  // when ESPN has nothing for him. ESPN leaves out players it doesn't expect to play (deep backups,
  // injured reserve), so once its projections are in, anyone still missing is projected 0.
  const projOf = useCallback(
    (p: BetaPlayer): number | null => {
      if (!state) return null;
      // On the league site, Yahoo's projection for anyone on a roster, as on Yahoo's matchup page.
      const real = league?.projected.get(p.id);
      if (real !== undefined) return real;
      const espn =
        espnProj && espnProj.week === state.week && Object.keys(espnProj.players).length > 0 ? espnProj : null;
      if (espn) {
        const espnId = espnIds.get(p.id);
        const v = p.pos === "DEF" ? espn.defenses[p.team] : espnId ? espn.players[espnId] : undefined;
        if (v !== undefined) return v;
      }
      const yahoo = projections && projections.week === state.week ? projections.players[p.id] : undefined;
      if (yahoo !== undefined) return yahoo;
      return espn ? 0 : null;
    },
    [espnProj, espnIds, projections, state, league],
  );
  const photoOf = useCallback(
    (p: BetaPlayer) => {
      if (p.pos === "DEF")
        return `https://a.espncdn.com/i/teamlogos/nfl/500/${(p.team === "WAS" ? "wsh" : p.team).toLowerCase()}.png`;
      if (photos[p.id]) return photos[p.id];
      const espn = espnIds.get(p.id);
      return espn ? `https://a.espncdn.com/i/headshots/nfl/players/full/${espn}.png` : undefined;
    },
    [photos, espnIds],
  );

  const pointsOf = useCallback(
    (p: BetaPlayer): number | null => {
      // The league site's points for a rostered player: ESPN's while games are on, then Yahoo's final ones.
      const real = league?.points.get(p.id);
      if (real !== undefined) return real;
      if (!live || !state || !liveNow(state, live)) return null;
      const game = live.games[p.team];
      if (!game || game.state === "pre") return null;
      const entry = p.pos === "DEF" ? live.defenses[p.team] : live.players[playerKey(p.name, p.team)];
      return entry?.points ?? 0;
    },
    [live, state, league],
  );

  const lockedOf = useCallback(
    (p: BetaPlayer) => {
      if (!live || !state || !liveNow(state, live)) return false;
      const game = live.games[p.team];
      return !!game && game.state !== "pre";
    },
    [live, state],
  );

  const gameOf = useCallback(
    (team: string): NflGame | "bye" | "out" | "tbd" | null => {
      if (state?.ss) {
        // The playoffs aren't in the schedule file: the live file has the round's games.
        const g = live && liveNow(state, live) ? live.games[team] : undefined;
        if (g?.opp)
          return {
            opp: g.opp,
            home: !!g.home,
            state: g.state,
            detail: g.detail,
            start: g.start,
            score: g.score,
            oppScore: g.oppScore,
            // Lost this round: still his game, but he won't score again.
            ...(g.state === "post" && eliminated(state, { team }) ? { out: true as const } : {}),
          };
        if (eliminated(state, { team })) return "out";
        if (onBye(state, { team })) return "bye";
        // Before the live file moves on to the round: the games ESPN has listed for it.
        return state.ss.games?.[String(state.week)]?.[team] ?? "tbd";
      }
      const week = nfl && state && nfl.season === state.season ? nfl.weeks[String(state.week)] : undefined;
      if (!week) return null;
      const g = week[team];
      if (!g) return "bye";
      // On game days the live file (written every minute) has the status and any moved kickoff.
      const l = live && liveNow(state, live) ? live.games[team] : undefined;
      return l
        ? { ...g, state: l.state, detail: l.detail, start: l.start ?? g.start, score: l.score, oppScore: l.oppScore }
        : g;
    },
    [nfl, live, state],
  );

  const value: BetaContextValue = {
    league,
    second,
    me,
    commissioner,
    // Signed out: no league to show, and nothing left to load.
    state: user || yahoo ? state : null,
    loaded: loaded || yahoo || (ready && !user),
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
    injuriesLoaded: Object.keys(injuries).length > 0,
    espnIdOf,
    photoOf,
    projOf,
    pointsOf,
    chat,
    chatLoaded,
    chatArchived,
    loadChatArchive: loadArchive,
    postChat,
    deleteChat,
    reactChat,
    unreadChat,
    markChatRead,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
