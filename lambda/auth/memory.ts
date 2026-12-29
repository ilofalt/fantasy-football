import type { Bet } from "../../src/lib/bets/types";
import type { ChatMessage } from "../../src/lib/beta/chat";
import type { BetaState } from "../../src/lib/beta/types";
import type { Results } from "../../src/lib/season/auto";
import type { Suggestion } from "../../src/lib/suggestions/types";
import type { Picks } from "../../src/lib/superlatives/types";
import { seasonOf } from "../../src/lib/season/config";
import type { Prefs } from "../../src/lib/prefs/types";
import type { ActionEntry } from "../../src/lib/beta/actions";
import type { ActionLog } from "./actions";
import type { AuthStore, PushState, Reset, Session, Socket, UsageDay, User } from "./core";
import type { SavedClip } from "./highlights";
import type { WeatherFile } from "../../src/lib/beta/weather";

export interface MemoryData {
  users: Record<string, User>;
  sessions: Record<string, Session>;
  bets: Record<string, Bet>;
  suggestions: Record<string, Suggestion>;
  ballots: Record<string, Picks>;
  superlativesRevealed?: boolean;
  releaseReactions?: Record<string, Record<string, Record<string, string>>>;
  beta?: { state: BetaState; version: number };
  second?: { state: BetaState; version: number };
  secondChat?: { messages: ChatMessage[]; version: number };
  results?: Results;
  highlights?: Record<string, SavedClip[]>;
  weather?: WeatherFile;
  push?: PushState;
  chat?: { messages: ChatMessage[]; version: number };
  sockets?: Record<string, Socket>;
  seen?: Record<string, string>;
  usage?: Record<string, UsageDay>;
  /** Archived chat messages, by chat ("chat", "secondChat"), then season. */
  chatArchive?: Record<string, Record<string, ChatMessage[]>>;
  resets?: Record<string, Reset>;
  prefs?: Record<string, Prefs>;
  /** Profile pictures, by manager. */
  photos?: Record<string, { image: string; version: number }>;
  /** The action log: entries not sealed yet, and each manager's. */
  actions?: Partial<Record<ActionLog, { fresh: ActionEntry[]; filed: ActionEntry[] }>>;
}

