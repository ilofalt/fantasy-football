import { pointsRace } from "@/content/pointsRace";
import { standings } from "@/content/standings";
import type { WeekMatchups } from "@/lib/matchups/types";
import { seedTeams } from "@/lib/playoffs/seed";
import type { Results, WeekResult } from "@/lib/season/auto";
import { betHeading, outcomeOf, race, sidesOf, spreadText, validLine, winnerOf } from "../kinds";
import { type Bet, leaderboard, settledNet } from "../types";

const seeded = seedTeams(standings);
const seed = (n: number) => seeded.find((t) => t.seed === n)!.manager;

const week = (w: number, scores: Record<string, number>, how: Partial<WeekResult> = {}): Results => ({
  [String(w)]: { week: w, scores, players: {}, official: false, corrected: true, ...how },
});

const bet = (over: Partial<Bet>): Bet => ({
  id: "b",
  week: 16,
  matchupId: "m",
  teams: ["Isaiah", "Raymond"],
  pick: "Isaiah",
  amount: 10,
  bettor: "Chris",
  taker: "Noah",
  status: "matched",
  offeredBy: "Chris",
  winner: null,
  createdAt: 1,
  ...over,
});

describe("what each side backs", () => {
  it("reads every kind both ways", () => {
    expect(sidesOf(bet({}))).toEqual({ bettor: "Isaiah beats Raymond", taker: "Raymond beats Isaiah" });
    expect(sidesOf(bet({ kind: "spread", line: -6.5 }))).toEqual({
      bettor: "Isaiah beats Raymond by more than 6.5",
      taker: "Raymond wins, or loses to Isaiah by less than 6.5",
    });
    expect(sidesOf(bet({ kind: "spread", line: 3.5 })).bettor).toBe(
      "Isaiah wins, or loses to Raymond by less than 3.5",
    );
    expect(sidesOf(bet({ kind: "total", line: 120.5, side: "under" }))).toEqual({
      bettor: "Isaiah scores under 120.5",
      taker: "Isaiah scores over 120.5",
    });
    expect(sidesOf(bet({ kind: "season", pick: "Ethan", line: 2094.91, side: "over" })).bettor).toBe(
      "Ethan ends the season over 2,094.91 points",
    );
    expect(sidesOf(bet({ kind: "top", side: "yes" })).bettor).toBe("Isaiah has the week's top score");
    expect(sidesOf(bet({ kind: "champion", pick: "Ethan", side: "no" }))).toEqual({
      bettor: "Ethan doesn't win the title",
      taker: "Ethan wins the title",
    });
    expect(sidesOf(bet({ kind: "toilet", pick: "Noah", side: "yes" })).bettor).toBe("Noah loses the Toilet Bowl");
  });

  it("heads futures as the season's, the rest by week", () => {
    expect(betHeading(bet({}))).toBe("Week 16 · Who wins");
    expect(betHeading(bet({ kind: "champion", week: 17 }))).toBe("Season · Wins the title");
    expect(spreadText(-6.5)).toBe("−6.5");
    expect(spreadText(3)).toBe("+3");
  });

  it("takes lines to the hundredth", () => {
    expect(validLine(2094.91, 5000)).toBe(true);
    expect(validLine(120.5, 400)).toBe(true);
    expect(validLine(1.234, 400)).toBe(false);
    expect(validLine(500, 400)).toBe(false);
    expect(validLine("120", 400)).toBe(false);
  });
});

