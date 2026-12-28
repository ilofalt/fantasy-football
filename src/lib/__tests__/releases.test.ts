import { leagueReleases, secondReleases, type Release } from "@/content/releaseNotes";
import { unseenReleases, versionNumber } from "../releases";

const release = (version: string): Release => ({ version, date: "2027-01-01", features: [], changes: [], fixes: [] });

it("counts 1.10 as newer than 1.9, and 2.0 as newer than both", () => {
  const order = ["1.0", "1.9", "1.10", "2.0"].map(versionNumber);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
});

it("shows everything since the last release closed, or only the newest the first time", () => {
  const list = ["1.10", "1.9", "1.8"].map(release);
  const shown = (seen?: number) => unseenReleases(list, seen).map((r) => r.version);
  expect(shown()).toEqual(["1.10"]);
  expect(shown(versionNumber("1.8"))).toEqual(["1.10", "1.9"]);
  expect(shown(versionNumber("1.10"))).toEqual([]);
});

it.each([
  ["league", leagueReleases],
  ["Second Season", secondReleases],
])("the %s list is newest first, with something in every release", (_, list) => {
  const numbers = list.map((r) => versionNumber(r.version));
  expect(numbers).toEqual([...new Set(numbers)].sort((a, b) => b - a));
  for (const r of list) {
    expect(r.version).toMatch(/^\d+\.\d+$/);
    expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.features.length + r.changes.length + r.fixes.length).toBeGreaterThan(0);
  }
});
