import { badPlayBetween, bigPlayBetween, paceOf, playBetween, resultOf, teamPaceOf, touchdownCounts } from "../play";

describe("resultOf", () => {
  it("is above or below his projection once he's done, however close", () => {
    expect(resultOf(12.9, 12.87)).toBe("over");
    expect(resultOf(12.8, 12.87)).toBe("under");
    expect(resultOf(0, 6)).toBe("under");
    expect(resultOf(6, 6)).toBeNull();
    expect(resultOf(6, null)).toBeNull();
  });

  it("with a cushion, a little short of his projection is neither: white, not red", () => {
    expect(resultOf(12.4, 12.87, 0.15)).toBeNull();
    expect(resultOf(11, 12.87, 0.15)).toBeNull(); // 14.5% short
    expect(resultOf(10.9, 12.87, 0.15)).toBe("under"); // 15.3% short
    expect(resultOf(12.9, 12.87, 0.15)).toBe("over");
    expect(resultOf(0, 6, 0.15)).toBe("under");
  });
});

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

  it("with a wider red line, he has to be 15% behind his pace to turn red; ahead still turns green at 10%", () => {
    // 20 projected, halfway: on pace for 20. 3.5 now is 13 for the game, 35% behind.
    expect(paceOf(3.5, 20, 0.5, 0.15)).toBe("under");
    // 8.6 now is on pace for 18.6, 7% behind: white on either line.
    expect(paceOf(8.6, 20, 0.5, 0.15)).toBeNull();
    // 7.9 is on pace for 17.9: 10.5% behind is red on the old line, white on the new one.
    expect(paceOf(7.9, 20, 0.5)).toBe("under");
    expect(paceOf(7.9, 20, 0.5, 0.15)).toBeNull();
    // 6.9 is on pace for 16.9: 15.5% behind is red either way.
    expect(paceOf(6.9, 20, 0.5, 0.15)).toBe("under");
    expect(paceOf(12.1, 20, 0.5, 0.15)).toBe("over");
  });
});

