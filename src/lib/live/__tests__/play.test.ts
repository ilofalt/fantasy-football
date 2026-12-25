import { paceOf, playBetween, touchdowns } from "../play";

describe("paceOf", () => {
  it("goes by the clock, not the whole projection", () => {
    expect(paceOf(7, 10, 0.5)).toBe("over");
    expect(paceOf(3, 10, 0.5)).toBe("under");
    expect(paceOf(10.4, 12.87, 25 / 60)).toBe("over");
  });

  it("is neither while he's about on pace, or with no projection", () => {
    expect(paceOf(0, 12.87, 0.95)).toBeNull();
    expect(paceOf(5.5, 10, 0.5)).toBeNull();
    // A tenth of a big projection: 1.5 off pace on 20 is still close.
    expect(paceOf(8.5, 20, 0.5)).toBeNull();
    expect(paceOf(8, null, 0.5)).toBeNull();
  });
});

describe("touchdowns", () => {
  it("adds up every kind", () => {
    expect(touchdowns("212 Pass Yds, 2 Pass TD, 1 Int, 1 Rush TD")).toBe(3);
    expect(touchdowns("3 Sack, 1 TD, 1 Ret TD, 14 Pts Allow")).toBe(2);
    expect(touchdowns("56 Rec Yds, 3 Rec 1st Downs")).toBe(0);
    expect(touchdowns(undefined)).toBe(0);
  });
});

describe("playBetween", () => {
  it("tells a touchdown from a gain and a loss", () => {
    expect(playBetween({ points: 4, tds: 0 }, { points: 10.7, tds: 1 })).toEqual({ kind: "td", delta: 6.7 });
    expect(playBetween({ points: 4, tds: 1 }, { points: 4.8, tds: 1 })).toEqual({ kind: "up", delta: 0.8 });
    expect(playBetween({ points: 4, tds: 0 }, { points: 2, tds: 0 })).toEqual({ kind: "down", delta: -2 });
    expect(playBetween({ points: 4, tds: 0 }, { points: 4, tds: 0 })).toBeNull();
    // A touchdown taken back on review.
    expect(playBetween({ points: 10.7, tds: 1 }, { points: 4, tds: 0 })?.kind).toBe("down");
  });
});
