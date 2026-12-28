import { mergePrefs } from "../../src/lib/prefs/merge";
import { MAX_PREFS_BYTES, PREF_KEYS, type Prefs } from "../../src/lib/prefs/types";
import type { AuthResult, AuthStore } from "./core";

// A manager's settings that follow them from device to device: their watch lists, what they've read in
// the chats and the inbox, and the notices and recap they've closed (src/lib/prefs/types.ts).
// GET /api/prefs reads them; POST /api/prefs sends only what changed, merged into what's saved, so a
// phone and a laptop saving at once don't undo each other.

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const LEAGUES = /^[a-z]{2,12}$/;
const ids = (v: unknown) =>
  Array.isArray(v) && v.length <= 300 && v.every((x) => typeof x === "string" && x.length > 0 && x.length <= 80);
const time = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;

/** Each setting's shape: by league, a list of ids or a time; or one time. */
const SHAPES: Record<(typeof PREF_KEYS)[number], (v: unknown) => boolean> = {
  watch: (v) => isRecord(v) && Object.entries(v).every(([k, x]) => LEAGUES.test(k) && ids(x)),
  notices: (v) => isRecord(v) && Object.entries(v).every(([k, x]) => LEAGUES.test(k) && ids(x)),
  chatRead: (v) => isRecord(v) && Object.entries(v).every(([k, x]) => LEAGUES.test(k) && time(x)),
  inboxSeen: (v) => isRecord(v) && Object.entries(v).every(([k, x]) => LEAGUES.test(k) && time(x)),
  releaseSeen: (v) => isRecord(v) && Object.entries(v).every(([k, x]) => LEAGUES.test(k) && time(x)),
  recapSeen: time,
};

export async function getPrefs(store: AuthStore, manager: string): Promise<AuthResult> {
  return { status: 200, body: { prefs: await store.getPrefs(manager) } };
}

export async function savePrefs(store: AuthStore, manager: string, body: Record<string, unknown>): Promise<AuthResult> {
  const patch: Prefs = {};
  for (const [k, v] of Object.entries(body)) {
    const shape = SHAPES[k as keyof typeof SHAPES];
    if (!shape) return fail(400, `Unknown setting: ${k}.`);
    if (!shape(v)) return fail(400, `That ${k} setting isn't valid.`);
    (patch as Record<string, unknown>)[k] = v;
  }
  const saved = await store.getPrefs(manager);
  const changed = mergePrefs(saved, patch);
  const all = { ...saved, ...changed };
  if (JSON.stringify(all).length > MAX_PREFS_BYTES) return fail(413, "That's more than your settings can hold.");
  await store.putPrefs(manager, changed);
  return { status: 200, body: { prefs: all } };
}