describe("touchdownCounts", () => {
  it("counts each kind", () => {
    expect(touchdownCounts("212 Pass Yds, 2 Pass TD, 1 Int, 1 Rush TD")).toEqual([2, 1, 0, 0, 0]);
    expect(touchdownCounts("3 Sack, 1 TD, 1 Ret TD, 14 Pts Allow")).toEqual([0, 0, 0, 1, 1]);
    expect(touchdownCounts(undefined)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("playBetween", () => {
  const play = (from: [number, string], to: [number, string], defense = false) =>
    playBetween({ points: from[0], line: from[1] }, { points: to[0], line: to[1] }, defense);

  it("gives a touchdown what it's worth in the league, not the yards that came with it", () => {
    const td = (points: number) => ({ kind: "td", points });
    // A 12-yard run in: his points go up 7.7, the touchdown is 6 of it.
    expect(play([4, "40 Rush Yds"], [11.7, "52 Rush Yds, 1 Rush TD, 1 Rush 1st Downs"])).toEqual(td(6));
    expect(play([4, "40 Rec Yds"], [15, "90 Rec Yds, 1 Rec TD"])).toEqual(td(6));
    // A quarterback: 4 for throwing one, 6 for running one in.
    expect(play([8, "200 Pass Yds"], [13, "225 Pass Yds, 1 Pass TD"])).toEqual(td(4));
    expect(play([13, "225 Pass Yds, 1 Pass TD"], [19.2, "225 Pass Yds, 1 Pass TD, 2 Rush Yds, 1 Rush TD"])).toEqual(
      td(6),
    );
    expect(play([2, "2 Sack"], [11, "2 Sack, 1 Int, 1 TD"], true)).toEqual(td(6));
    expect(play([2, "2 Sack"], [10, "2 Sack, 1 Ret TD"], true)).toEqual(td(8));
  });

  it("gives anything else what his points moved", () => {
    expect(play([4, "1 Rush TD"], [4.8, "8 Rush Yds, 1 Rush TD"])).toEqual({ kind: "up", points: 0.8 });
    expect(play([4, "10 Rush Yds"], [2, "10 Rush Yds"])).toEqual({ kind: "down", points: -2 });
    // A lost fumble has its own banner (badPlayBetween).
    expect(play([4, ""], [2, "1 Fum Lost"])?.kind).toBe("bad");
    expect(play([4, ""], [4, ""])).toBeNull();
    // A touchdown taken back on review.
    expect(play([10.7, "1 Rush TD"], [4, ""])?.kind).toBe("down");
  });
});

describe("bigPlayBetween", () => {
  it("finds a play of 20 yards or more, and what its yards are worth", () => {
    expect(bigPlayBetween("4 tgt, 3 rec, 30 yds", "5 tgt, 4 rec, 58 yds")).toEqual({
      kind: "big",
      by: "catch",
      yards: 28,
      points: 2.8,
    });
    expect(bigPlayBetween("9 car, 40 yds · 2 tgt, 1 rec, 5 yds", "10 car, 60 yds · 2 tgt, 1 rec, 5 yds")).toEqual({
      kind: "big",
      by: "run",
      yards: 20,
      points: 2,
    });
    // A quarterback gets 1 point per 25 yards.
    expect(bigPlayBetween("17/25, 180 yds, 1 TD · 3 car, 14 yds", "18/26, 208 yds, 1 TD · 3 car, 14 yds")).toEqual({
      kind: "big",
      by: "pass",
      yards: 28,
      points: 1.12,
    });
    // His first catch of the day.
    expect(bigPlayBetween(undefined, "1 tgt, 1 rec, 33 yds")?.yards).toBe(33);
  });

  it("isn't fooled by two short plays in one update, or a short one", () => {
    expect(bigPlayBetween("3 tgt, 3 rec, 30 yds", "5 tgt, 5 rec, 54 yds")).toBeNull();
    expect(bigPlayBetween("9 car, 40 yds", "10 car, 59 yds")).toBeNull();
    expect(bigPlayBetween("9 car, 40 yds", "9 car, 62 yds")).toBeNull();
    expect(bigPlayBetween("FG 1/1, XP 2/2", "FG 2/2, XP 2/2")).toBeNull();
  });

  it("gives way to a touchdown on the same play, and to a lost fumble", () => {
    const was = { points: 3, line: "30 Rec Yds", box: "3 tgt, 3 rec, 30 yds" };
    const box = "4 tgt, 4 rec, 75 yds";
    expect(playBetween(was, { points: 13.5, line: "75 Rec Yds, 1 Rec TD", box }, false)?.kind).toBe("td");
    expect(playBetween(was, { points: 7.5, line: "75 Rec Yds", box }, false)?.kind).toBe("big");
    const lost = { points: 3, line: "50 Rec Yds, 1 Fum Lost", box: "4 tgt, 4 rec, 50 yds" };
    expect(playBetween({ ...was, points: 3.5 }, lost, false)?.kind).toBe("bad");
  });
});

describe("badPlayBetween", () => {
  it("sees a lost fumble, an interception and a missed kick, with what each cost", () => {
    expect(badPlayBetween("44 Rush Yds", "44 Rush Yds, 1 Fum Lost", false)).toEqual({
      kind: "bad",
      what: "fumble",
      points: -2,
      count: 1,
    });
    expect(badPlayBetween("212 Pass Yds, 1 Int", "212 Pass Yds, 2 Int", false)).toEqual({
      kind: "bad",
      what: "int",
      points: -1,
      count: 2,
    });
    expect(badPlayBetween("42 FG Yds, 1 FG Missed", "42 FG Yds, 2 FG Missed, 2 PAT Made", false)).toMatchObject({
      what: "fg",
      points: -1,
    });
    expect(badPlayBetween("2 PAT Made", "2 PAT Made, 1 PAT Miss", false)).toMatchObject({ what: "xp", points: -1 });
  });

  it("is nothing without a new one, or for a defense's own interception", () => {
    expect(badPlayBetween("1 Fum Lost", "38 Rush Yds, 1 Fum Lost", false)).toBeNull();
    expect(badPlayBetween("2 PAT Made", "3 PAT Made", false)).toBeNull();
    expect(badPlayBetween("4 Sack", "4 Sack, 1 Int", true)).toBeNull();
  });
});

describe("playBetween, with a mistake", () => {
  it("shows the mistake, not just the points going down", () => {
    expect(
      playBetween({ points: 13.06, line: "200 Pass Yds" }, { points: 12.06, line: "200 Pass Yds, 1 Int" }, false),
    ).toMatchObject({ kind: "bad", what: "int" });
    // A touchdown in the same update comes first.
    expect(
      playBetween({ points: 10, line: "200 Pass Yds" }, { points: 13, line: "220 Pass Yds, 1 Pass TD, 1 Int" }, false),
    ).toMatchObject({ kind: "td" });
  });
});

describe("teamPaceOf", () => {
  it("is over or under once a team is a point or more off its pre-game projection", () => {
    expect(teamPaceOf(112.5, 110)).toBe("over");
    expect(teamPaceOf(104, 110)).toBe("under");
    // With a cushion, a team has to be 15% short to turn red.
    expect(teamPaceOf(104, 110, 0.15)).toBeNull();
    expect(teamPaceOf(94, 110, 0.15)).toBeNull(); // 14.5% short
    expect(teamPaceOf(93, 110, 0.15)).toBe("under"); // 15.5% short
    expect(teamPaceOf(112.5, 110, 0.15)).toBe("over");
    // A small projection still needs a point.
    expect(teamPaceOf(4.5, 5, 0.15)).toBeNull();
  });
  it("is on pace within a point, as before kickoff", () => {
    expect(teamPaceOf(110, 110)).toBeNull();
    expect(teamPaceOf(110.6, 110)).toBeNull();
    expect(teamPaceOf(109.2, 110)).toBeNull();
  });
});

describe("a long one (LiveEntry.long)", () => {
  it("shows over the touchdown it came with, and on its own when its distance comes in later", () => {
    const was = { points: 4, line: "40 Rec Yds" };
    const now = { points: 16.4, line: "104 Rec Yds, 1 Rec TD", long: { td: [64] } };
    expect(playBetween(was, now, false)).toEqual({ kind: "long", what: "td", yards: 64, points: 6, count: 1 });
    // The touchdown came first; then its distance, with nothing else new.
    const later = { ...now, long: undefined };
    expect(playBetween(later, now, false)).toEqual({ kind: "long", what: "td", yards: 64, points: 0, count: 1 });
  });

  it("a field goal's is what it moved his points, and a pick-six is the defense's", () => {
    expect(playBetween({ points: 2 }, { points: 7.7, long: { fg: [57] } }, false)).toEqual({
      kind: "long",
      what: "fg",
      yards: 57,
      points: 5.7,
      count: 1,
    });
    expect(
      playBetween({ points: 4, line: "1 Int" }, { points: 12, line: "2 Int, 1 TD", long: { pick6: 1 } }, true),
    ).toEqual({ kind: "long", what: "pick6", yards: null, points: 6, count: 1 });
  });
});
