import { leagueReleases, secondReleases, type Release } from "@/content/releaseNotes";
import { unseenReleases, versionNumber } from "../releases";

const release = (version: string): Release => ({ version, date: "2027-01-01", features: [], changes: [], fixes: [] });

it("sorts versions: fixes after their release, 1.10 after 1.9, and 2.0 after everything", () => {
  const order = ["1.0.0", "1.0.1", "1.0.12", "1.1.0", "1.9.4", "1.10.0", "2.0.0"].map(versionNumber);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
});

it("shows everything since the last release closed, or all of them the first time", () => {
  const list = ["1.10.0", "1.9.0", "1.8.0"].map(release);
  const shown = (seen?: number) => unseenReleases(list, seen).map((r) => r.version);
  expect(shown()).toEqual(["1.10.0", "1.9.0", "1.8.0"]);
  expect(shown(versionNumber("1.8.0"))).toEqual(["1.10.0", "1.9.0"]);
  expect(shown(versionNumber("1.10.0"))).toEqual([]);
});

it("knows what was closed before versions had a third number", () => {
  const list = ["1.1.0", "1.0.1", "1.0.0"].map(release);
  const shown = (seen: number) => unseenReleases(list, seen).map((r) => r.version);
  expect(shown(10_000)).toEqual(["1.1.0", "1.0.1"]);
  expect(shown(10_001)).toEqual(["1.1.0"]); // closed as "1.1", which is 1.0.1 now: 1.1.0 still shows
});

it.each([
  ["league", leagueReleases],
  ["Second Season", secondReleases],
])("the %s list is newest first, with something in every release", (_, list) => {
  const numbers = list.map((r) => versionNumber(r.version));
  expect(numbers).toEqual([...new Set(numbers)].sort((a, b) => b - a));
  for (const r of list) {
    expect(r.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.features.length + r.changes.length + r.fixes.length).toBeGreaterThan(0);
  }
});

it.each([
  ["league", leagueReleases],
  ["Second Season", secondReleases],
])("the %s list goes up one at a time: the third number, or a new minor or major from 0", (_, list) => {
  // Every release adds 1 to the third number, new features included. The minor and the major go up only when
  // Isaiah says so, and the third number starts again at 0 (AGENTS.md, "Versions and release notes").
  for (let i = 0; i + 1 < list.length; i++) {
    const [major, minor, fix] = list[i].version.split(".").map(Number);
    const [oldMajor, oldMinor, oldFix] = list[i + 1].version.split(".").map(Number);
    if (major === oldMajor && minor === oldMinor)
      expect(`${list[i].version} after ${list[i + 1].version}`).toBe(
        `${major}.${minor}.${oldFix + 1} after ${list[i + 1].version}`,
      );
    else expect(fix).toBe(0);
  }
});
