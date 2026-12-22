import { lineupProblems, optimalLineup, type LineupPlayer } from "../lineup";

const p = (
  id: string,
  pos: string,
  slot: string,
  proj: number | null,
  extra: Partial<LineupPlayer> = {},
): LineupPlayer => ({
  id,
  name: id,
  pos,
  slot,
  proj,
  locked: false,
  unusable: false,
  ...extra,
});

const full = () => [
  p("qb1", "QB", "QB", 18),
  p("qb2", "QB", "BN", 20),
  p("rb1", "RB", "RB", 14),
  p("rb2", "RB", "RB", 9),
  p("rb3", "RB", "BN", 12),
  p("wr1", "WR", "WR", 15),
  p("wr2", "WR", "WR", 11),
  p("wr3", "WR", "W/R/T", 7),
  p("wr4", "WR", "BN", 10),
  p("te1", "TE", "TE", 8),
  p("k1", "K", "K", 8),
  p("d1", "DEF", "DEF", 6),
  p("ir", "RB", "IR", 0),
];

describe("optimalLineup", () => {
  it("starts the highest projections, flex last", () => {
    const out = optimalLineup(full());
    expect(out.qb2).toBe("QB");
    expect(out.qb1).toBe("BN");
    expect([out.rb1, out.rb3]).toEqual(["RB", "RB"]);
    expect([out.wr1, out.wr2]).toEqual(["WR", "WR"]);
    // RB2 (9), WR3 (7) and WR4 (10) compete for the flex: WR4 wins.
    expect(out.wr4).toBe("W/R/T");
    expect(out.rb2).toBe("BN");
    expect(out.wr3).toBe("BN");
    expect(out.ir).toBe("IR");
  });

  it("doesn't shuffle starters between RB and FLEX for nothing", () => {
    // RB3 (12) is already in the flex and RB2 (9) at RB, and both belong in the lineup.
    const roster = full().map((x) =>
      x.id === "rb3"
        ? { ...x, slot: "W/R/T" }
        : x.id === "wr3"
          ? { ...x, slot: "BN" }
          : x.id === "wr4"
            ? { ...x, proj: 5 }
            : x,
    );
    const out = optimalLineup(roster);
    // Picking by projection would put RB3 at RB and RB2 in the flex; both stay where they are instead.
    expect(out.rb3).toBe("W/R/T");
    expect([out.rb1, out.rb2]).toEqual(["RB", "RB"]);
    expect(roster.filter((x) => out[x.id] !== x.slot).map((x) => x.id)).toEqual(["qb1", "qb2"]);
  });

  it("leaves players whose game started where they are", () => {
    const roster = full().map((x) => (x.id === "qb1" || x.id === "wr4" ? { ...x, locked: true } : x));
    const out = optimalLineup(roster);
    expect(out.qb1).toBe("QB");
    expect(out.qb2).toBe("BN");
    expect(out.wr4).toBe("BN");
    // RB2 makes the lineup in the flex's place; he keeps his RB spot and RB3 takes the flex.
    expect(out.rb2).toBe("RB");
    expect(out.rb3).toBe("W/R/T");
  });

  it("never starts a player on a bye or listed as Out, even with nobody else", () => {
    const roster = full().map((x) =>
      x.id === "k1" ? { ...x, unusable: true } : x.id === "qb2" ? { ...x, unusable: true } : x,
    );
    const out = optimalLineup(roster);
    expect(out.qb1).toBe("QB");
    expect(out.k1).toBe("BN");
    expect(Object.values(out).filter((s) => s === "K")).toHaveLength(0);
  });
});

describe("lineupProblems", () => {
  it("finds empty spots and starters who won't play", () => {
    const roster = full()
      .filter((x) => x.id !== "k1")
      .map((x) => ({ ...x, bye: x.id === "te1", unusable: x.id === "te1" || x.id === "wr2" }));
    expect(lineupProblems(roster)).toEqual([
      { kind: "empty", slot: "K" },
      { kind: "out", slot: "WR", name: "wr2" },
      { kind: "bye", slot: "TE", name: "te1" },
    ]);
  });

  it("skips starters already locked in", () => {
    const roster = full().map((x) => ({ ...x, bye: false, unusable: x.id === "wr2", locked: x.id === "wr2" }));
    expect(lineupProblems(roster)).toEqual([]);
  });
});
