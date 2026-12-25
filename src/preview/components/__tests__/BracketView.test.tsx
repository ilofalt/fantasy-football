import { renderWithTheme, screen } from "@/test-utils";
import BracketView from "@/preview/components/BracketView";
import { seedingStandings } from "@/content/projectedStandings";
import type { PostseasonBracket } from "@/content/postseason";
import { seedTeams } from "@/lib/playoffs/seed";

describe("BracketView results", () => {
  const seeded = seedTeams(seedingStandings());
  const game = (scores: [number, number]): PostseasonBracket["rounds"] => [
    { week: 15, name: "Round 1", games: [{ slots: [{ seed: 7 }, { seed: 10 }], scores }] },
    { week: 16, name: "Round 2", games: [{ slots: [{ label: "TBD" }, { label: "TBD" }] }] },
  ];

  it("in the Toilet Bowl, marks the loser as moving on", () => {
    renderWithTheme(
      <BracketView label="tb" seeded={seeded} bracket={{ advances: "loser", rounds: game([100, 90]) }} />,
    );
    const [g] = screen.getAllByTestId("bracket-game");
    expect(g).toHaveTextContent("Safe");
    expect(g).toHaveTextContent("Moves on");
  });

  it("in the playoffs, a tie goes to the higher seed", () => {
    renderWithTheme(
      <BracketView label="po" seeded={seeded} bracket={{ advances: "winner", rounds: game([95, 95]) }} />,
    );
    const lines = screen.getAllByTestId("bracket-game")[0].textContent!;
    expect(lines.indexOf("Advances")).toBeLessThan(lines.indexOf(seeded[9].manager));
  });
});
