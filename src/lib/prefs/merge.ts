import type { Prefs } from "./types";

/** Times only move forward: an older tab saving late can't mark things unread again. */
const later = (a: unknown, b: unknown) => Math.max(Number(a) || 0, Number(b) || 0);

/** The settings that change when `patch` is folded into `saved` (the server and the page both use this). */
export function mergePrefs(saved: Prefs, patch: Prefs): Prefs {
  const out: Prefs = {};
  if (patch.watch) out.watch = { ...saved.watch, ...patch.watch };
  if (patch.notices) out.notices = { ...saved.notices, ...patch.notices };
  if (patch.chatRead)
    out.chatRead = Object.fromEntries(
      [...new Set([...Object.keys(saved.chatRead ?? {}), ...Object.keys(patch.chatRead)])].map((k) => [
        k,
        later(saved.chatRead?.[k], patch.chatRead?.[k]),
      ]),
    );
  if (patch.inboxSeen)
    out.inboxSeen = Object.fromEntries(
      [...new Set([...Object.keys(saved.inboxSeen ?? {}), ...Object.keys(patch.inboxSeen)])].map((k) => [
        k,
        later(saved.inboxSeen?.[k], patch.inboxSeen?.[k]),
      ]),
    );
  if (patch.releaseSeen)
    out.releaseSeen = Object.fromEntries(
      [...new Set([...Object.keys(saved.releaseSeen ?? {}), ...Object.keys(patch.releaseSeen)])].map((k) => [
        k,
        later(saved.releaseSeen?.[k], patch.releaseSeen?.[k]),
      ]),
    );
  if (patch.recapSeen !== undefined) out.recapSeen = later(saved.recapSeen, patch.recapSeen);
  return out;
}
