import { aboutPlayer } from "../beta-news";

const story = (headline: string, body = "") => ({ type: "Story", headline, story: body });

describe("aboutPlayer", () => {
  it("keeps Rotowire blurbs, which are always about him", () => {
    expect(aboutPlayer({ type: "Rotowire", headline: "Golden (ankle) is practicing Thursday." }, "Matthew Golden")).toBe(true);
  });

  it("drops ESPN stories that only mention him in passing", () => {
    expect(aboutPlayer(story("Jaxon Smith-Njigba is the most common player on fantasy football playoff teams", "... Matthew Golden ..."), "Matthew Golden")).toBe(false);
    expect(aboutPlayer(story("Fantasy winners and losers: Jefferson, Tate, Odunze shine; Gibbs injury scare", "Matthew Golden had two TDs"), "Matthew Golden")).toBe(false);
  });

  it("keeps stories whose headline names him", () => {
    expect(aboutPlayer(story("Does Packers' Christian Watson + Matthew Golden = 3,000 yards?"), "Matthew Golden")).toBe(true);
    expect(aboutPlayer(story("Jaxon Smith-Njigba is the most common player on fantasy football playoff teams"), "Jaxon Smith-Njigba")).toBe(true);
    expect(aboutPlayer(story("Jaxon Smith-Njigba's pace to break NFL receiving record"), "Jaxon Smith-Njigba")).toBe(true);
    expect(aboutPlayer(story("Start 'em: Matthew Golden, plus four sleepers"), "Matthew Golden")).toBe(true);
    // A different player whose name starts the same way isn't him.
    expect(aboutPlayer(story("Josh Allens of the world, unite"), "Josh Allen")).toBe(true);
    expect(aboutPlayer(story("Josh Allenby signs with Buffalo"), "Josh Allen")).toBe(false);
  });

  it("matches a headline's last name only when the story is about that player", () => {
    const flop = "Fantasy winners and losers: JSN, Hubbard come up big; Walker III, Smith flop";
    expect(aboutPlayer(story(flop, "Geno Smith threw three picks."), "Geno Smith")).toBe(true);
    expect(aboutPlayer(story(flop, "Geno Smith threw three picks."), "DeVonta Smith")).toBe(false);
  });

  it("keeps only Rotowire when his name isn't known", () => {
    expect(aboutPlayer(story("Matthew Golden breaks out"), "")).toBe(false);
  });
});
