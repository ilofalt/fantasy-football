import type { GameState } from "@/lib/live/types";
import type { ActionEntry } from "./actions";
import type { ChatMessage, ChatTargetInput } from "./chat";
import type { Highlight } from "./highlights";
import type { WeatherFile } from "./weather";
import type { ReleaseReactions } from "@/lib/releaseReactions";
import type { BetaPlayer, BetaSeed, BetaView } from "./types";

/** Which league: the beta's, or Second Season's own (/api/ss). Injuries, stats and news are shared. */
export type Api = "beta" | "ss";

export type BetaResponse = { view: BetaView; error?: undefined } | { view?: undefined; error: string };

const UNAVAILABLE = "The beta isn't available right now.";

async function request(api: Api, path: string, init?: RequestInit): Promise<BetaResponse> {
  try {
    const res = await fetch(`/api/${api}/${path}`, {
      credentials: "same-origin",
      ...init,
      headers: init?.body ? { "content-type": "application/json" } : undefined,
    });
    const data = await res.json();
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : UNAVAILABLE };
    return { view: data as BetaView };
  } catch {
    return { error: UNAVAILABLE };
  }
}

export const fetchBeta = (api: Api = "beta") => request(api, "state");
/** Every change goes through here, e.g. act("add", { player, dropId }). */
export const act = (action: string, body: Record<string, unknown> = {}, api: Api = "beta") =>
  request(api, action, { method: "POST", body: JSON.stringify(body) });

async function json<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    return res.ok ? ((await res.json()) as T) : fallback;
  } catch {
    return fallback;
  }
}

export type PoolPlayer = BetaPlayer & {
  status?: string;
  /** ESPN's id for him, used to look up news. */ espn?: string;
};
/** Every NFL player to pick from (public/beta/players.json, made by `npm run beta:players`). */
export const loadPool = () => json<PoolPlayer[]>("/beta/players.json", []);
/** Photos the main site already has for rostered players, keyed like the pool ids (public/beta/photos.json). */
export const loadPhotos = () => json<Record<string, string>>("/beta/photos.json", {});
/** Yahoo's projections for the players on Yahoo rosters (public/beta/projections.json), keyed like the pool ids. Only a fallback now. */
export const loadProjections = () =>
  json<{ week: number; players: Record<string, number> } | null>("/beta/projections.json", null);

/** This week's projection for every NFL player, from ESPN in the league's scoring: players by ESPN id, defenses by team. */
export async function loadEspnProjections(
  api: Api = "beta",
): Promise<{ week: number; players: Record<string, number>; defenses: Record<string, number> } | null> {
  try {
    const res = await fetch(`/api/${api}/projections`, { credentials: "same-origin" });
    if (!res.ok) return null;
    const data = await res.json();
    return data.unavailable || typeof data.week !== "number" ? null : data;
  } catch {
    return null;
  }
}
export const loadSeed = () => json<BetaSeed | null>("/beta/seed.json", null);

/** One NFL team's game in a week: who it plays, where, and when (or how it's going). */
export interface NflGame {
  opp: string;
  home: boolean;
  /** Only known on game days, from the live file; the schedule file alone says nothing about it. */
  state?: GameState;
  /** ESPN's short status, e.g. "Final", "Q3 4:12" (from the live file). */
  detail?: string;
  /** Kickoff, as an ISO timestamp. */
  start?: string;
  /** Both scores, from the live file once the game has started. */
  score?: number;
  oppScore?: number;
  /** Second Season: this game knocked his team out of the playoffs. */
  out?: true;
}

/**
 * The season's NFL schedule (public/beta/nfl-schedule.json, made by `npm run beta:nfl`): for each
 * week, every team's game keyed by team (Yahoo style). A team missing from a week is on bye.
 */
export const loadNflSchedule = () =>
  json<{ season: number; weeks: Record<string, Record<string, NflGame>> } | null>("/beta/nfl-schedule.json", null);

export interface Injury {
  status: string;
  detail: string;
  comment: string;
}
export interface NewsItem {
  headline: string;
  body: string;
  published: string;
  link: string | null;
}

