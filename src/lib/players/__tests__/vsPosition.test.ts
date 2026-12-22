import { matchupTone, ordinal, vsPosition } from "../vsPosition";
import type { SeasonGame, SeasonPoints } from "../../live/season";

const pool = [
  { name: "Ace Runner", pos: "RB", team: "DAL" },
  { name: "Bo Back", pos: "RB", team: "NYG" },
  { name: "Cy Catcher", pos: "WR", team: "DAL" },
  { name: "Dee Kicker", pos: "K", team: "KC" },
  { name: "Ed Rusher", pos: "RB", team: "KC" },
  { name: "Same Name", pos: "QB", team: "LV" },
  { name: "Same Name", pos: "WR", team: "KC" },
  { name: "Cowboys", pos: "DEF", team: "DAL" },
];
const game = (
  players: Record<string, number>,
  defenses: Record<string, number>,
  extra: Partial<SeasonGame> = {},
): SeasonGame => ({ week: 1, players, defenses, ...extra });
const season = (games: SeasonGame[]): SeasonPoints => ({
  season: 2026,
  games: Object.fromEntries(games.map((g, i) => [String(i), g])),
  weeksDone: [],
  updatedAt: "",
});

test("ranks each defense by the points a game it gives up to a position, most given up first", () => {
  const t = vsPosition(
    season([
      // DAL at NYG: NYG gives up 20 to DAL's RB, DAL gives up 5 to NYG's RB.
      game({ "ace runner": 20, "bo back": 5, "cy catcher": 12 }, { DAL: 3, NYG: 8 }),
      // KC at LV: LV gives up 30 to KC's RB.
      game({ "ed rusher": 30, "dee kicker": 9, "same name": 40 }, { KC: 1, LV: 2 }),
    ]),
    pool,
  );
  // LV gave up the most to running backs: the easiest matchup, 1st.
  expect(t.LV.RB).toEqual({ allowed: 30, games: 1, rank: 1 });
  expect(t.NYG.RB).toEqual({ allowed: 20, games: 1, rank: 2 });
  expect(t.DAL.RB).toEqual({ allowed: 5, games: 1, rank: 3 });
  expect(t.KC.RB).toEqual({ allowed: 0, games: 1, rank: 4 });
  expect(t.NYG.WR?.allowed).toBe(12);
  expect(t.LV.K?.allowed).toBe(9);
  // Defense points scored against a team's offense: NYG's defense scored 8 against DAL.
  expect(t.DAL.DEF?.allowed).toBe(8);
  // A name two players share isn't counted for anyone.
  expect(t.KC.QB?.allowed ?? 0).toBe(0);
  expect(t.LV.WR?.allowed ?? 0).toBe(0);
});

test("averages over games played and leaves out games ESPN is still filling in", () => {
  const t = vsPosition(
    season([
      game({ "ace runner": 20 }, { DAL: 0, NYG: 0 }),
      game({ "ace runner": 10 }, { DAL: 0, NYG: 0 }),
      game({ "ace runner": 99 }, { DAL: 0, NYG: 0 }, { checks: -1 }),
    ]),
    pool,
  );
  expect(t.NYG.RB).toMatchObject({ allowed: 15, games: 2 });
});

test("ordinals and how a rank reads", () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 31, 32].map(ordinal)).toEqual([
    "1st",
    "2nd",
    "3rd",
    "4th",
    "11th",
    "12th",
    "13th",
    "21st",
    "22nd",
    "31st",
    "32nd",
  ]);
  expect(matchupTone(2)).toBe("good");
  expect(matchupTone(8)).toBe("good");
  expect(matchupTone(31)).toBe("bad");
  expect(matchupTone(25)).toBe("bad");
  expect(matchupTone(16)).toBe("even");
});
