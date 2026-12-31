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
  editChatText,
  reactToChat,
  sendChat,
  voteOnPoll,
  closeChatPoll,
  loadInjuries,
  loadNflSchedule,
  loadPhotos,
  loadPool,
  loadProjections,
  loadEspnProjections,
  loadSeasonStats,
  nameKey,
  type Injury,
  type NflGame,
  type PoolPlayer,
} from "@/lib/beta/client";
import { eliminated, liveNow, onBye } from "@/lib/beta/rules";
import { gameTimeWaivers } from "@/lib/beta/engine";
import { kickoffs } from "@/content/nflSchedule";
import {
  mergeChat,
  reactionOf,
  toggleReaction,
  type ChatMessage,
  type ChatPush,
  type ChatTargetInput,
} from "@/lib/beta/chat";
import type { BetaPlayer, BetaState, RosterEntry } from "@/lib/beta/types";
import { gameLeft, liveProjected } from "@/lib/live/progress";
import { finalLine, liveLine, playerKey, type LivePoints } from "@/lib/live/types";
import type { GameStats } from "./StatsPopover";
import { useLivePoints } from "@/lib/live/liveStore";
import { setPushIdentity, subscribePush } from "@/lib/push/socket";
import { COMMISSIONER } from "@/content/managers";
import type { BetaBracketData } from "./useBrackets";
import { useArrivalMoments } from "./ArrivalFx";
import { useInjuryMoments } from "./InjuryFx";

