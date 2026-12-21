import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { MANAGERS_BY_TEAM } from "../../src/content/managers";
import type { Bet } from "../../src/lib/bets/types";
import type { ChatMessage } from "../../src/lib/beta/chat";
import type { BetaState } from "../../src/lib/beta/types";
import type { Suggestion } from "../../src/lib/suggestions/types";
import type { Results } from "../../src/lib/season/auto";
import type { Picks } from "../../src/lib/superlatives/types";
import type { Site } from "../../src/lib/usage/types";

// Accounts for the league's managers: email + password, one account per
// manager. Passwords are scrypt-hashed but otherwise kept deliberately simple
// (this is a 12-person league site, not a bank).

const scryptAsync = promisify(scrypt);

export const SESSION_SECONDS = 365 * 24 * 60 * 60;
export const MIN_PASSWORD_LENGTH = 4;
export const MANAGER_NAMES = Object.values(MANAGERS_BY_TEAM);

export interface User {
  email: string;
  manager: string;
  passwordHash: string;
}

export interface Session {
  email: string;
  manager: string;
  /** Epoch seconds. */
  expiresAt: number;
}

export interface AuthStore {
  createUser(user: User): Promise<"ok" | "email-taken" | "manager-taken">;
  getUser(email: string): Promise<User | null>;
  putSession(tokenHash: string, session: Session): Promise<void>;
  getSession(tokenHash: string): Promise<Session | null>;
  deleteSession(tokenHash: string): Promise<void>;
  listBets(): Promise<Bet[]>;
  getBet(id: string): Promise<Bet | null>;
  createBet(bet: Bet): Promise<void>;
  /**
   * Applies `patch` only if the bet is still in the `from` status (and, when
   * given, still at `expectAmount`). False if it already moved on.
   */
  updateBet(id: string, from: Bet["status"], patch: Partial<Bet>, expectAmount?: number): Promise<boolean>;
  listSuggestions(): Promise<Suggestion[]>;
  createSuggestion(suggestion: Suggestion): Promise<void>;
  deleteSuggestion(id: string): Promise<void>;
  listBallots(): Promise<{ manager: string; picks: Picks }[]>;
  getBallot(manager: string): Promise<Picks | null>;
  putBallot(manager: string, picks: Picks): Promise<void>;
  getSuperlativesRevealed(): Promise<boolean>;
  setSuperlativesRevealed(revealed: boolean): Promise<void>;
  /** The Yahoo-replacement beta's league state (its own item; Yahoo is never touched). */
  getBeta(): Promise<{ state: BetaState; version: number } | null>;
  /** Saves only if the stored version is still `expectedVersion` (0 = not created yet). False if someone saved first. */
  putBeta(state: BetaState, expectedVersion: number): Promise<boolean>;
  /** Second Season's league and chat (lambda/auth/second.ts), apart from the beta's. */
  getSecond(): Promise<{ state: BetaState; version: number } | null>;
  putSecond(state: BetaState, expectedVersion: number): Promise<boolean>;
  getSecondChat(): Promise<{ messages: ChatMessage[]; version: number }>;
  putSecondChat(messages: ChatMessage[], expectedVersion: number): Promise<boolean>;
  /** Set on the store secondStore makes, where getBeta and getChat are Second Season's. */
  site?: "ss";
  /** Finished weeks' scores for the league site (LEAGUE#RESULTS). */
  getResults(): Promise<Results>;
  putResults(results: Results): Promise<void>;
  /** Notification keys and subscriptions (PUSH#STATE). Unused while notifications are off. */
  getPush(): Promise<PushState>;
  putPush(push: PushState): Promise<void>;
  /** The beta's league chat (its own item), with a `version` for safe saves (0 = no messages yet). */
  getChat(): Promise<{ messages: ChatMessage[]; version: number }>;
  /** Saves only if the stored version is still `expectedVersion`. False if someone posted first. */
  putChat(messages: ChatMessage[], expectedVersion: number): Promise<boolean>;
  /** Open beta pages (WebSocket connections that get "something changed" messages). */
  addSocket(socket: Socket): Promise<void>;
  removeSocket(id: string): Promise<void>;
  /** The open connections, and `seen`: fingerprints of what they were last told about (injuries, live scores). */
  getSockets(): Promise<{ sockets: Socket[]; seen: Record<string, string> }>;
  setSeen(key: string, value: string): Promise<void>;
  /** Adds to a manager's use of one site on one day ("" = not logged in). */
  addUsage(manager: string, site: Site, day: string, visits: number, minutes: number, at: number): Promise<void>;
  /** Every counted day, for the commissioner's usage report. */
  listUsage(): Promise<UsageDay[]>;
  /** Every account, without its password. */
  listAccounts(): Promise<{ email: string; manager: string }[]>;
  /** Every login session (expired ones may still be there until DynamoDB clears them). */
  listSessions(): Promise<Session[]>;
}