/** The league-wide injury report, keyed by name (see nameKey in lambda/auth/beta-news.ts). */
export async function loadInjuries(): Promise<Record<string, Injury>> {
  try {
    const res = await fetch("/api/beta/injuries", { credentials: "same-origin" });
    return res.ok ? ((await res.json()).injuries ?? {}) : {};
  } catch {
    return {};
  }
}

/** `open`: from the copy that needs no login, for the league site. */
export async function loadNews(espnId: string, open = false): Promise<{ news: NewsItem[]; unavailable: boolean }> {
  try {
    const res = await fetch(open ? `/api/players/${espnId}/news` : `/api/beta/news/${espnId}`, {
      credentials: "same-origin",
    });
    if (!res.ok) return { news: [], unavailable: true };
    const data = await res.json();
    return { news: data.news ?? [], unavailable: !!data.unavailable };
  } catch {
    return { news: [], unavailable: true };
  }
}

/** The NFL's clips of a player this season, newest first, by his id in the league. Null if they can't be loaded. */
export async function loadHighlights(playerId: string): Promise<Highlight[] | null> {
  try {
    const res = await fetch(`/api/beta/highlights/${encodeURIComponent(playerId)}`, { credentials: "same-origin" });
    return res.ok ? ((await res.json()).clips ?? []) : null;
  } catch {
    return null;
  }
}

/** This NFL week's game-day weather (lambda/auth/weather.ts), for anyone. Null if it can't be loaded. */
export async function loadWeather(): Promise<WeatherFile | null> {
  try {
    // Public, so the league site's visitors get it without logging in.
    const res = await fetch("/api/weather", { credentials: "same-origin" });
    return res.ok ? ((await res.json()).weather ?? null) : null;
  } catch {
    return null;
  }
}

/** Same matching as the Lambda: case, accents, punctuation and Jr./III don't matter. */
export const nameKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’-]/g, "")
    .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

export interface ProfileTable {
  title: string;
  labels: string[];
  rows: {
    key: string;
    cells: string[];
    /** A game log week's stat line, for the popup on its points (lambda/auth/gamelog.ts). */
    stats?: { line: string; box?: string; game?: string; team?: string };
  }[];
  note?: string;
}
export interface Profile {
  bio: [string, string][];
  stats: ProfileTable[];
  gamelog: ProfileTable | null;
  unavailable: boolean;
}

/** Bio, season stats and game log for one player, by his ESPN id. Null if ESPN didn't answer. */
export interface SeasonStats {
  season: number;
  columns: string[];
  /** Keyed by ESPN athlete id; values line up with `columns`. */
  players: Record<string, (number | null)[]>;
  /** Team defenses' season points and games, by team. */
  defenses?: Record<string, { fpts: number; games: number }>;
}

let statsPromise: Promise<SeasonStats | null> | null = null;
/**
 * Season stats for every NFL player (the Players tab's grid), loaded once and shared across the page. The
 * page asks for them as it opens (BetaContext), so they're usually here before the tab is. Null if ESPN
 * didn't answer; a failed load isn't kept, so the next place that needs them asks again.
 */
export function loadSeasonStats(): Promise<SeasonStats | null> {
  statsPromise ??= requestSeasonStats().then((s) => {
    if (!s) statsPromise = null;
    return s;
  });
  return statsPromise;
}

async function requestSeasonStats(): Promise<SeasonStats | null> {
  try {
    const res = await fetch("/api/beta/stats", { credentials: "same-origin" });
    if (!res.ok) return null;
    const data = await res.json();
    return data.unavailable ? null : (data as SeasonStats);
  } catch {
    return null;
  }
}

