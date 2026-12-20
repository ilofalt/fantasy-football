import { chanceText, needText, pointsNeeded, rosterNeed } from "../need";
import type { RosterPlayer, RosterTeam } from "../types";

describe("pointsNeeded", () => {
  it("puts the whole gap on the player with the most still to come", () => {
    const need = pointsNeeded(
      {
        projection: 100,
        players: [
          { name: "Done", points: 20, projected: 15, left: 0 },
          { name: "Kelce", points: 0, projected: 10, left: 1 },
          { name: "Kicker", points: 0, projected: 8, left: 1 },
        ],
      },
      108.4
    )!;
    expect(need.player).toBe("Kelce");
    expect(need.more).toBeCloseTo(18.4);
    expect(need.projectedMore).toBe(10);
    expect(need.started).toBe(false);
    // 8.4 above his projection with a spread of 7: about a 12% chance.
    expect(need.chance).toBeGreaterThan(0.1);
    expect(need.chance).toBeLessThan(0.14);
  });

  it("is null when the team isn't behind or has nobody left", () => {
    expect(pointsNeeded({ projection: 110, players: [{ name: "A", points: 0, projected: 10, left: 1 }] }, 100)).toBeNull();
    expect(pointsNeeded({ projection: 90, players: [{ name: "A", points: 12, projected: 10, left: 0 }] }, 100)).toBeNull();
  });

  it("shrinks the spread as his game runs out", () => {
    const at = (left: number) => pointsNeeded({ projection: 95, players: [{ name: "A", points: 5, projected: 10, left }] }, 100)!.chance;
    expect(at(0.25)).toBeLessThan(at(1));
  });
});

describe("rosterNeed", () => {
  const p = (slot: string, name: string, projected: number, extra: Partial<RosterPlayer> = {}): RosterPlayer => ({
    slot, name, position: "WR", nflTeam: "KC", projected, game: "Sun", imageUrl: null, ...extra,
  });
  const team = (manager: string, players: RosterPlayer[]): RosterTeam => ({ manager, record: "0-0", rank: 1, logoUrl: null, projected: 0, players });

  it("finds the side that's behind and ignores the bench", () => {
    const a = team("Isaiah", [p("WR", "Done", 10, { points: 30 }), p("TE", "Kelce", 10), p("BN", "Bench", 50)]);
    const b = team("Daniel", [p("WR", "X", 10, { points: 48.4 })]);
    const r = rosterNeed(a, b)!;
    expect(r.team).toBe("Isaiah");
    expect(r.opponent).toBe("Daniel");
    expect(r.need.player).toBe("Kelce");
    expect(r.need.more).toBeCloseTo(18.4);
  });
});

describe("needText", () => {
  const need = { player: "Travis Kelce", more: 18.4, projectedMore: 9.1, started: true, chance: 0.14, defense: false };
  it("speaks to the viewer", () => {
    expect(needText("Isaiah", "Daniel", need, "Isaiah").headline).toBe("You need 18.4 more from Travis Kelce to pass Daniel.");
    expect(needText("Daniel", "Isaiah", need, "Isaiah").headline).toBe("Daniel needs 18.4 more from Travis Kelce to pass you.");
    expect(needText("Daniel", "Isaiah", need).headline).toBe("Daniel needs 18.4 more from Travis Kelce to pass Isaiah.");
    expect(needText("Daniel", "Isaiah", need).detail).toBe("He's projected for 9.1 more: about a 14% chance he gets there.");
  });
  it("words the chance", () => {
    expect(chanceText(0.001)).toBe("less than a 1%");
    expect(chanceText(0.18)).toBe("about an 18%");
    expect(chanceText(0.995)).toBe("better than a 99%");
  });
});