export interface PushState {
  keys?: { publicKey: string; privateKey: Record<string, unknown> };
  subs: Record<string, { manager: string; endpoint: string; p256dh: string; auth: string }>;
  /** Starters already reported as Out, so nobody is told twice. */
  out?: string[];
}

export interface UsageDay {
  manager: string;
  site: Site;
  /** YYYY-MM-DD in the league's time zone. */
  day: string;
  visits: number;
  minutes: number;
  /** Last ping that day, ms. */
  lastAt: number;
}

export interface Socket {
  id: string;
  manager: string;
  /** When it connected (ms). API Gateway closes connections after two hours. */
  at: number;
}

export interface AuthResult {
  status: number;
  body: Record<string, unknown>;
  /** A new session token to set as the cookie, or null to clear it. */
  token?: string | null;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = (await scryptAsync(password, salt, 32)) as Buffer;
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = (await scryptAsync(password, Buffer.from(saltHex, "hex"), expected.length)) as Buffer;
  return timingSafeEqual(actual, expected);
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const normalizeEmail = (email: unknown) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });

async function startSession(store: AuthStore, user: { email: string; manager: string }): Promise<AuthResult> {
  const token = randomBytes(32).toString("hex");
  await store.putSession(hashToken(token), {
    email: user.email,
    manager: user.manager,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
  });
  return { status: 200, body: { user: { email: user.email, manager: user.manager } }, token };
}

export async function signup(
  store: AuthStore,
  input: { email?: unknown; password?: unknown; manager?: unknown }
): Promise<AuthResult> {
  const email = normalizeEmail(input.email);
  const { password, manager } = input;
  if (!EMAIL_PATTERN.test(email)) return fail(400, "Enter a valid email address.");
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return fail(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (typeof manager !== "string" || !MANAGER_NAMES.includes(manager)) {
    return fail(400, "Pick which manager you are.");
  }

  const created = await store.createUser({ email, manager, passwordHash: await hashPassword(password) });
  if (created === "email-taken") return fail(409, "That email already has an account. Try logging in.");
  if (created === "manager-taken") return fail(409, `${manager} already has an account.`);
  return startSession(store, { email, manager });
}

export async function login(
  store: AuthStore,
  input: { email?: unknown; password?: unknown }
): Promise<AuthResult> {
  const email = normalizeEmail(input.email);
  const user = email && typeof input.password === "string" ? await store.getUser(email) : null;
  if (!user || !(await verifyPassword(input.password as string, user.passwordHash))) {
    return fail(401, "Wrong email or password.");
  }
  return startSession(store, user);
}

export async function me(store: AuthStore, token: string | undefined): Promise<AuthResult> {
  const session = token ? await store.getSession(hashToken(token)) : null;
  if (!session || session.expiresAt <= Date.now() / 1000) return { status: 200, body: { user: null } };
  return { status: 200, body: { user: { email: session.email, manager: session.manager } } };
}

/** The logged-in manager for a session cookie, or null. */
export async function currentUser(store: AuthStore, token: string | undefined) {
  const session = token ? await store.getSession(hashToken(token)) : null;
  if (!session || session.expiresAt <= Date.now() / 1000) return null;
  return { email: session.email, manager: session.manager };
}

export async function logout(store: AuthStore, token: string | undefined): Promise<AuthResult> {
  if (token) await store.deleteSession(hashToken(token));
  return { status: 200, body: { user: null }, token: null };
}
