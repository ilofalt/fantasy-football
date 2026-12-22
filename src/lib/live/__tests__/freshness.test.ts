import { ago, freshness } from "../freshness";
import type { LiveGame, LivePoints } from "../types";

const NOW = Date.UTC(2026, 11, 20, 19, 0);
const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString();
const game = (state: LiveGame["state"], opp: string, extra: Partial<LiveGame> = {}): LiveGame => ({
  state,
  detail: "",
  opp,
  ...extra,
});
const live = (games: Record<string, LiveGame>, updatedMsAgo = 40_000): LivePoints => ({
  source: "ESPN",
  season: 2026,
  seasonType: 2,
  week: 16,
  updatedAt: iso(updatedMsAgo),
  games,
  players: {},
  defenses: {},
});

test("says nothing when no game is on", () => {
  expect(freshness(null, NOW)).toBeNull();
  expect(freshness(live({ DAL: game("post", "NYG"), NYG: game("post", "DAL") }), NOW)).toBeNull();
});

test("says how long ago the points were updated while a game is on", () => {
  expect(freshness(live({ DAL: game("in", "NYG"), NYG: game("in", "DAL") }), NOW)).toEqual({
    level: "ok",
    text: "Live points updated 40s ago",
  });
});

test("warns when the file itself has stopped updating", () => {
  const f = freshness(live({ DAL: game("in", "NYG") }, 7 * 60_000), NOW);
  expect(f?.level).toBe("behind");
  expect(f?.text).toMatch(/since 7 min ago/);
});

test("names a game ESPN is behind on, once, with how old its points are", () => {
  const f = freshness(
    live({
      DAL: game("in", "NYG", { pointsAt: iso(4 * 60_000) }),
      NYG: game("in", "DAL", { pointsAt: iso(4 * 60_000) }),
      KC: game("in", "LV"),
      LV: game("in", "KC"),
    }),
    NOW,
  );
  expect(f).toEqual({ level: "slow", text: "ESPN is slow on DAL–NYG: those points are from 4 min ago." });
});

test("counts the other games ESPN is behind on", () => {
  const f = freshness(
    live({
      DAL: game("in", "NYG", { pointsAt: iso(4 * 60_000) }),
      NYG: game("in", "DAL", { pointsAt: iso(4 * 60_000) }),
      KC: game("in", "LV", { pointsAt: iso(2 * 60_000) }),
      LV: game("in", "KC", { pointsAt: iso(2 * 60_000) }),
    }),
    NOW,
  );
  expect(f?.text).toBe("ESPN is slow on DAL–NYG and 1 more game: those points are from 4 min ago.");
});

test("ago reads naturally", () => {
  expect(ago(5_000)).toBe("5s ago");
  expect(ago(90_000)).toBe("2 min ago");
  expect(ago(65 * 60_000)).toBe("1 hr 5 min ago");
  expect(ago(-1000)).toBe("0s ago");
});

describe("the scoreboard Lambda", () => {
  // Imported here so the tests above don't need the Lambda's code.
  const { buildLivePoints } = jest.requireActual(
    "../../../../lambda/scoreboard/espn",
  ) as typeof import("../../../../lambda/scoreboard/espn");
  const board = {
    season: { year: 2026, type: 2 },
    week: { number: 16 },
    events: [
      {
        id: "9",
        date: "2026-12-20T18:00Z",
        status: { type: { state: "in", shortDetail: "Q2 4:00" } },
        competitions: [
          {
            competitors: [
              { team: { abbreviation: "DAL" }, homeAway: "home", score: "7" },
              { team: { abbreviation: "NYG" }, homeAway: "away", score: "3" },
            ],
          },
        ],
      },
    ],
  } as Parameters<typeof buildLivePoints>[0];
  const dst = (team: string, points: number) => ({ name: `${team} D/ST`, team, points, line: "" });
  const scored = async () => ({ players: [], defenses: [dst("DAL", 4), dst("NYG", 1)] });
  const failing = async () => {
    throw new Error("ESPN is down");
  };

  beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it("marks a game ESPN didn't answer for with when its points are from, and keeps that time while it stays down", async () => {
    const first = await buildLivePoints(board, new Date(NOW - 120_000), null, scored as never);
    expect(first.games.DAL.pointsAt).toBeUndefined();
    const second = await buildLivePoints(board, new Date(NOW - 60_000), first, failing as never);
    expect(second.games.DAL.pointsAt).toBe(first.updatedAt);
    expect(second.defenses.DAL.points).toBe(4);
    const third = await buildLivePoints(board, new Date(NOW), second, failing as never);
    expect(third.games.NYG.pointsAt).toBe(first.updatedAt);
    expect(freshness(third, NOW)).toEqual({
      level: "slow",
      text: "ESPN is slow on DAL–NYG: those points are from 2 min ago.",
    });
    // Back to normal once ESPN answers.
    expect(
      (await buildLivePoints(board, new Date(NOW + 60_000), third, scored as never)).games.DAL.pointsAt,
    ).toBeUndefined();
  });
});
