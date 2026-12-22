import { playoffBracket, toiletBowlBracket, type PostseasonBracket } from "@/content/postseason";
import { standings } from "@/content/standings";
import { outlookFor } from "@/content/odds";
import { endOdds, postseasonOutlook } from "../postseason";
import { seedTeams } from "../seed";

const seeded = seedTeams(standings);
const who = (seed: number) => seeded.find((t) => t.seed === seed)!.manager;
const even = Object.fromEntries(seeded.map((t) => [t.manager, [90, 100, 110]]));
/** The brackets with only the first `rounds` rounds played, the first slot winning each game. */
const played = (b: PostseasonBracket, rounds: number): PostseasonBracket => ({
  ...b,
  rounds: b.rounds.map((r, i) => ({
    ...r,
    games: r.games.map((g) => ({ slots: g.slots, ...(i < rounds ? { scores: [100, 90] as [number, number] } : {}) })),
  })),
  placement: b.placement?.map((g) => ({
    ...g,
    scores: g.week < b.rounds[0].week + rounds ? ([100, 90] as [number, number]) : undefined,
  })),
});

describe("postseason outlook", () => {
  it("splits evenly matched brackets by the games left", () => {
    const start = endOdds(played(playoffBracket, 0), seeded, even);
    expect(start[1]).toBeCloseTo(0.25);
    expect(start[3]).toBeCloseTo(0.125);
    const after = endOdds(played(toiletBowlBracket, 1), seeded, even);
    expect(after[7]).toBeUndefined(); // won, so he's safe
    expect(Object.values(after).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it("says what everyone plays next, and where they finished once it's over", () => {
    const mid = postseasonOutlook(played(playoffBracket, 1), played(toiletBowlBracket, 1), seeded, even);
    expect(mid[who(1)].status).toBe(`Semifinals vs. ${who(4)}`);
    expect(mid[who(5)]).toMatchObject({ status: `Plays ${who(6)} for 5th`, title: 0 });
    expect(mid[who(7)]).toMatchObject({ status: `Plays ${who(8)} for 7th`, lastPlace: 0 });
    expect(mid[who(12)].status).toBe(`Toilet Bowl Round 2 vs. ${who(9)}`);
    const end = postseasonOutlook(played(playoffBracket, 3), played(toiletBowlBracket, 3), seeded, even);
    expect(
      Object.values(end)
        .map((o) => o.status)
        .sort(),
    ).toEqual(
      [
        "Champion",
        "Lost the Toilet Bowl",
        ...["2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th"].map((p) => `Finished ${p}`),
      ].sort(),
    );
  });

  it("covers every manager on the live brackets", () => {
    for (const t of seeded) expect(outlookFor(t.manager)).not.toBeNull();
  });
});
