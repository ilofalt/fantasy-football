import { parseHash, scorerKey, splitTouchdown, touchdownHash } from "../permalink";

const open = (hash: string) => {
  const { tab, anchor } = parseHash(hash);
  return { tab, ...splitTouchdown(anchor) };
};

describe("a touchdown notification's link", () => {
  it("opens the matchup and names the scorer", () => {
    const scorer = scorerKey({ name: "Amon-Ra St. Brown", team: "DET", pos: "WR" });
    expect(open(touchdownHash(scorer, 2, ["Nicholas", "Matthew"]))).toEqual({
      tab: "matchups",
      anchor: "nicholas-vs-matthew",
      scorer,
    });
  });

  it("opens My Team on a bye", () => {
    const scorer = scorerKey({ name: "Lions", team: "DET", pos: "DEF" });
    expect(open(touchdownHash(scorer, 1, null))).toEqual({ tab: "team", anchor: null, scorer: "DEF|DET" });
  });

  it("leaves every other link alone", () => {
    expect(open("#matchups/nicholas-vs-matthew")).toEqual({
      tab: "matchups",
      anchor: "nicholas-vs-matthew",
      scorer: null,
    });
    expect(open("#news")).toEqual({ tab: "news", anchor: null, scorer: null });
  });
});