describe("how a bet settles", () => {
  const scores = { Isaiah: 120, Raymond: 110, Matthew: 140, Ethan: 90 };

  it("waits for Yahoo's score or Tuesday's corrections", () => {
    expect(outcomeOf(bet({}), week(16, scores, { corrected: false }))).toBeNull();
    expect(outcomeOf(bet({}), {})).toBeNull();
    expect(outcomeOf(bet({}), week(16, scores))).toBe("bettor");
  });

  it("winner and spread, with a push right on the line", () => {
    expect(outcomeOf(bet({ pick: "Raymond" }), week(16, scores))).toBe("taker");
    expect(outcomeOf(bet({ kind: "spread", line: -8.5 }), week(16, scores))).toBe("bettor");
    expect(outcomeOf(bet({ kind: "spread", line: -11.5 }), week(16, scores))).toBe("taker");
    expect(outcomeOf(bet({ kind: "spread", line: -9.5 }), week(16, scores))).toBeNull();
    expect(outcomeOf(bet({ kind: "spread", line: -10 }), week(16, scores, { official: true }))).toBe("push");
    expect(outcomeOf(bet({ kind: "spread", pick: "Raymond", line: 11.5 }), week(16, scores))).toBe("bettor");
  });

  it("leaves a margin under a point to Yahoo's own score", () => {
    expect(outcomeOf(bet({ kind: "total", line: 119.5, side: "over" }), week(16, scores))).toBeNull();
    expect(outcomeOf(bet({ kind: "total", line: 119.5, side: "over" }), week(16, scores, { official: true }))).toBe(
      "bettor",
    );
    expect(outcomeOf(bet({ kind: "total", line: 115.5, side: "under" }), week(16, scores))).toBe("taker");
  });

  it("top score: a share of it counts", () => {
    const top = (pick: string, side: "yes" | "no") => outcomeOf(bet({ kind: "top", pick, side }), week(16, scores));
    expect(top("Matthew", "yes")).toBe("bettor");
    expect(top("Matthew", "no")).toBe("taker");
    expect(top("Isaiah", "yes")).toBe("taker");
    const tied = week(16, { ...scores, Ethan: 140 }, { official: true });
    expect(outcomeOf(bet({ kind: "top", pick: "Ethan", side: "yes" }), tied)).toBe("bettor");
    expect(
      outcomeOf(bet({ kind: "top", pick: "Ethan", side: "yes" }), week(16, { ...scores, Ethan: 139.5 })),
    ).toBeNull();
  });

  it("the title: a team that's out loses it right away, and the final decides the rest", () => {
    const [s1, s2, s4, s6] = [seed(1), seed(2), seed(4), seed(6)];
    expect([...race("champion", {}).alive].sort()).toEqual([s1, s2, s4, s6].sort());
    expect(outcomeOf(bet({ kind: "champion", week: 17, pick: seed(3), side: "yes" }), {})).toBe("taker");
    expect(outcomeOf(bet({ kind: "champion", week: 17, pick: s1, side: "yes" }), {})).toBeNull();

    const semis = week(16, { [s1]: 130, [s6]: 100, [s2]: 120, [s4]: 125 });
    expect(outcomeOf(bet({ kind: "champion", week: 17, pick: s6, side: "no" }), semis)).toBe("bettor");
    expect(outcomeOf(bet({ kind: "champion", week: 17, pick: s1, side: "yes" }), semis)).toBeNull();

    const final = { ...semis, ...week(17, { [s1]: 99, [s4]: 101 }) };
    expect(race("champion", final).decided).toBe(s4);
    expect(outcomeOf(bet({ kind: "champion", week: 17, pick: s4, side: "yes" }), final)).toBe("bettor");
    expect(outcomeOf(bet({ kind: "champion", week: 17, pick: s1, side: "yes" }), final)).toBe("taker");
  });

  it("the Toilet Bowl: winning a game gets you out of it; the final's loser finishes last", () => {
    const [s7, s8, s10, s11, s12] = [seed(7), seed(8), seed(10), seed(11), seed(12)];
    expect([...race("toilet", {}).alive].sort()).toEqual([s8, s10, s11, s12].sort());
    expect(outcomeOf(bet({ kind: "toilet", week: 17, pick: s7, side: "yes" }), {})).toBe("taker");

    const round2 = week(16, { [s12]: 100, [s8]: 90, [s11]: 110, [s10]: 95 });
    expect([...race("toilet", round2).alive].sort()).toEqual([s8, s10].sort());
    const final = { ...round2, ...week(17, { [s8]: 80, [s10]: 85 }) };
    expect(race("toilet", final).decided).toBe(s8);
    expect(outcomeOf(bet({ kind: "toilet", week: 17, pick: s8, side: "yes" }), final)).toBe("bettor");
    expect(outcomeOf(bet({ kind: "toilet", week: 17, pick: s10, side: "no" }), final)).toBe("bettor");
  });

  it("season points: only once every week through 17 is in", () => {
    const all = Object.fromEntries(seeded.map((t) => [t.manager, 100]));
    const w16 = week(16, all, { official: true });
    const s = (line: number) => bet({ kind: "season", week: 17, pick: "Ethan", line, side: "over" });
    expect(outcomeOf(s(1), w16)).toBeNull();
    const both = { ...w16, ...week(17, all, { official: true }) };
    const quiet = { week: 17, status: "upcoming", matchups: [] } as unknown as WeekMatchups;
    const total = pointsRace(quiet, both).rows.find((r) => r.manager === "Ethan")!.total;
    expect(outcomeOf(s(total - 0.5), both)).toBe("bettor");
    expect(outcomeOf(s(total + 0.5), both)).toBe("taker");
    expect(outcomeOf(s(total), both)).toBe("push");
  });
});

describe("the money", () => {
  const settled = [
    bet({ id: "1", status: "settled", winner: "Chris", amount: 10 }),
    bet({ id: "2", status: "settled", winner: "Noah", amount: 4, bettor: "Noah", taker: "Andrew" }),
    bet({ id: "3", status: "settled", winner: null, amount: 7 }),
    bet({ id: "4", status: "matched", amount: 50 }),
  ];

  it("pays the winner, and nobody on a push", () => {
    expect(winnerOf(bet({}), "bettor")).toBe("Chris");
    expect(winnerOf(bet({}), "taker")).toBe("Noah");
    expect(winnerOf(bet({}), "push")).toBeNull();
    expect(settledNet(settled, "Chris")).toBe(10);
    expect(settledNet(settled, "Noah")).toBe(-6);
    expect(settledNet(settled, "Andrew")).toBe(-4);
  });

  it("ranks the leaderboard by net, and it adds up to zero", () => {
    const rows = leaderboard(settled);
    expect(rows.map((r) => [r.manager, r.net, `${r.wins}-${r.losses}-${r.pushes}`, r.wagered])).toEqual([
      ["Chris", 10, "1-0-1", 17],
      ["Andrew", -4, "0-1-0", 4],
      ["Noah", -6, "1-1-1", 21],
    ]);
    expect(rows.reduce((sum, r) => sum + r.net, 0)).toBe(0);
  });
});