export async function loadProfile(espnId: string, open = false): Promise<Profile | null> {
  try {
    const res = await fetch(open ? `/api/players/${espnId}` : `/api/beta/player/${espnId}`, {
      credentials: "same-origin",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Profile;
    return data.unavailable ? null : data;
  } catch {
    return null;
  }
}

/**
 * `archived`: how many messages each season's archive holds ({ "2026": 140 }), oldest seasons first.
 * `version`: the chat's version, which live updates follow on from (0 from a server that doesn't say).
 */
export type ChatResponse =
  | { messages: ChatMessage[]; archived: Record<string, number>; version: number; error?: undefined }
  | { messages?: undefined; archived?: undefined; version?: undefined; error: string };

async function chatRequest(api: Api, path: string, init?: RequestInit): Promise<ChatResponse> {
  try {
    const res = await fetch(`/api/${api}/${path}`, {
      credentials: "same-origin",
      ...init,
      headers: init?.body ? { "content-type": "application/json" } : undefined,
    });
    const data = await res.json();
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : "The chat isn't available right now." };
    return {
      messages: (data.messages ?? []) as ChatMessage[],
      archived: (data.archived ?? {}) as Record<string, number>,
      version: typeof data.version === "number" ? data.version : 0,
    };
  } catch {
    return { error: "The chat isn't available right now." };
  }
}

/** The league chat, oldest first. */
export const loadChat = (api: Api = "beta") => chatRequest(api, "chat");
/**
 * A message, or a reaction (with or without a comment) to a trade, a move or a lineup. `id` (12 hex
 * characters) names the message, so sending it again doesn't post it twice.
 */
export const sendChat = (
  body: { id?: string; text?: string; reaction?: string; target?: ChatTargetInput; poll?: { options: string[] } },
  api: Api = "beta",
) => chatRequest(api, "chat", { method: "POST", body: JSON.stringify(body) });
/** Your vote on a poll (a choice's place in its list), or null to take it back. */
export const voteOnPoll = (id: string, choice: number | null, api: Api = "beta") =>
  chatRequest(api, "chat/vote", { method: "POST", body: JSON.stringify({ id, choice }) });
/** Closes a poll you started (or any, for the commissioner). */
export const closeChatPoll = (id: string, api: Api = "beta") =>
  chatRequest(api, "chat/close-poll", { method: "POST", body: JSON.stringify({ id }) });
export const reactToChat = (id: string, reaction: string, api: Api = "beta") =>
  chatRequest(api, "chat/react", { method: "POST", body: JSON.stringify({ id, reaction }) });
/** One season's archived messages, oldest first: what moved out of the chat once it filled up. */
export async function loadChatArchive(season: number, api: Api = "beta"): Promise<ChatMessage[] | null> {
  try {
    const res = await fetch(`/api/${api}/chat/archive/${season}`, { credentials: "same-origin" });
    if (!res.ok) return null;
    return ((await res.json()).messages ?? []) as ChatMessage[];
  } catch {
    return null;
  }
}
/** Changes the text of your own message; what it said before stays on it. */
export const editChatText = (id: string, text: string, api: Api = "beta") =>
  chatRequest(api, "chat/edit", { method: "POST", body: JSON.stringify({ id, text }) });
export const removeChat = (id: string, api: Api = "beta") =>
  chatRequest(api, "chat/delete", { method: "POST", body: JSON.stringify({ id }) });

/** Your own action log, newest first, or null if it couldn't be loaded. */
export const loadActions = (api: Api = "beta") => loadLog(api, "actions");
/** What the commissioner changed for you in the last two weeks, for the bell. */
export const loadChanges = (api: Api = "beta") => loadLog(api, "changes");

async function loadLog(api: Api, what: "actions" | "changes"): Promise<ActionEntry[] | null> {
  try {
    const res = await fetch(`/api/${api}/${what}`, { credentials: "same-origin", cache: "no-store" });
    return res.ok ? ((await res.json()) as { entries: ActionEntry[] }).entries : null;
  } catch {
    return null;
  }
}

/** Everyone's reactions to the release notes (note → manager → reaction), or null if they couldn't be loaded. */
export async function loadReleaseReactions(api: Api = "beta"): Promise<ReleaseReactions | null> {
  try {
    const res = await fetch(`/api/${api}/releases/reactions`, { credentials: "same-origin", cache: "no-store" });
    return res.ok ? ((await res.json()) as { reactions: ReleaseReactions }).reactions : null;
  } catch {
    return null;
  }
}

/** Adds yours to a note, swaps it, or takes it back. Everyone's after it, or what went wrong. */
export async function reactToRelease(
  note: string,
  reaction: string,
  api: Api = "beta",
): Promise<{ reactions: ReleaseReactions; error?: undefined } | { reactions?: undefined; error: string }> {
  try {
    const res = await fetch(`/api/${api}/releases/react`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ note, reaction }),
    });
    const data = await res.json();
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : "That didn't save. Try again." };
    return { reactions: data.reactions as ReleaseReactions };
  } catch {
    return { error: "That didn't save. Try again." };
  }
}
