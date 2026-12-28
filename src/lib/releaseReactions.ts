import { leagueReleases, secondReleases, type Release, type ReleaseNote } from "@/content/releaseNotes";
import { reactionOf, type ReactionId } from "@/lib/beta/chat";

// Reactions to release notes: each manager can leave one of the chat's reactions on each note ("🔥 on Big plays").
// The league site and the beta share theirs, like their list; Second Season has its own.

export type ReleaseSite = "league" | "ss";

/** One note of one release: "1.2.0/Big plays on your matchup". */
export const noteKey = (release: Pick<Release, "version">, note: Pick<ReleaseNote, "title">) =>
  `${release.version}/${note.title}`;

/** Everyone's reactions: note → manager → reaction. */
export type ReleaseReactions = Record<string, Record<string, ReactionId>>;

/** A note that's on this site's list. */
export function isNote(site: ReleaseSite, key: string): boolean {
  return (site === "ss" ? secondReleases : leagueReleases).some((r) =>
    [...r.features, ...r.changes, ...r.fixes].some((n) => noteKey(r, n) === key),
  );
}

/** Each manager's own (manager → note → reaction), turned around to go under each note. */
export function byNote(picks: Record<string, Record<string, string>>): ReleaseReactions {
  const out: ReleaseReactions = {};
  for (const [manager, notes] of Object.entries(picks))
    for (const [key, id] of Object.entries(notes)) {
      const r = reactionOf(id);
      if (r) (out[key] ??= {})[manager] = r.id;
    }
  return out;
}

/** His reactions with this one added, swapped in, or (the same one again) taken back. */
export function togglePick(mine: Record<string, string>, key: string, reaction: ReactionId): Record<string, string> {
  const next = { ...mine };
  if (next[key] === reaction) delete next[key];
  else next[key] = reaction;
  return next;
}
