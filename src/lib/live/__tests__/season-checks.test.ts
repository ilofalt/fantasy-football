import { checkDue, correctionsCheckAt } from "../season";

const at = (iso: string) => Date.parse(iso);

describe("re-checking finished games", () => {
  it("checks a Sunday game again after the post-game window, then Tuesday at 6 pm Eastern", () => {
    const kickoff = at("2026-12-20T18:00:00Z"); // Sunday 1 pm Eastern
    expect(checkDue(kickoff, at("2026-12-20T21:30:00Z"))).toBe(0);
    expect(checkDue(kickoff, at("2026-12-21T02:00:00Z"))).toBe(1);
    expect(new Date(correctionsCheckAt(kickoff)).toISOString()).toBe("2026-12-22T23:00:00.000Z");
    expect(checkDue(kickoff, at("2026-12-22T23:00:00Z"))).toBe(2);
  });

  it("uses the same Tuesday for Monday night's game", () => {
    expect(new Date(correctionsCheckAt(at("2026-12-22T01:15:00Z"))).toISOString()).toBe("2026-12-22T23:00:00.000Z");
  });

  it("uses the next Tuesday for a Thursday game", () => {
    expect(new Date(correctionsCheckAt(at("2026-12-18T01:15:00Z"))).toISOString()).toBe("2026-12-22T23:00:00.000Z");
  });
});
