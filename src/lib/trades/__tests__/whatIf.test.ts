import type { HistoryGame } from "@/lib/history/types";
import type { WeekData, WeeklyPlayer } from "@/lib/weekly/types";
import type { Trade } from "../types";
import { whatIf } from "../whatIf";

// A four-team league. A sends B "Wr Gave" for "Rb Got" before Week 6.
const p = (name: string, position: string, slot: string, points: number, projected: number): WeeklyPlayer => ({
  name,
  position,
  nflTeam: "XX",
  slot,
  points,
  projected,
  statLine: "",
  line: "",
});

const week6: WeekData = {
  week: 6,
  updated: "",
  matchups: [
    ["A", "C"],
    ["B", "D"],
  ],
  teams: [
    {
      manager: "A",
      points: 35,
      projected: 0,
      players: [
        p("A Qb", "QB", "QB", 10, 10),
        p("Rb Got", "RB", "RB", 20, 12),
        p("A Wr", "WR", "WR", 5, 8),
        p("A Bench Rb", "RB", "BN", 7, 9),
      ],
    },
    {
      manager: "B",
      points: 29,
      projected: 0,
      players: [
        p("B Qb", "QB", "QB", 10, 10),
        p("B Rb", "RB", "RB", 4, 6),
        p("Wr Gave", "WR", "WR", 15, 10),
        p("B Bench Rb", "RB", "BN", 3, 5),
      ],
    },
    { manager: "C", points: 33, projected: 0, players: [p("C Qb", "QB", "QB", 33, 20)] },
    { manager: "D", points: 29.5, projected: 0, players: [p("D Qb", "QB", "QB", 29.5, 20)] },
  ],
};

// Week 15, a playoff game between the two.
const week15: WeekData = {
  ...week6,
  week: 15,
  matchups: [["A", "B"]],
};

const trade: Trade = {
  id: "a-b",
  date: "2026-10-10",
  weeksCounted: [6, 15],
  sides: [
    { manager: "A", received: [{ name: "Rb Got", position: "RB · XX", weeklyPointsSinceTrade: [20, 20] }] },
    { manager: "B", received: [{ name: "Wr Gave", position: "WR · XX", weeklyPointsSinceTrade: [15, 15] }] },
  ],
  verdict: "A",
  headline: "",
  writeUp: [],
};

const games: HistoryGame[] = [
  { year: 2026, week: 5, type: "regular", a: "A", aScore: 50, b: "B", bScore: 40 },
  { year: 2026, week: 5, type: "regular", a: "C", aScore: 30, b: "D", bScore: 20 },
  { year: 2026, week: 6, type: "regular", a: "A", aScore: 35, b: "C", bScore: 33 },
  { year: 2026, week: 6, type: "regular", a: "B", aScore: 29, b: "D", bScore: 29.5 },
];

test("rebuilds each lineup without the trade and finds the games it decided", () => {
  const [a, b] = whatIf(trade, [trade], [week6, week15], games, 2026);
  const a6 = a.weeks[0];
  // Rb Got's spot goes to A's bench RB (7), and Wr Gave (projected 10) starts over A Wr (8) for 15.
  expect(a6).toMatchObject({ week: 6, actual: 35, without: 32, opponent: "C", result: "W", resultWithout: "L" });
  expect(a6.changes).toEqual(["A Bench Rb in for Rb Got", "Wr Gave in for A Wr"]);
  // B has no other WR, so that spot is empty; Rb Got (projected 12) starts over B Rb (6).
  const b6 = b.weeks[0];
  expect(b6).toMatchObject({ actual: 29, without: 30, result: "L", resultWithout: "W" });
  expect(b6.changes).toEqual(["Rb Got in for B Rb", "Nobody in for Wr Gave"]);
  expect(a.winsGained).toBe(1);
  expect(b.winsGained).toBe(-1);
  expect(a.pointsGained).toBe(6); // 3 in each week
  // The standings without it: A 1-1 and 2nd, B 1-1 and 3rd.
  expect(a).toMatchObject({ record: "2-0", recordWithout: "1-1", seed: 1, seedWithout: 2 });
  expect(b).toMatchObject({ record: "0-2", recordWithout: "1-1", seed: 4, seedWithout: 3 });
});

test("a playoff game isn't compared when the trade changed the seeds", () => {
  const [a] = whatIf(trade, [trade], [week6, week15], games, 2026);
  const a15 = a.weeks[1];
  expect(a15).toMatchObject({ week: 15, postseason: true, opponent: "B", actual: 35, without: 32, result: "W" });
  expect(a15.resultWithout).toBeNull();
  // And it doesn't count toward wins.
  expect(a.winsGained).toBe(1);
});

test("the trade partner's score moves too when they play each other", () => {
  const sameSeeds = games.filter((g) => g.week === 5);
  const [a, b] = whatIf(trade, [trade], [week6, week15], sameSeeds, 2026);
  // Only Week 5 in the standings, so the seeds can't change and the playoff game counts.
  expect(a.weeks[1]).toMatchObject({ oppActual: 29, oppWithout: 30, without: 32, result: "W", resultWithout: "W" });
  expect(b.weeks[1]).toMatchObject({ oppActual: 35, oppWithout: 32, result: "L", resultWithout: "L" });
});

test("stops when a manager trades one of the players on", () => {
  const later: Trade = {
    ...trade,
    id: "a-c",
    weeksCounted: [15],
    sides: [
      { manager: "C", received: [{ name: "Rb Got", position: "RB · XX", weeklyPointsSinceTrade: [20] }] },
      { manager: "A", received: [{ name: "C Qb", position: "QB · XX", weeklyPointsSinceTrade: [33] }] },
    ],
  };
  const [a, b] = whatIf(trade, [trade, later], [week6, week15], games, 2026);
  expect(a.weeks.map((w) => w.week)).toEqual([6]);
  expect(a.stopped).toBe("Through Week 14: A traded Rb Got to C after that.");
  expect(b.weeks.map((w) => w.week)).toEqual([6, 15]);
  expect(b.stopped).toBeNull();
});
