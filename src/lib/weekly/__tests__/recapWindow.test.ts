import { recapPopUpEnds } from "../recapWindow";

const schedule = {
  weeks: {
    // Thursday night through Monday night.
    "14": { A: { start: "2026-12-11T01:15Z" }, B: { start: "2026-12-15T01:15Z" } },
    "15": { A: { start: "2026-12-18T01:15Z" }, B: { start: "2026-12-22T01:15Z" } },
    // Next week starts with a Wednesday game.
    "16": { A: { start: "2026-12-24T01:00Z" }, B: { start: "2026-12-29T01:15Z" } },
    "17": { A: { start: "2027-01-01T01:15Z" } },
  },
};

describe("recapPopUpEnds", () => {
  it("ends at midnight Mountain time on the Wednesday after the week", () => {
    expect(new Date(recapPopUpEnds(schedule, 14)!).toISOString()).toBe("2026-12-17T07:00:00.000Z");
  });

  it("ends at the next week's first kickoff when that comes first", () => {
    expect(new Date(recapPopUpEnds(schedule, 15)!).toISOString()).toBe("2026-12-24T01:00:00.000Z");
  });

  it("still ends on Wednesday when there's no next week", () => {
    expect(new Date(recapPopUpEnds(schedule, 17)!).toISOString()).toBe("2027-01-07T07:00:00.000Z");
  });

  it("has no end for a week the schedule doesn't have", () => {
    expect(recapPopUpEnds(schedule, 20)).toBeNull();
  });
});
