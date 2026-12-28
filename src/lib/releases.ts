import type { Release } from "@/content/releaseNotes";

/** A version as one number that sorts right: "1.10" comes after "1.9". This is what's saved as seen. */
export function versionNumber(version: string): number {
  const [major, minor] = version.split(".").map(Number);
  return major * 10_000 + minor;
}

/** What to greet a manager with: every release since the last one he closed, or just the newest if he never has. */
export function unseenReleases(releases: readonly Release[], seen: number | undefined): readonly Release[] {
  return seen === undefined ? releases.slice(0, 1) : releases.filter((r) => versionNumber(r.version) > seen);
}
