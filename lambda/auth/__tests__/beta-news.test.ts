import { aboutPlayer } from "../beta-news";

describe("aboutPlayer", () => {
  it("keeps Rotowire blurbs: injuries, practice and game recaps", () => {
    expect(aboutPlayer({ type: "Rotowire", headline: "Golden (ankle) is practicing Thursday." })).toBe(true);
    expect(
      aboutPlayer({ type: "Rotowire", headline: "Golden caught four of six targets for 94 yards and two touchdowns." }),
    ).toBe(true);
  });

  it("drops ESPN stories and videos, even ones about him", () => {
    expect(
      aboutPlayer({
        type: "Story",
        headline: "Jaxon Smith-Njigba is the most common player on fantasy football playoff teams",
      }),
    ).toBe(false);
    expect(
      aboutPlayer({ type: "Story", headline: "Does Packers' Christian Watson + Matthew Golden = 3,000 yards?" }),
    ).toBe(false);
    expect(
      aboutPlayer({
        type: "Media",
        headline: "Jaxon Smith-Njigba hits the motorcycle celebration after a Seahawks TD",
      }),
    ).toBe(false);
  });
});
