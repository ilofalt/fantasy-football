import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { COMMISSIONER, MANAGERS_BY_TEAM } from "../../src/content/managers";
import { MIN_PASSWORD_LENGTH } from "../../src/lib/auth/rules";
import type { Bet } from "../../src/lib/bets/types";
import type { ChatMessage } from "../../src/lib/beta/chat";
import type { ActionEntry } from "../../src/lib/beta/actions";
import type { ActionLog } from "./actions";
import type { BetaState } from "../../src/lib/beta/types";
import type { Suggestion } from "../../src/lib/suggestions/types";
import type { Results } from "../../src/lib/season/auto";
import type { Picks } from "../../src/lib/superlatives/types";
import type { Prefs } from "../../src/lib/prefs/types";
import type { Site } from "../../src/lib/usage/types";
import type { SavedClip } from "./highlights";
import type { WeatherFile } from "../../src/lib/beta/weather";

// Accounts for the league's managers: email + password, one account per
// manager. Passwords are scrypt-hashed but otherwise kept deliberately simple
// (this is a 12-person league site, not a bank).

const scryptAsync = promisify(scrypt);

export const SESSION_SECONDS = 365 * 24 * 60 * 60;
export { MIN_PASSWORD_LENGTH };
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
  /** The email a manager signed up with, or null if they haven't. */
  emailOf(manager: string): Promise<string | null>;
  putSession(tokenHash: string, session: Session): Promise<void>;
  getSession(tokenHash: string): Promise<Session | null>;
  deleteSession(tokenHash: string): Promise<void>;
  listBets(): Promise<Bet[]>;
  getBet(id: string): Promise<Bet | null>;
  /** `actions` go in the action log in the same transaction, here and in the other saves that take them. */
  createBet(bet: Bet, actions?: ActionEntry[]): Promise<void>;
  /**
   * Applies `patch` only if the bet is still in the `from` status (and, when
   * given, still at `expectAmount`). False if it already moved on.
   */
  updateBet(
    id: string,
    from: Bet["status"],
    patch: Partial<Bet>,
    expectAmount?: number,
    actions?: ActionEntry[],
  ): Promise<boolean>;
  listSuggestions(): Promise<Suggestion[]>;
  createSuggestion(suggestion: Suggestion): Promise<void>;
  deleteSuggestion(id: string): Promise<void>;
  listBallots(): Promise<{ manager: string; picks: Picks }[]>;
  getBallot(manager: string): Promise<Picks | null>;
  putBallot(manager: string, picks: Picks): Promise<void>;
  getSuperlativesRevealed(): Promise<boolean>;
  setSuperlativesRevealed(revealed: boolean): Promise<void>;
  /** Reactions to release notes, each manager's (manager → note → reaction), for one site's list. */
  getReleaseReactions(site: "league" | "ss"): Promise<Record<string, Record<string, string>>>;
  /** Saves one manager's reactions on that list, leaving everyone else's alone. */
  putReleaseReactions(site: "league" | "ss", manager: string, notes: Record<string, string>): Promise<void>;
  /** The Yahoo-replacement beta's league state (its own item; Yahoo is never touched). */
  getBeta(): Promise<{ state: BetaState; version: number } | null>;
  /** Saves only if the stored version is still `expectedVersion` (0 = not created yet). False if someone saved first. */
  putBeta(state: BetaState, expectedVersion: number, actions?: ActionEntry[]): Promise<boolean>;
  /** Second Season's league and chat (lambda/auth/second.ts), apart from the beta's. */
  getSecond(): Promise<{ state: BetaState; version: number } | null>;
  putSecond(state: BetaState, expectedVersion: number, actions?: ActionEntry[]): Promise<boolean>;
  /** The action log (lambda/auth/actions.ts): adds entries, reads one manager's, and the ones not sealed yet. */
  addActions(log: ActionLog, entries: ActionEntry[]): Promise<void>;
  getActions(log: ActionLog, manager: string): Promise<ActionEntry[]>;
  newActions(log: ActionLog): Promise<ActionEntry[]>;
  /** Moves entries that have been sealed (the oldest of the new ones) into their managers' logs. */
  fileActions(log: ActionLog, sealed: ActionEntry[]): Promise<void>;
  getSecondChat(): Promise<StoredChat>;
  putSecondChat(messages: ChatMessage[], expectedVersion: number, archive?: ChatMessage[]): Promise<boolean>;
  getSecondChatArchive(season: number): Promise<ChatMessage[]>;
  /** Set on the store secondStore makes, where getBeta and getChat are Second Season's. */
  site?: "ss";
  /** Finished weeks' scores for the league site (LEAGUE#RESULTS). */
  getResults(): Promise<Results>;
  putResults(results: Results): Promise<void>;
  /** A season's NFL clips for the player card's Highlights tab, or null before the first are saved. */
  getHighlights(season: number): Promise<SavedClip[] | null>;
  putHighlights(season: number, clips: SavedClip[]): Promise<void>;
  /** This NFL week's game-day weather (WEATHER, lambda/auth/weather.ts), or null before the first is saved. */
  getWeather(): Promise<WeatherFile | null>;
  putWeather(weather: WeatherFile): Promise<void>;
  /** Notification keys and subscriptions (PUSH#STATE). Unused while notifications are off. */
  getPush(): Promise<PushState>;
  putPush(push: PushState): Promise<void>;
  /** The beta's league chat (its own item), with a `version` for safe saves (0 = no messages yet). */
  getChat(): Promise<StoredChat>;
  /**
   * Saves only if the stored version is still `expectedVersion`. False if someone posted first.
   * `archive`: older messages leaving the chat, kept in their season's archive (seasonOf their time).
   */
  putChat(messages: ChatMessage[], expectedVersion: number, archive?: ChatMessage[]): Promise<boolean>;
  /** A season's archived chat messages, oldest first. */
  getChatArchive(season: number): Promise<ChatMessage[]>;
  /** Open pages (WebSocket connections that get live scores and "something changed" messages). */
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
  /** Logs an account out everywhere. */
  deleteSessionsFor(email: string): Promise<void>;
  setPassword(email: string, passwordHash: string): Promise<void>;
  /** One-time password reset links, by the hash of their token. */
  putReset(tokenHash: string, reset: Reset): Promise<void>;
  getReset(tokenHash: string): Promise<Reset | null>;
  deleteReset(tokenHash: string): Promise<void>;
  /** A manager's settings that follow them between devices (src/lib/prefs/types.ts). */
  getPrefs(manager: string): Promise<Prefs>;
  /** Replaces the given top-level settings, leaving the rest. */
  putPrefs(manager: string, patch: Prefs): Promise<void>;
  /** Each manager's own profile picture, by the time it was saved (its version). */
  getPhotos(): Promise<Record<string, number>>;
  /** A manager's profile picture (a JPEG, base64) and its version, or null if they haven't put one up. */
  getPhoto(manager: string): Promise<{ image: string; version: number } | null>;
  /** Saves a manager's picture, or with null takes it down. */
  putPhoto(manager: string, photo: { image: string; version: number } | null): Promise<void>;
}

