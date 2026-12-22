import { chanceText, namesText, needText, pointsNeeded, rosterNeed } from "../need";
import type { RosterPlayer, RosterTeam } from "../types";

describe("pointsNeeded", () => {
  it("puts the gap on the one player still to play", () => {
    const need = pointsNeeded(
      {
        projection: 100,
        players: [
          { name: "Done", points: 20, projected: 15, left: 0 },
          { name: "Kelce", points: 0, projected: 10, left: 1 },
        ],
      },
      108.4,
    )!;
    expect(need.players).toEqual(["Kelce"]);
    expect(need.more).toBeCloseTo(18.4);
    expect(need.projectedMore).toBe(10);
    expect(need.started).toBe(false);
    // 8.4 above his projection with a spread of 7: about a 12% chance.
    expect(need.chance).toBeGreaterThan(0.1);
    expect(need.chance).toBeLessThan(0.14);
  });

  it("shares the gap among everyone still to play, a kicker included", () => {
    const need = pointsNeeded(
      {
        projection: 100,
        players: [
          { name: "Kicker", points: 0, projected: 8, left: 1 },
          { name: "Hockenson", points: 0, projected: 9, left: 1 },
          { name: "Out", points: 0, projected: 0, left: 1 },
        ],
      },
      108.6,
    )!;
    expect(need.players).toEqual(["Hockenson", "Kicker"]);
    // Both projections count: 100 - 17 already banked, so 25.6 needed from the two.
    expect(need.more).toBeCloseTo(25.6);
    expect(need.projectedMore).toBe(17);
    // A bigger combined spread (sqrt(6.6² + 6.2²) ≈ 9.1) than either alone: about 17%.
    expect(need.chance).toBeGreaterThan(0.15);
    expect(need.chance).toBeLessThan(0.2);
  });

  it("waits until the trailing team is down to a few players", () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ name: `P${i}`, points: 0, projected: 10, left: 1 }));
    expect(pointsNeeded({ projection: 50, players: five }, 60)).toBeNull();
    expect(pointsNeeded({ projection: 50, players: five.slice(0, 4) }, 60)).not.toBeNull();
  });

  it("is null when the team isn't behind or has nobody left", () => {
    expect(
      pointsNeeded({ projection: 110, players: [{ name: "A", points: 0, projected: 10, left: 1 }] }, 100),
    ).toBeNull();
    expect(
      pointsNeeded({ projection: 90, players: [{ name: "A", points: 12, projected: 10, left: 0 }] }, 100),
    ).toBeNull();
  });

  it("shrinks the spread as his game runs out", () => {
    const at = (left: number) =>
      pointsNeeded({ projection: 95, players: [{ name: "A", points: 5, projected: 10, left }] }, 100)!.chance;
    expect(at(0.25)).toBeLessThan(at(1));
  });
});

describe("rosterNeed", () => {
  const p = (slot: string, name: string, projected: number, extra: Partial<RosterPlayer> = {}): RosterPlayer => ({
    slot,
    name,
    position: "WR",
    nflTeam: "KC",
    projected,
    game: "Sun",
    imageUrl: null,
    ...extra,
  });
  const team = (manager: string, players: RosterPlayer[]): RosterTeam => ({
    manager,
    record: "0-0",
    rank: 1,
    logoUrl: null,
    projected: 0,
    players,
  });

  it("finds the side that's behind and ignores the bench", () => {
    const a = team("Isaiah", [p("WR", "Done", 10, { points: 30 }), p("TE", "Kelce", 10), p("BN", "Bench", 50)]);
    const b = team("Daniel", [p("WR", "X", 10, { points: 48.4 })]);
    const r = rosterNeed(a, b)!;
    expect(r.team).toBe("Isaiah");
    expect(r.opponent).toBe("Daniel");
    expect(r.need.players).toEqual(["Kelce"]);
    expect(r.need.more).toBeCloseTo(18.4);
  });
});

describe("needText", () => {
  const need = {
    players: ["Travis Kelce"],
    more: 18.4,
    projectedMore: 9.1,
    started: true,
    chance: 0.14,
    defense: false,
  };
  it("speaks to the viewer", () => {
    expect(needText("Isaiah", "Daniel", need, "Isaiah").headline).toBe(
      "You need 18.40 more from Travis Kelce to pass Daniel.",
    );
    expect(needText("Daniel", "Isaiah", need, "Isaiah").headline).toBe(
      "Daniel needs 18.40 more from Travis Kelce to pass you.",
    );
    expect(needText("Daniel", "Isaiah", need).headline).toBe(
      "Daniel needs 18.40 more from Travis Kelce to pass Isaiah.",
    );
    expect(needText("Daniel", "Isaiah", need).detail).toBe(
      "He's projected for 9.10 more: about a 14% chance he gets there.",
    );
  });
  it("names everyone still to play", () => {
    const two = {
      ...need,
      players: ["T.J. Hockenson", "Jake Moody"],
      more: 25.6,
      projectedMore: 17,
      started: false,
      chance: 0.17,
    };
    expect(needText("Daniel", "Isaiah", two, "Isaiah")).toEqual({
      headline: "Daniel needs 25.60 from T.J. Hockenson and Jake Moody to pass you.",
      detail: "They're projected for 17.00 between them: about a 17% chance they get there.",
    });
    expect(namesText(["A", "B", "C"])).toBe("A, B and C");
    expect(namesText(["A", "B", "C", "D"])).toBe("A, B, C and D");
    expect(namesText(["A", "B", "C", "D", "E"])).toBe("A, B, C and 2 others");
  });
  it("words the chance", () => {
    expect(chanceText(0.001)).toBe("less than a 1%");
    expect(chanceText(0.18)).toBe("about an 18%");
    expect(chanceText(0.995)).toBe("better than a 99%");
  });
});
