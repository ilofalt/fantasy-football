import { fireEvent, renderWithTheme, screen, within } from "@/test-utils";
import ToiletBowl from "../ToiletBowl";
import BracketView from "../BracketView";
import { seedingStandings } from "@/content/projectedStandings";
import type { PostseasonBracket } from "@/content/postseason";
import { seedTeams } from "@/lib/playoffs/seed";

describe("ToiletBowl", () => {
  const seeded = seedTeams(seedingStandings());
  const at = (seed: number) => seeded.find((t) => t.seed === seed)!.manager;

  it("opens with 7 vs 10 and 8 vs 9, with 11 and 12 on a bye", () => {
    renderWithTheme(<ToiletBowl />);
    expect(screen.getByRole("heading", { level: 2, name: "Toilet Bowl" })).toBeInTheDocument();
    const bracket = screen.getByRole("region", { name: "Toilet Bowl bracket" });
    const [round1, round2, final] = within(bracket).getAllByTestId("bracket-round");

    const games = within(round1).getAllByTestId("bracket-game");
    expect(games[0]).toHaveTextContent(at(7));
    expect(games[0]).toHaveTextContent(at(10));
    expect(games[1]).toHaveTextContent(at(8));
    expect(games[1]).toHaveTextContent(at(9));
    const byes = within(round1).getAllByTestId("bye-team");
    expect(byes[0]).toHaveTextContent(at(11));
    expect(byes[1]).toHaveTextContent(at(12));

    // The bye teams enter in week 16; week 17 is the Toilet Bowl itself.
    expect(round2).toHaveTextContent(at(11));
    expect(round2).toHaveTextContent(at(12));
    expect(final).toHaveTextContent("Week 17 · The Toilet Bowl");
  });

  it("opens a game's matchup screen when it's clicked", async () => {
    renderWithTheme(<ToiletBowl />);
    const bracket = screen.getByRole("region", { name: "Toilet Bowl bracket" });
    const [round1, round2] = within(bracket).getAllByTestId("bracket-round");
    fireEvent.click(within(round1).getByRole("button", { name: `Open ${at(7)} vs. ${at(10)}, Week 15` }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(new RegExp(`Week 15: (${at(7)} vs\\. ${at(10)}|${at(10)} vs\\. ${at(7)})`))).toBeInTheDocument();
    // Next week's games have no lineups yet, so they aren't buttons.
    expect(within(round2).queryByRole("button")).not.toBeInTheDocument();
  });

  it("explains that the loser moves on", () => {
    renderWithTheme(<ToiletBowl />);
    expect(screen.getByText(/the loser moves on/)).toBeInTheDocument();
  });
});

describe("BracketView results", () => {
  const seeded = seedTeams(seedingStandings());
  const game = (scores: [number, number]): PostseasonBracket["rounds"] => [
    { week: 15, name: "Round 1", games: [{ slots: [{ seed: 7 }, { seed: 10 }], scores }] },
    { week: 16, name: "Round 2", games: [{ slots: [{ label: "TBD" }, { label: "TBD" }] }] },
  ];

  it("in the Toilet Bowl, marks the loser as moving on", () => {
    renderWithTheme(<BracketView label="tb" seeded={seeded} bracket={{ advances: "loser", rounds: game([100, 90]) }} />);
    const [g] = screen.getAllByTestId("bracket-game");
    expect(g).toHaveTextContent("Safe");
    expect(g).toHaveTextContent("Moves on");
  });

  it("in the playoffs, a tie goes to the higher seed", () => {
    renderWithTheme(<BracketView label="po" seeded={seeded} bracket={{ advances: "winner", rounds: game([95, 95]) }} />);
    const lines = screen.getAllByTestId("bracket-game")[0].textContent!;
    expect(lines.indexOf("Advances")).toBeLessThan(lines.indexOf(seeded[9].manager));
  });
});
