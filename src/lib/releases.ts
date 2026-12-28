import type { Release } from "@/content/releaseNotes";

/** A version as one number that sorts right: 1.0.1 is after 1.0, and 1.10 after 1.9.4. This is what's saved as seen. */
export function versionNumber(version: string): number {
  const [major, minor, patch = 0] = version.split(".").map(Number);
  return major * 1_000_000 + minor * 1_000 + patch;
}

/** Saved on Dec 28, 2026, before there was a third number: 1.0, and the 1.1 that became 1.0.1. */
const EARLY: Record<number, string> = { 10_000: "1.0", 10_001: "1.0.1" };

/** What to greet a manager with: every release since the last one he closed, or just the newest if he never has. */
export function unseenReleases(releases: readonly Release[], seen: number | undefined): readonly Release[] {
  if (seen === undefined) return releases.slice(0, 1);
  const last = seen in EARLY ? versionNumber(EARLY[seen]) : seen;
  return releases.filter((r) => versionNumber(r.version) > last);
}