/** The real Yahoo league, for the league site (see LeagueSource). The beta has none and runs its own. */
export interface LeagueData {
  state: BetaState;
  live: LivePoints | null;
  /** Points so far and Yahoo's projections for everyone on a roster, by player id. */
  points: Map<string, number>;
  projected: Map<string, number>;
  /** Once the week is final: each player's complete stat line, adding up to his points (Yahoo's). */
  lines: Map<string, string>;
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
  /** His projection for the whole week as it stood before kickoff, or null when there is none for him. */
  projOf: (p: BetaPlayer) => number | null;
  /** Share of his game still to play: 1 before kickoff, 0 once it's over or when he has no game. */
  leftOf: (p: BetaPlayer) => number;
  /** His projection as it stands now: his points so far plus projOf for the rest of his game. The one to add up. */
  liveProjOf: (p: BetaPlayer) => number | null;
  /**
   * The projection to show beside his points: live while his game is on, and once it's over what he was
   * projected for before kickoff (the live one would just repeat his points).
   */
  shownProjOf: (p: BetaPlayer) => number | null;
  /** Points this week for a rostered player, or null if his game hasn't started. */
  pointsOf: (p: BetaPlayer) => number | null;
  /** His game and stat line this week once it's started (live or over), for the popup on his points. */
  statsOf: (p: BetaPlayer) => GameStats | null;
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
  /** Posts a message, a reaction or a poll (its question is the text). Returns an error to show, or null when it posted. */
  postChat: (body: {
    text?: string;
    reaction?: string;
    target?: ChatTargetInput;
    poll?: { options: string[] };
  }) => Promise<string | null>;
  /** Your vote on a poll (a choice's place in its list), or null to take it back. Returns an error, or null. */
  votePoll: (id: string, choice: number | null) => Promise<string | null>;
  /** Closes a poll you started (any poll, for the commissioner). */
  closePoll: (id: string) => Promise<string | null>;
  deleteChat: (id: string) => Promise<string | null>;
  /** Changes the text of your own message. Returns an error to show, or null. */
  editChat: (id: string, text: string) => Promise<string | null>;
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

/** A new chat message's id: 12 hex characters, as the server's own (lambda/auth/beta-chat.ts). */
function newChatId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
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

/**
 * The league site's game-time waivers ("until|ARI,ATL", or "" between weeks), as a string so the page only
 * re-renders when a team kicks off or the waivers clear, not every time the clock ticks.
 */
const readGameTime = () => {
  const w = gameTimeWaivers(kickoffs, readNow());
  return w ? `${w.until}|${w.teams.join(",")}` : "";
};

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
  // Yahoo's waiver list isn't in the league's files, but its weekly rule is known: once a player's NFL team
  // kicks off, nobody can add him until the waivers clear Tuesday night. The league site shows that much.
  const gameTime = useSyncExternalStore(subscribeNow, readGameTime, () => "");
  const leagueState = useMemo(() => {
    if (!league) return null;
    if (!gameTime) return league.state;
    const [until, teams] = gameTime.split("|");
    return {
      ...league.state,
      weekly: { week: league.state.week, until: Number(until), teams: teams ? teams.split(",") : [] },
    };
  }, [league, gameTime]);
  const state = league ? leagueState : betaState;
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
  // The beta's live points: the same shared copy the league site uses (it has its own already, in LeagueSource).
  const storeLive = useLivePoints(!yahoo);
  const live = league ? league.live : storeLive;
  const [injuries, setInjuries] = useState<Record<string, Injury>>({});
  const [nfl, setNfl] = useState<Awaited<ReturnType<typeof loadNflSchedule>>>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatLoaded, setChatLoaded] = useState(false);
  const [chatArchived, setChatArchived] = useState<Record<string, number>>({});
  // Your own messages while they're on their way, shown right away (see postChat).
  const [pending, setPending] = useState<ChatMessage[]>([]);
  // The chat's version on the server, which pushed changes follow on from (see ChatPush).
  const chatVersion = useRef(-1);
  const applyChat = useCallback(
    (res: { messages: ChatMessage[]; archived: Record<string, number>; version: number }) => {
      // An answer that was overtaken by a newer change already shown (a server that doesn't say is 0).
      if (res.version > 0 && res.version < chatVersion.current) return;
      chatVersion.current = res.version;
      setChat((old) => keepIfSame(old, res.messages));
      setChatArchived((old) => keepIfSame(old, res.archived));
    },
    [],
  );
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

  // Who this page belongs to, so its live connection gets what that person may see.
  useEffect(() => {
    if (ready) setPushIdentity(user?.manager ?? "");
  }, [ready, user?.manager]);

  // Nothing here checks on a timer. The page's WebSocket (src/lib/push/socket.ts) brings a message the
  // moment something happens: a chat message itself, or a note that a trade, claim, drop or lineup was
  // saved, something came due (waivers clearing, a trade review ending) or the injury report changed. The
  // page then shows the message, or reloads just that piece, and only re-renders if it really differs.
  // Live scores come the same way, to the shared live store (src/lib/live/liveStore.ts).
  useEffect(() => {
    if (!ready || !user) return;
    // The league site has the league already (LeagueSource); only the rest is loaded here.
    const loadLeague = () => (yahoo ? Promise.resolve() : fetchBeta(api).then((res) => apply(res, true)));
    const loadInj = () =>
      loadInjuries().then((i) => Object.keys(i).length > 0 && setInjuries((old) => keepIfSame(old, i)));
    const loadMessages = () =>
      loadChat(api).then((res) => {
        if (res.messages) applyChat(res);
        setChatLoaded(true);
      });
    const chatType = second ? "ss-chat" : "chat";

    if (!yahoo) fetchBeta(api).then((res) => apply(res));
    loadInj();
    loadMessages();

    return subscribePush({
      onMessage: (msg) => {
        if (msg.type === api && (typeof msg.version === "number" ? msg.version : Infinity) > version.current)
          loadLeague();
        else if (msg.type === "injuries") loadInj();
        else if (msg.type === chatType) {
          const p = msg as unknown as ChatPush;
          // A note, or a change after one this page missed: load the chat. One it already has: nothing.
          if (typeof p.version !== "number") return void loadMessages();
          if (p.version <= chatVersion.current) return;
          if (p.prev !== chatVersion.current) return void loadMessages();
          chatVersion.current = p.version;
          setChat((old) => mergeChat(old, p.upsert ?? [], p.remove ?? []));
          if (p.archived) setChatArchived((old) => keepIfSame(old, p.archived!));
        }
      },
      onCatchUp: () => {
        loadLeague();
        loadInj();
        loadMessages();
      },
    });
  }, [ready, user, apply, applyChat, yahoo, api, second]);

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

  // The Players tab's season stats, asked for once the league is showing so they don't hold it up, and
  // before the tab is opened so its numbers are already there.
  const showing = state !== null;
  useEffect(() => {
    if (user && showing) loadSeasonStats();
  }, [user, showing]);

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

  const me = user?.manager ?? null;
  // A plain message shows in the chat the moment you send it, marked as sending, under the id the server
  // will keep, so the real one takes its place. If it fails, it comes back out and the error says why.
  const postChat = useCallback(
    async (body: { text?: string; reaction?: string; target?: ChatTargetInput; poll?: { options: string[] } }) => {
      const id = newChatId();
      const text = body.text?.trim() ?? "";
      const plain = !!me && !!text && !body.target && !body.reaction && !body.poll;
      if (plain) setPending((p) => [...p, { id, at: Date.now(), manager: me, text, pending: true }]);
      const res = await sendChat({ ...body, id }, api);
      if (plain) setPending((p) => p.filter((m) => m.id !== id));
      if (res.error !== undefined) return res.error;
      applyChat(res);
      return null;
    },
    [api, me, applyChat],
  );
  const editChat = useCallback(
    async (id: string, text: string) => {
      const res = await editChatText(id, text, api);
      if (res.error !== undefined) return res.error;
      applyChat(res);
      return null;
    },
    [api, applyChat],
  );
  const deleteChat = useCallback(
    async (id: string) => {
      const res = await removeChat(id, api);
      if (res.error !== undefined) return res.error;
      applyChat(res);
      return null;
    },
    [api, applyChat],
  );
  // A quick reaction shows (or goes) right away; the server's answer, or the chat again if it fails, settles it.
  const reactChat = useCallback(
    async (id: string, reaction: string) => {
      const r = reactionOf(reaction)?.id;
      if (me && r) setChat((old) => old.map((m) => (m.id === id ? toggleReaction(m, me, r) : m)));
      const res = await reactToChat(id, reaction, api);
      if (res.error !== undefined) {
        loadChat(api).then((again) => again.messages && applyChat(again));
        return res.error;
      }
      applyChat(res);
      return null;
    },
    [api, me, applyChat],
  );
  // A vote shows right away; the server's answer, or the chat again if it fails, settles it.
  const votePoll = useCallback(
    async (id: string, choice: number | null) => {
      if (me)
        setChat((old) =>
          old.map((m) => {
            if (m.id !== id || !m.poll) return m;
            const votes = { ...m.poll.votes };
            if (choice === null) delete votes[me];
            else votes[me] = choice;
            return { ...m, poll: { ...m.poll, votes } };
          }),
        );
      const res = await voteOnPoll(id, choice, api);
      if (res.error !== undefined) {
        loadChat(api).then((again) => again.messages && applyChat(again));
        return res.error;
      }
      applyChat(res);
      return null;
    },
    [api, me, applyChat],
  );
  const closePoll = useCallback(
    async (id: string) => {
      const res = await closeChatPoll(id, api);
      if (res.error !== undefined) return res.error;
      applyChat(res);
      return null;
    },
    [api, applyChat],
  );
  const loadArchive = useCallback((season: number) => loadChatArchive(season, api), [api]);
  // The chat as shown: the server's, then your messages still on their way.
  const shownChat = useMemo(
    () => (pending.length ? [...chat, ...pending.filter((p) => !chat.some((m) => m.id === p.id))] : chat),
    [chat, pending],
  );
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
    // Second Season has nobody whose team is out unless he's on a team (where he shows as eliminated): never a free agent or on waivers.
    if (state?.ss) return [...byId.values()].filter((p) => !eliminated(state, p) || rostered.has(p.id));
    return [...byId.values()];
  }, [pool, state]);

  // Rows animate when someone's ruled Out, cleared to play or comes off IR.
  useInjuryMoments(injuries, state, me);
  // And when a player joins your roster: a waiver claim, an add or a trade.
  useArrivalMoments(state, me);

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

  const statsOf = useCallback(
    (p: BetaPlayer): GameStats | null => {
      // The league site once the week is final: Yahoo's points, so the line that adds up to them.
      const fileLine = league?.lines.get(p.id);
      if (fileLine !== undefined && state) {
        const on = !!live && liveNow(state, live);
        const game = on ? live!.games[p.team] : undefined;
        const entry = on
          ? p.pos === "DEF"
            ? live!.defenses[p.team]
            : live!.players[playerKey(p.name, p.team)]
          : undefined;
        return {
          name: p.name,
          pos: p.pos,
          team: p.team,
          game: game ? (finalLine(game) ?? game.detail) : `Week ${state.week}`,
          box: entry?.box,
          line: fileLine,
        };
      }
      if (!live || !state || !liveNow(state, live)) return null;
      const game = live.games[p.team];
      if (!game || game.state === "pre" || game.unscored) return null;
      const entry = p.pos === "DEF" ? live.defenses[p.team] : live.players[playerKey(p.name, p.team)];
      return {
        name: p.name,
        pos: p.pos,
        team: p.team,
        game: liveLine(game) ?? finalLine(game) ?? game.detail,
        box: entry?.box,
        line: entry?.line ?? "",
      };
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

  const leftOf = useCallback(
    (p: BetaPlayer): number => {
      const game = gameOf(p.team);
      if (game === "bye" || game === "out") return 0;
      if (pointsOf(p) === null) return 1;
      return live && liveNow(state, live) ? gameLeft(live.games[p.team]) : 0;
    },
    [gameOf, pointsOf, live, state],
  );
  const liveProjOf = useCallback(
    (p: BetaPlayer): number | null => {
      const proj = projOf(p);
      return proj === null ? null : liveProjected(pointsOf(p) ?? 0, proj, leftOf(p));
    },
    [projOf, pointsOf, leftOf],
  );
  const shownProjOf = useCallback(
    (p: BetaPlayer): number | null => {
      const over = !!live && !!state && liveNow(state, live) && live.games[p.team]?.state === "post";
      return over ? projOf(p) : liveProjOf(p);
    },
    [live, state, projOf, liveProjOf],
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
    leftOf,
    liveProjOf,
    shownProjOf,
    pointsOf,
    statsOf,
    chat: shownChat,
    chatLoaded,
    chatArchived,
    loadChatArchive: loadArchive,
    postChat,
    deleteChat,
    editChat,
    reactChat,
    votePoll,
    closePoll,
    unreadChat,
    markChatRead,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
