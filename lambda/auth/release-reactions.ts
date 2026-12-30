import { reactionOf } from "../../src/lib/beta/chat";
import { byNote, isNote, togglePick, type ReleaseSite } from "../../src/lib/releaseReactions";
import { postReleaseReaction } from "./beta-chat";
import type { AuthResult, AuthStore } from "./core";

// Reactions to release notes (src/lib/releaseReactions.ts). The league site and the beta share one set (/api/beta);
// Second Season has its own (/api/ss, whose store is secondStore's). Each manager's are saved apart, so two
// people reacting at once never undo each other.

const siteOf = (store: AuthStore): ReleaseSite => (store.site === "ss" ? "ss" : "league");
const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });

export async function getReleaseReactions(store: AuthStore): Promise<AuthResult> {
  return { status: 200, body: { reactions: byNote(await store.getReleaseReactions(siteOf(store))) } };
}

/** Adds his reaction to a note, swaps it, or (the same one again) takes it back. Answers with everyone's. */
export async function reactRelease(
  store: AuthStore,
  manager: string,
  body: { note?: unknown; reaction?: unknown },
): Promise<AuthResult> {
  const site = siteOf(store);
  const r = reactionOf(typeof body.reaction === "string" ? body.reaction : undefined);
  if (!r) return fail(400, "Pick a reaction.");
  if (typeof body.note !== "string" || !isNote(site, body.note)) return fail(400, "That note isn't there any more.");
  const all = await store.getReleaseReactions(site);
  const mine = togglePick(all[manager] ?? {}, body.note, r.id);
  await store.putReleaseReactions(site, manager, mine);
  // Every reaction shows in the League Chat too. The reaction itself is saved either way.
  try {
    await postReleaseReaction(store, manager, body.note, mine[body.note] ?? null);
  } catch (e) {
    console.error("release reaction to chat", e);
  }
  return { status: 200, body: { reactions: byNote({ ...all, [manager]: mine }) } };
}
