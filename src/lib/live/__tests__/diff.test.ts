/**
 * Live points travel to open pages as changes: only what differs, and only onto the copy it follows.
 */
import { applyLiveDiff, hasChanges, liveDiff, matters } from "../diff";
import type { LiveGame, LivePoints } from "../types";

const game = (over: Partial<LiveGame> = {}): LiveGame => ({
  state: "in",
  detail: "Q2 4:12",
  period: 2,
  clock: 252,
  score: 7,
  oppScore: 3,
  ...over,
});
const file = (updatedAt: string, over: Partial<LivePoints> = {}): LivePoints => ({
  source: "ESPN",
  season: 2026,
  seasonType: 2,
  week: 16,
  updatedAt,
  games: { SF: game(), LAR: game({ score: 3, oppScore: 7 }) },
  players: { "george kittle|SF": { name: "George Kittle", team: "SF", points: 8.5, line: "35 Rec Yds" } },
  defenses: { LAR: { name: "LAR", team: "LAR", points: 4, line: "1 Sack" } },
  ...over,
});

it("sends only what changed, and says which file it follows", () => {
  const a = file("2026-12-24T18:00:00Z");
  const b = file("2026-12-24T18:00:05Z", {
    players: {
      ...a.players,
      "george kittle|SF": { name: "George Kittle", team: "SF", points: 14.5, line: "35 Rec Yds, 1 Rec TD" },
    },
  });
  const d = liveDiff(a, b)!;
  expect(d).toEqual({
    type: "points",
    since: a.updatedAt,
    updatedAt: b.updatedAt,
    season: 2026,
    seasonType: 2,
    week: 16,
    players: { "george kittle|SF": b.players["george kittle|SF"] },
  });
  expect(applyLiveDiff(a, d)).toEqual(b);
});

it("a page holding another copy can't use it, and a new week isn't a change at all", () => {
  const a = file("2026-12-24T18:00:00Z");
  const b = file("2026-12-24T18:00:05Z", { games: { ...a.games, SF: game({ clock: 200 }) } });
  const d = liveDiff(a, b)!;
  expect(applyLiveDiff(file("2026-12-24T17:59:55Z"), d)).toBeNull();
  expect(applyLiveDiff(null, d)).toBeNull();
  expect(liveDiff(a, file("2026-12-31T18:00:00Z", { week: 17 }))).toBeNull();
  expect(liveDiff(null, a)).toBeNull();
});

it("a clock that only ticked on can wait; points, scores and quarters can't", () => {
  const a = file("2026-12-24T18:00:00Z");
  const clock = liveDiff(a, file("t1", { games: { ...a.games, SF: game({ clock: 200, detail: "Q2 3:20" }) } }))!;
  expect(hasChanges(clock)).toBe(true);
  expect(matters(a, clock)).toBe(false);
  expect(matters(a, liveDiff(a, file("t1", { games: { ...a.games, SF: game({ score: 14 }) } }))!)).toBe(true);
  expect(matters(a, liveDiff(a, file("t1", { games: { ...a.games, SF: game({ period: 3 }) } }))!)).toBe(true);
  expect(matters(a, liveDiff(a, file("t1", { games: { ...a.games, SF: game({ state: "post" }) } }))!)).toBe(true);
  const sack = liveDiff(a, file("t1", { defenses: { LAR: { ...a.defenses.LAR, points: 5 } } }))!;
  expect(matters(a, sack)).toBe(true);
  // Just a new time: the minute's run, which writes the file even when nothing moved.
  expect(hasChanges(liveDiff(a, file("t1"))!)).toBe(false);
});
