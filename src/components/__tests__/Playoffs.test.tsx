import { renderWithTheme, screen, within } from "@/test-utils";
import Playoffs from "../Playoffs";
import { seedingStandings } from "@/content/projectedStandings";
import { seedTeams } from "@/lib/playoffs/seed";

describe("Playoffs", () => {
  const seeded = seedTeams(seedingStandings());
  const at = (seed: number) => seeded.find((t) => t.seed === seed)!.manager;

  it("shows the bracket week by week: round 1, semifinals, championship", () => {
    renderWithTheme(<Playoffs />);
    const bracket = screen.getByRole("region", { name: "Playoff bracket" });
    const rounds = within(bracket).getAllByTestId("bracket-round");
    expect(rounds.map((r) => r.querySelector(".MuiTypography-overline")?.textContent)).toEqual([
      "Week 15 · Round 1",
      "Week 16 · Semifinals",
      "Week 17 · Championship",
    ]);

    const round1 = within(rounds[0]).getAllByTestId("bracket-game");
    expect(round1[0]).toHaveTextContent(at(3));
    expect(round1[0]).toHaveTextContent(at(6));
    expect(round1[1]).toHaveTextContent(at(4));
    expect(round1[1]).toHaveTextContent(at(5));
    const byes = within(rounds[0]).getAllByTestId("bye-team");
    expect(byes.map((b) => b.textContent)).toEqual([expect.stringContaining(at(1)), expect.stringContaining(at(2))]);

    const semis = within(rounds[1]).getAllByTestId("bracket-game");
    expect(semis[0]).toHaveTextContent(at(1));
    expect(semis[0]).toHaveTextContent("Lowest remaining seed");
    expect(semis[1]).toHaveTextContent(at(2));
  });

  it("does not show the Toilet Bowl teams' bracket", () => {
    renderWithTheme(<Playoffs />);
    expect(screen.queryByRole("region", { name: "Toilet Bowl bracket" })).toBeNull();
  });

  it("lists all 12 teams in seed order in the standings table", () => {
    renderWithTheme(<Playoffs />);
    const rows = within(screen.getByRole("table", { name: "Standings" })).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(12);
    rows.forEach((r, i) => expect(r).toHaveTextContent(seeded[i].manager));
  });
});
