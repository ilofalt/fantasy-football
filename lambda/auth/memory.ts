import type { Bet } from "../../src/lib/bets/types";
import type { ChatMessage } from "../../src/lib/beta/chat";
import type { BetaState } from "../../src/lib/beta/types";
import type { Results } from "../../src/lib/season/auto";
import type { Suggestion } from "../../src/lib/suggestions/types";
import type { Picks } from "../../src/lib/superlatives/types";
import type { AuthStore, PushState, Session, Socket, UsageDay, User } from "./core";

export interface MemoryData {
  users: Record<string, User>;
  sessions: Record<string, Session>;
  bets: Record<string, Bet>;
  suggestions: Record<string, Suggestion>;
  ballots: Record<string, Picks>;
  superlativesRevealed?: boolean;
  beta?: { state: BetaState; version: number };
  second?: { state: BetaState; version: number };
  secondChat?: { messages: ChatMessage[]; version: number };
  results?: Results;
  push?: PushState;
  chat?: { messages: ChatMessage[]; version: number };
  sockets?: Record<string, Socket>;
  seen?: Record<string, string>;
  usage?: Record<string, UsageDay>;
}

/**
 * An in-memory AuthStore for tests and the local dev server (which passes its
 * saved data in and persists it from `onChange`).
 */
export function createMemoryStore(
  data: MemoryData = { users: {}, sessions: {}, bets: {}, suggestions: {}, ballots: {} },
  onChange: (data: MemoryData) => void = () => {}
): AuthStore {
  data.bets ??= {};
  data.suggestions ??= {};
  data.ballots ??= {};
  const changed = () => onChange(data);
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
    async createBet(bet) {
      data.bets[bet.id] = { ...bet };
      changed();
    },
    async updateBet(id, from, patch, expectAmount) {
      const bet = data.bets[id];
      if (!bet || bet.status !== from) return false;
      if (expectAmount !== undefined && bet.amount !== expectAmount) return false;
      Object.assign(bet, patch);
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
    async getBeta() {
      return data.beta ? JSON.parse(JSON.stringify(data.beta)) : null;
    },
    async putBeta(state, expectedVersion) {
      if ((data.beta?.version ?? 0) !== expectedVersion) return false;
      data.beta = { state: JSON.parse(JSON.stringify(state)), version: expectedVersion + 1 };
      changed();
      return true;
    },
    async getSecond() {
      return data.second ? JSON.parse(JSON.stringify(data.second)) : null;
    },
    async putSecond(state, expectedVersion) {
      if ((data.second?.version ?? 0) !== expectedVersion) return false;
      data.second = { state: JSON.parse(JSON.stringify(state)), version: expectedVersion + 1 };
      changed();
      return true;
    },
    async getResults() {
      return JSON.parse(JSON.stringify(data.results ?? {}));
    },
    async putResults(results) {
      data.results = JSON.parse(JSON.stringify(results));
      changed();
    },
    async getPush() {
      return JSON.parse(JSON.stringify(data.push ?? { subs: {} }));
    },
    async putPush(push) {
      data.push = JSON.parse(JSON.stringify(push));
      changed();
    },
    async getChat() {
      return data.chat ? JSON.parse(JSON.stringify(data.chat)) : { messages: [], version: 0 };
    },
    async putChat(messages, expectedVersion) {
      if ((data.chat?.version ?? 0) !== expectedVersion) return false;
      data.chat = { messages: JSON.parse(JSON.stringify(messages)), version: expectedVersion + 1 };
      changed();
      return true;
    },
    async getSecondChat() {
      return data.secondChat ? JSON.parse(JSON.stringify(data.secondChat)) : { messages: [], version: 0 };
    },
    async putSecondChat(messages, expectedVersion) {
      if ((data.secondChat?.version ?? 0) !== expectedVersion) return false;
      data.secondChat = { messages: JSON.parse(JSON.stringify(messages)), version: expectedVersion + 1 };
      changed();
      return true;
    },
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
  };
}
