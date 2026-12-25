import { blunderHash, parseHash, scorerKey, splitTouchdown, touchdownHash } from "../permalink";

const open = (hash: string) => {
  const { tab, anchor } = parseHash(hash);
  // These are touchdown links (or none): a mistake's link is checked below.
  const { blunder, ...rest } = splitTouchdown(anchor);
  expect(blunder).toBeNull();
  return { tab, ...rest };
};

describe("a touchdown notification's link", () => {
  it("opens the matchup and names the scorer", () => {
    const scorer = scorerKey({ name: "Amon-Ra St. Brown", team: "DET", pos: "WR" });
    expect(open(touchdownHash(scorer, 2, 6, ["Nicholas", "Matthew"]))).toEqual({
      tab: "matchups",
      anchor: "nicholas-vs-matthew",
      touchdown: { scorer, n: 2, points: 6 },
    });
  });

  it("opens My Team on a bye", () => {
    const scorer = scorerKey({ name: "Lions", team: "DET", pos: "DEF" });
    expect(open(touchdownHash(scorer, 1, 8, null))).toEqual({
      tab: "team",
      anchor: null,
      touchdown: { scorer: "DEF|DET", n: 1, points: 8 },
    });
  });

  it("leaves every other link alone", () => {
    expect(open("#matchups/nicholas-vs-matthew")).toEqual({
      tab: "matchups",
      anchor: "nicholas-vs-matthew",
      touchdown: null,
    });
    expect(open("#news")).toEqual({ tab: "news", anchor: null, touchdown: null });
  });
});

describe("a mistake's link", () => {
  it("opens the matchup and names the mistake", () => {
    const hash = blunderHash("sam darnold|SEA", "int", 2, ["isaiah", "daniel"]);
    expect(hash).toBe("#matchups/isaiah-vs-daniel/bad/sam%20darnold%7CSEA/int/2");
    expect(splitTouchdown(parseHash(hash).anchor)).toEqual({
      anchor: "isaiah-vs-daniel",
      touchdown: null,
      blunder: { scorer: "sam darnold|SEA", what: "int", n: 2 },
    });
    expect(splitTouchdown("isaiah-vs-daniel/bad/x/oops/1").blunder).toBeNull();
  });
});
