/**
 * @jest-environment node
 *
 * The quick checks between the minute's runs: a game reads ESPN again only when something happened in it
 * (or it's been a while), so checking every few seconds stays light on ESPN.
 */
import { forgetOtherGames, quickScorer, scoreEvent, type EspnScoreboard } from "../espn";

let reads: string[] = [];
const EMPTY_SUMMARY = {
  header: { competitions: [{ competitors: [] }] },
  boxscore: { players: [], teams: [] },
  drives: { previous: [] },
};

beforeEach(() => {
  reads = [];
  forgetOtherGames({ events: [] } as unknown as EspnScoreboard);
  global.fetch = jest.fn(async (url: string) => {
    reads.push(String(url).includes("/plays") ? "plays" : "summary");
    return {
      ok: true,
      json: async () => (String(url).includes("/plays") ? { count: 0, pageCount: 1, items: [] } : EMPTY_SUMMARY),
    };
  }) as unknown as typeof fetch;
});

/** ESPN's scoreboard with one game: its last play, its score, and whether it's on. */
function board(lastPlay: string, score = "0", state: "in" | "post" = "in"): EspnScoreboard {
  return {
    season: { year: 2026, type: 2 },
    week: { number: 16 },
    events: [
      {
        id: "1",
        date: "2026-12-24T18:00:00Z",
        status: { type: { state }, period: 2, clock: 300 },
        competitions: [
          {
            competitors: [
              { team: { abbreviation: "SF" }, score },
              { team: { abbreviation: "LAR" }, score: "0" },
            ],
            situation: { lastPlay: { id: lastPlay } },
          },
        ],
      },
    ],
  };
}

const T = 1_000_000_000;
/** The minute's run reads both feeds of every game. */
async function minuteRun(b: EspnScoreboard) {
  await scoreEvent("1", b.events[0], T);
  reads = [];
}
const check = (b: EspnScoreboard, at: number) => quickScorer(b, T + at)("1");

it("reads nothing while nothing happens, then the box score once a while to be sure", async () => {
  await minuteRun(board("p1"));
  await check(board("p1"), 5_000);
  await check(board("p1"), 10_000);
  await check(board("p1"), 15_000);
  expect(reads).toEqual([]);
  await check(board("p1"), 20_000);
  expect(reads).toEqual(["summary"]);
});

it("after a new play, reads the box score each check for a few seconds (ESPN's lags), not the play-by-play", async () => {
  await minuteRun(board("p1"));
  await check(board("p2"), 5_000);
  await check(board("p2"), 10_000);
  await check(board("p2"), 15_000);
  expect(reads).toEqual(["summary", "summary", "summary"]);
  reads = [];
  await check(board("p2"), 25_000);
  expect(reads).toEqual([]);
});

it("after a score, reads the play-by-play too (field goal distances, 2-point tries), but not every check", async () => {
  await minuteRun(board("p1"));
  await check(board("p2", "3"), 5_000);
  expect(reads).toEqual(["summary"]); // the play-by-play was read 5 seconds ago
  reads = [];
  await check(board("p3", "3"), 10_000);
  expect(reads.sort()).toEqual(["plays", "summary"]);
  reads = [];
  await check(board("p4", "3"), 15_000);
  expect(reads).toEqual(["summary"]);
});

it("reads the play-by-play at least once a minute while the game is on", async () => {
  await minuteRun(board("p1"));
  await check(board("p1"), 60_000);
  expect(reads.sort()).toEqual(["plays", "summary"]);
});

it("leaves a finished game to the minute's run", async () => {
  await minuteRun(board("p9", "21", "post"));
  await check(board("p9", "21", "post"), 30_000);
  await check(board("p9", "21", "post"), 90_000);
  expect(reads).toEqual([]);
});

it("reads a game once more the moment it ends, for a walk-off score's stats, then leaves it", async () => {
  await minuteRun(board("p8", "21"));
  // The kick is good as time runs out: final, a new play and 3 more points all in the same check.
  await check(board("p9", "24", "post"), 5_000);
  expect(reads.sort()).toEqual(["plays", "summary"]);
  reads = [];
  await check(board("p9", "24", "post"), 10_000);
  await check(board("p9", "24", "post"), 30_000);
  expect(reads).toEqual([]);
});

it("reads again when the same check asks twice (trying again after a bad answer), or the game is new", async () => {
  await minuteRun(board("p1"));
  const score = quickScorer(board("p1"), T + 5_000);
  await score("1");
  expect(reads).toEqual([]);
  await score("1");
  expect(reads.sort()).toEqual(["plays", "summary"]);
  reads = [];
  forgetOtherGames({ events: [] } as unknown as EspnScoreboard);
  await check(board("p1"), 10_000);
  expect(reads.sort()).toEqual(["plays", "summary"]);
});
