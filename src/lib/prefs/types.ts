// A manager's settings that follow them from device to device, saved on the server (PREFS#<manager>)
// instead of in one browser. The page reads them through usePrefs (src/components/PrefsProvider.tsx).

export interface Prefs {
  /** Players on the watch list, by league ("beta", "ss"). */
  watch?: Record<string, string[]>;
  /** The newest chat message read, by chat ("beta" is the league chat, shared with the league site; "ss"), ms. */
  chatRead?: Record<string, number>;
  /** League notices dismissed (stat corrections), by league: each notice's key. */
  notices?: Record<string, string[]>;
  /** The newest weekly recap dismissed. */
  recapSeen?: number;
  /** When the inbox was last opened, by site ("league", "beta", "ss"), ms. */
  inboxSeen?: Record<string, number>;
  /** The newest release notes closed, by list ("league" is the league site and the beta; "ss"): versionNumber. */
  releaseSeen?: Record<string, number>;
}

export const PREF_KEYS = [
  "watch",
  "chatRead",
  "notices",
  "recapSeen",
  "inboxSeen",
  "releaseSeen",
] as const satisfies readonly (keyof Prefs)[];

/** The most a manager's settings can take, so nobody fills the table. */
export const MAX_PREFS_BYTES = 40_000;