/**
 * An in-memory AuthStore for tests and the local dev server (which passes its
 * saved data in and persists it from `onChange`).
 */
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function createMemoryStore(
  data: MemoryData = { users: {}, sessions: {}, bets: {}, suggestions: {}, ballots: {} },
  onChange: (data: MemoryData) => void = () => {},
): AuthStore {
  data.bets ??= {};
  data.suggestions ??= {};
  data.ballots ??= {};
  const changed = () => onChange(data);
  const actionsOf = (log: ActionLog) => ((data.actions ??= {})[log] ??= { fresh: [], filed: [] });
  const record = (log: ActionLog, entries: ActionEntry[] = []) => void actionsOf(log).fresh.push(...clone(entries));
  return {
    async createUser(user) {
      if (data.users[user.email]) return "email-taken";
      if (Object.values(data.users).some((u) => u.manager === user.manager)) return "manager-taken";
      data.users[user.email] = user;
      changed();
      return "ok";
    },
    async getUser(email) {
      return data.users[email] ?? null;
    },
    async emailOf(manager) {
      return Object.values(data.users).find((u) => u.manager === manager)?.email ?? null;
    },
    async putSession(hash, session) {
      data.sessions[hash] = session;
      changed();
    },
    async getSession(hash) {
      return data.sessions[hash] ?? null;
    },
    async deleteSession(hash) {
      delete data.sessions[hash];
      changed();
    },
    async listBets() {
      return Object.values(data.bets).map((b) => ({ ...b }));
    },
    async getBet(id) {
      return data.bets[id] ? { ...data.bets[id] } : null;
    },
    async createBet(bet, actions) {
      data.bets[bet.id] = { ...bet };
      record("BETS", actions);
      changed();
    },
    async updateBet(id, from, patch, expectAmount, actions) {
      const bet = data.bets[id];
      if (!bet || bet.status !== from) return false;
      if (expectAmount !== undefined && bet.amount !== expectAmount) return false;
      Object.assign(bet, patch);
      record("BETS", actions);
      changed();
      return true;
    },
    async listSuggestions() {
      return Object.values(data.suggestions).map((s) => ({ ...s }));
    },
    async createSuggestion(suggestion) {
      data.suggestions[suggestion.id] = { ...suggestion };
      changed();
    },
    async deleteSuggestion(id) {
      delete data.suggestions[id];
      changed();
    },
    async listBallots() {
      return Object.entries(data.ballots).map(([manager, picks]) => ({ manager, picks: { ...picks } }));
    },
    async getBallot(manager) {
      return data.ballots[manager] ? { ...data.ballots[manager] } : null;
    },
    async putBallot(manager, picks) {
      data.ballots[manager] = { ...picks };
      changed();
    },
    async getSuperlativesRevealed() {
      return data.superlativesRevealed ?? false;
    },
    async setSuperlativesRevealed(revealed) {
      data.superlativesRevealed = revealed;
      changed();
    },
    async getReleaseReactions(site) {
      return JSON.parse(JSON.stringify(data.releaseReactions?.[site] ?? {}));
    },
    async putReleaseReactions(site, manager, notes) {
      ((data.releaseReactions ??= {})[site] ??= {})[manager] = { ...notes };
      changed();
    },
    async getBeta() {
      return data.beta ? JSON.parse(JSON.stringify(data.beta)) : null;
    },
    async putBeta(state, expectedVersion, actions) {
      if ((data.beta?.version ?? 0) !== expectedVersion) return false;
      data.beta = { state: JSON.parse(JSON.stringify(state)), version: expectedVersion + 1 };
      record("BETA", actions);
      changed();
      return true;
    },
    async getSecond() {
      return data.second ? JSON.parse(JSON.stringify(data.second)) : null;
    },
    async putSecond(state, expectedVersion, actions) {
      if ((data.second?.version ?? 0) !== expectedVersion) return false;
      data.second = { state: JSON.parse(JSON.stringify(state)), version: expectedVersion + 1 };
      record("SS", actions);
      changed();
      return true;
    },
    async addActions(log, entries) {
      record(log, entries);
      changed();
    },
    async getActions(log, manager) {
      const { filed, fresh } = actionsOf(log);
      return clone([...filed, ...fresh].filter((e) => e.manager === manager));
    },
    async newActions(log) {
      return clone(actionsOf(log).fresh);
    },
    async fileActions(log, sealed) {
      const a = actionsOf(log);
      a.filed.push(...clone(sealed));
      a.fresh = a.fresh.slice(sealed.length);
      changed();
    },
    async getResults() {
      return JSON.parse(JSON.stringify(data.results ?? {}));
    },
    async putResults(results) {
      data.results = JSON.parse(JSON.stringify(results));
      changed();
    },
    async getHighlights(season) {
      return clone(data.highlights?.[season] ?? null);
    },
    async putHighlights(season, clips) {
      (data.highlights ??= {})[season] = clone(clips);
      changed();
    },
    async getWeather() {
      return clone(data.weather ?? null);
    },
    async putWeather(weather) {
      data.weather = clone(weather);
      changed();
    },
    async getPush() {
      return JSON.parse(JSON.stringify(data.push ?? { subs: {} }));
    },
    async putPush(push) {
      data.push = JSON.parse(JSON.stringify(push));
      changed();
    },
    getChat: () => getChat("chat"),
    putChat: (messages, expectedVersion, archive) => putChat("chat", messages, expectedVersion, archive),
    getChatArchive: async (season) => clone(data.chatArchive?.chat?.[String(season)] ?? []),
    getSecondChat: () => getChat("secondChat"),
    putSecondChat: (messages, expectedVersion, archive) => putChat("secondChat", messages, expectedVersion, archive),
    getSecondChatArchive: async (season) => clone(data.chatArchive?.secondChat?.[String(season)] ?? []),
    async addSocket(socket) {
      (data.sockets ??= {})[socket.id] = { ...socket };
    },
    async removeSocket(id) {
      delete data.sockets?.[id];
    },
    async getSockets() {
      return { sockets: Object.values(data.sockets ?? {}).map((s) => ({ ...s })), seen: { ...(data.seen ?? {}) } };
    },
    async setSeen(key, value) {
      (data.seen ??= {})[key] = value;
    },
    async addUsage(manager, site, day, visits, minutes, at) {
      const key = `${day}#${site}#${manager}`;
      const d = ((data.usage ??= {})[key] ??= { manager, site, day, visits: 0, minutes: 0, lastAt: 0 });
      d.visits += visits;
      d.minutes += minutes;
      d.lastAt = Math.max(d.lastAt, at);
      changed();
    },
    async listUsage() {
      return Object.values(data.usage ?? {}).map((d) => ({ ...d }));
    },
    async listAccounts() {
      return Object.values(data.users).map((u) => ({ email: u.email, manager: u.manager }));
    },
    async listSessions() {
      return Object.values(data.sessions).map((s) => ({ ...s }));
    },
    async deleteSessionsFor(email) {
      for (const [hash, session] of Object.entries(data.sessions))
        if (session.email === email) delete data.sessions[hash];
      changed();
    },
    async setPassword(email, passwordHash) {
      if (!data.users[email]) throw new Error("No such account");
      data.users[email] = { ...data.users[email], passwordHash };
      changed();
    },
    async putReset(hash, reset) {
      (data.resets ??= {})[hash] = { ...reset };
      changed();
    },
    async getReset(hash) {
      return data.resets?.[hash] ? { ...data.resets[hash] } : null;
    },
    async deleteReset(hash) {
      delete data.resets?.[hash];
      changed();
    },
    async getPhotos() {
      return Object.fromEntries(Object.entries(data.photos ?? {}).map(([m, p]) => [m, p.version]));
    },
    async getPhoto(manager) {
      return data.photos?.[manager] ? { ...data.photos[manager] } : null;
    },
    async putPhoto(manager, photo) {
      if (photo) (data.photos ??= {})[manager] = { ...photo };
      else delete data.photos?.[manager];
      changed();
    },
    async getPrefs(manager) {
      return clone(data.prefs?.[manager] ?? {});
    },
    async putPrefs(manager, patch) {
      const prefs = ((data.prefs ??= {})[manager] ??= {});
      for (const [k, v] of Object.entries(patch)) if (v !== undefined) (prefs as Record<string, unknown>)[k] = clone(v);
      changed();
    },
  };

  async function getChat(which: "chat" | "secondChat") {
    const chat = data[which];
    if (!chat) return { messages: [], version: 0 };
    const seasons = Object.entries(data.chatArchive?.[which] ?? {});
    return {
      ...clone(chat),
      ...(seasons.length
        ? { archived: Object.fromEntries(seasons.map(([season, list]) => [season, list.length])) }
        : {}),
    };
  }

  async function putChat(
    which: "chat" | "secondChat",
    messages: ChatMessage[],
    expectedVersion: number,
    archive: ChatMessage[] = [],
  ) {
    if ((data[which]?.version ?? 0) !== expectedVersion) return false;
    data[which] = { messages: clone(messages), version: expectedVersion + 1 };
    for (const m of archive) (((data.chatArchive ??= {})[which] ??= {})[String(seasonOf(m.at))] ??= []).push(clone(m));
    changed();
    return true;
  }
}
