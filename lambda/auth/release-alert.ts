import { COMMISSIONER } from "../../src/content/managers";
import { leagueReleases, secondReleases, type Release } from "../../src/content/releaseNotes";
import { versionNumber } from "../../src/lib/releases";
import type { AuthStore } from "./core";
import { deliver, type Note } from "./notify";

// Tells the commissioner when a new version of the app is live. The release notes come with this code, and it's
// deployed after the site, so the first minute that finds a newer release here is the first it can be opened.

const SITES = [
  { key: "alert-release-league", prefix: "v", releases: leagueReleases, url: "/#releases" },
  { key: "alert-release-ss", prefix: "SS v", releases: secondReleases, url: "/ss.html#releases" },
] as const;

/** Stores already up to date: the releases can't change until this code does, so they needn't be read every minute. */
const done = new WeakSet<AuthStore>();

const dayOf = (now: number) => new Date(now).toLocaleDateString("en-CA", { timeZone: "America/Denver" });

/** What's new, a line each: "• Share the finals intros". */
const titles = (releases: readonly Release[]) =>
  [...new Set(releases.flatMap((r) => [...r.features, ...r.changes, ...r.fixes]).map((n) => `• ${n.title}`))];

/**
 * One note for everything that went live together. Saved before it's sent, so no version is told twice,
 * and going back to an older one says nothing. The first time, it's only about a release from today.
 */
export async function releaseAlert(
  store: AuthStore,
  now = Date.now(),
  sites: readonly { key: string; prefix: string; releases: readonly Release[]; url: string }[] = SITES,
): Promise<void> {
  if (done.has(store)) return;
  const { seen } = await store.getSockets();
  const fresh: { version: string; url: string; releases: readonly Release[] }[] = [];
  for (const { key, prefix, releases, url } of sites) {
    const newest = releases[0];
    const told = seen[key] === undefined ? null : Number(seen[key]);
    if (told !== null && versionNumber(newest.version) <= told) continue;
    await store.setSeen(key, String(versionNumber(newest.version)));
    const missed = releases.filter((r) => (told === null ? r === newest && r.date === dayOf(now) : versionNumber(r.version) > told));
    if (missed.length) fresh.push({ version: `${prefix}${newest.version}`, url, releases: missed });
  }
  if (fresh.length) {
    const note: Note = {
      to: COMMISSIONER,
      title: `${fresh.map((f) => f.version).join(" and ")} ${fresh.length > 1 ? "are" : "is"} live 🚀`,
      body: titles(fresh.flatMap((f) => f.releases)).join("\n"),
      url: fresh[0].url,
    };
    await deliver(store, [note]);
  }
  done.add(store);
}
