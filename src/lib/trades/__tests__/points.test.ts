import type { WeekData } from "@/lib/weekly/types";
import { stintPoints } from "@/lib/waivers/points";
import { missingWeeks, withPoints, type TradeSource } from "../points";

const player = (name: string, nflTeam: string, points: number, position = "WR") => ({
  name,
  position,
  nflTeam,
  slot: "WR",
  points,
  projected: 0,
  statLine: "",
  line: "",
});
const week = (n: number, teams: Record<string, ReturnType<typeof player>[]>): WeekData => ({
  week: n,
  updated: "",
  matchups: [],
  teams: Object.entries(teams).map(([manager, players]) => ({ manager, points: 0, projected: 0, players })),
});

// Week 7: KC is on a bye. Week 8: Moore was dropped and isn't on anyone's roster.
const weeks = [
  week(6, { Chris: [player("DJ Moore", "BUF", 10)], Daniel: [player("Zach Charbonnet", "SEA", 4)] }),
  week(7, { Chris: [player("DJ Moore", "KC", 0)], Daniel: [player("Zach Charbonnet", "SEA", 8)] }),
  week(8, { Daniel: [player("Zach Charbonnet", "SEA", 12)] }),
];
const isBye = (team: string, wk: number) => team === "KC" && wk === 7;

const source = (moorePoints?: Record<number, number>): TradeSource => ({
  id: "t",
  date: "2026-10-13",
  fromWeek: 6,
  verdict: null,
  headline: "",
  writeUp: [],
  sides: [
    { manager: "Chris", received: [{ name: "DJ Moore", position: "WR · BUF", points: moorePoints }] },
    { manager: "Daniel", received: [{ name: "Zach Charbonnet", position: "RB · SEA" }] },
  ],
});

describe("withPoints", () => {
  it("counts every week from the trade through the newest file", () => {
    expect(withPoints(source({ 8: 5 }), weeks, isBye).weeksCounted).toEqual([6, 7, 8]);
  });

  it("stops at its last week when it has one", () => {
    expect(withPoints({ ...source(), toWeek: 7 }, weeks, isBye).weeksCounted).toEqual([6, 7]);
    expect(withPoints({ ...source({ 8: 5 }), toWeek: 9 }, weeks, isBye).weeksCounted).toEqual([6, 7, 8]);
  });

  it("takes each week from the files, a bye as null (by the team he was on that week), and hand numbers for the rest", () => {
    const t = withPoints(source({ 8: 5 }), weeks, isBye);
    expect(t.sides[0].received[0].weeklyPointsSinceTrade).toEqual([10, null, 5]);
    expect(t.sides[1].received[0].weeklyPointsSinceTrade).toEqual([4, 8, 12]);
  });

  it("lists the weeks nothing gives a number for", () => {
    expect(missingWeeks(source(), weeks, isBye)).toEqual(["DJ Moore, Week 8"]);
    expect(missingWeeks(source({ 8: 0 }), weeks, isBye)).toEqual([]);
  });
});

describe("stintPoints", () => {
  const stint = { player: "Zach Charbonnet", position: "RB · SEA", manager: "Daniel", fromWeek: 7 };

  it("adds the weeks he was on that team's roster, from his first week", () => {
    expect(stintPoints(stint, weeks)).toEqual({ points: 20, weeksOnRoster: 2 });
  });

  it("stops at his last week and adds the weeks before the files", () => {
    expect(stintPoints({ ...stint, toWeek: 7, earlier: { points: 3.5, weeks: 2 } }, weeks)).toEqual({
      points: 11.5,
      weeksOnRoster: 3,
    });
  });

  it("only counts his own team", () => {
    expect(stintPoints({ ...stint, manager: "Chris" }, weeks)).toEqual({ points: 0, weeksOnRoster: 0 });
  });
});
