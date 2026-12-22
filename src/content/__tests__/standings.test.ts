import { standingsFrom, standings, STANDINGS_THROUGH_WEEK } from "../standings";
import { history } from "../history";
import { SEASON } from "@/lib/season/config";

const game = (
  week: number,
  a: string,
  aScore: number,
  b: string,
  bScore: number,
  type: "regular" | "playoff" = "regular",
) => ({ year: 2030, week, a, aScore, b, bScore, type });

describe("standingsFrom", () => {
  const { rows, throughWeek } = standingsFrom(
    [
      game(1, "Ann", 100, "Bo", 90),
      game(2, "Ann", 80, "Bo", 95.5),
      game(3, "Ann", 70, "Bo", 70),
      game(15, "Ann", 1, "Bo", 200, "playoff"),
      { ...game(1, "Old", 1, "Timer", 2), year: 2029 },
    ],
    2030,
  );

  it("counts wins, losses, ties and points from the season's regular-season games only", () => {
    expect(rows).toEqual(
      [
        { manager: "Ann", wins: 1, losses: 1, ties: 1, pointsFor: 250, pointsAgainst: 255.5, streak: "T1" },
        { manager: "Bo", wins: 1, losses: 1, ties: 1, pointsFor: 255.5, pointsAgainst: 250, streak: "T1" },
      ].sort((a, b) => b.pointsFor - a.pointsFor),
    );
    expect(throughWeek).toBe(3);
  });

  it("breaks a tied record by points for", () => {
    expect(rows.map((r) => r.manager)).toEqual(["Bo", "Ann"]);
  });

  it("runs a streak back to the last different result", () => {
    const { rows: r } = standingsFrom(
      [game(1, "A", 1, "B", 2), game(2, "A", 3, "B", 2), game(3, "A", 4, "B", 2)],
      2030,
    );
    expect(r.find((x) => x.manager === "A")!.streak).toBe("W2");
    expect(r.find((x) => x.manager === "B")!.streak).toBe("L2");
  });
});

describe("this season's standings", () => {
  it("has every manager, each with a game for every week played", () => {
    expect(standings).toHaveLength(12);
    for (const r of standings) expect(r.wins + r.losses + r.ties).toBe(STANDINGS_THROUGH_WEEK);
  });

  it("comes from history.json", () => {
    expect(standingsFrom(history.games, SEASON).rows).toEqual(standings);
  });
});