export interface StoredChat {
  messages: ChatMessage[];
  version: number;
  /** How many messages each season has in its archive, by season. */
  archived?: Record<string, number>;
}

export interface Reset {
  email: string;
  manager: string;
  /** Epoch seconds. */
  expiresAt: number;
}

export interface PushState {
  keys?: { publicKey: string; privateKey: Record<string, unknown> };
  subs: Record<string, { manager: string; endpoint: string; p256dh: string; auth: string }>;
  /** Starters already reported as Out, so nobody is told twice. */
  out?: string[];
  /** Starters listed Questionable or Doubtful at the last look, so one who's cleared can be told. */
  q?: string[];
  /** Players on injured reserve at the last look, so one who comes off it can be told. */
  ir?: string[];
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
  /** "" for a page nobody is logged in on: it only gets live scores. */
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

export const normalizeEmail = (email: unknown) => (typeof email === "string" ? email.trim().toLowerCase() : "");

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
  input: { email?: unknown; password?: unknown; manager?: unknown },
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

export async function login(store: AuthStore, input: { email?: unknown; password?: unknown }): Promise<AuthResult> {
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

/**
 * A logged-in manager sets a new password, with their current one. That logs them out everywhere else
 * and starts a new session here.
 */
export async function changePassword(
  store: AuthStore,
  who: { email: string; manager: string },
  input: { current?: unknown; password?: unknown },
): Promise<AuthResult> {
  const user = await store.getUser(who.email);
  if (!user) return fail(404, "Your account wasn't found. Log out and back in.");
  if (typeof input.current !== "string" || !(await verifyPassword(input.current, user.passwordHash)))
    return fail(403, "Your current password isn't right.");
  const { password } = input;
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH)
    return fail(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  await store.setPassword(user.email, await hashPassword(password));
  await store.deleteSessionsFor(user.email);
  return startSession(store, user);
}

// --- Password reset links ---------------------------------------------------------
// There's no email sending, so the commissioner makes a one-time link for a manager who forgot their
// password and sends it to them. Opening it lets them set a new password; that logs them out everywhere
// else and in on this device. Links last two days and work once.

export const RESET_HOURS = 48;

/** Commissioner only: a one-time link for `manager` to set a new password. */
export async function resetLink(store: AuthStore, caller: string, manager: unknown): Promise<AuthResult> {
  if (caller !== COMMISSIONER) return fail(403, "Only the commissioner can make reset links.");
  if (typeof manager !== "string" || !MANAGER_NAMES.includes(manager)) return fail(400, "Pick a manager.");
  const email = await store.emailOf(manager);
  if (!email) return fail(404, `${manager} hasn't made an account yet, so there's no password to reset.`);
  const token = randomBytes(24).toString("base64url");
  const expiresAt = Math.floor(Date.now() / 1000) + RESET_HOURS * 3600;
  await store.putReset(hashToken(token), { email, manager, expiresAt });
  return { status: 200, body: { manager, path: `/?reset=${token}`, expiresAt } };
}

/** Who a reset link is for, so the page can say whose password it's setting. */
export async function checkReset(store: AuthStore, token: unknown): Promise<AuthResult> {
  const reset = typeof token === "string" && token ? await store.getReset(hashToken(token)) : null;
  if (!reset || reset.expiresAt <= Date.now() / 1000)
    return fail(410, "This link has expired or was already used. Ask the commissioner for a new one.");
  return { status: 200, body: { manager: reset.manager } };
}

/** Sets a new password from a reset link, ends every other session, and logs in here. */
export async function resetPassword(
  store: AuthStore,
  input: { token?: unknown; password?: unknown },
): Promise<AuthResult> {
  const hash = typeof input.token === "string" && input.token ? hashToken(input.token) : "";
  const reset = hash ? await store.getReset(hash) : null;
  if (!reset || reset.expiresAt <= Date.now() / 1000)
    return fail(410, "This link has expired or was already used. Ask the commissioner for a new one.");
  const { password } = input;
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH)
    return fail(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  await store.deleteReset(hash);
  await store.setPassword(reset.email, await hashPassword(password));
  await store.deleteSessionsFor(reset.email);
  return startSession(store, reset);
}

export async function logout(store: AuthStore, token: string | undefined): Promise<AuthResult> {
  if (token) await store.deleteSession(hashToken(token));
  return { status: 200, body: { user: null }, token: null };
}
