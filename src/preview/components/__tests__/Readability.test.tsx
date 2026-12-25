import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { MoveText } from "@/preview/components/beta/LeaguePanel";
import { injuryShort } from "@/preview/components/beta/PlayerNews";

jest.mock("../beta/BetaContext", () => ({ useBeta: () => ({ players: [] }) }));

describe("secondary text", () => {
  it("never asks for a color MUI ignores", () => {
    // Since MUI 9, <Typography color="text.secondary"> does nothing: the text comes out full strength. It's
    // color="textSecondary" there ("text.secondary" is still right inside sx).
    const src = join(process.cwd(), "src/preview");
    const bad = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".tsx") && !f.includes("__tests__"))
      .filter((f) =>
        /\scolor=("|\{[^}\n]*")(text|error|success|warning|info|primary)\.[a-zA-Z]+"/.test(
          readFileSync(join(src, f), "utf8"),
        ),
      );
    expect(bad).toEqual([]);
  });
});

describe("an injury beside a name on a phone", () => {
  it("is the letters Yahoo uses", () => {
    expect(["Questionable", "Doubtful", "Out", "Injured Reserve", "IR", "Suspension"].map(injuryShort)).toEqual([
      "Q",
      "D",
      "O",
      "IR",
      "IR",
      "SUS",
    ]);
    // One it doesn't know keeps its word.
    expect(injuryShort("Illness")).toBe("Illness");
  });
});

describe("a trade in a list of moves", () => {
  it("gives each side its own line", () => {
    render(
      <MoveText text="Isaiah traded with Daniel: Isaiah got Bhayshul Tuten (RB), Daniel got George Pickens (WR)." />,
    );
    expect(screen.getByText("Isaiah got Bhayshul Tuten (RB)")).toBeInTheDocument();
    expect(screen.getByText("Daniel got George Pickens (WR)")).toBeInTheDocument();
  });

  it("leaves any other move as it's written", () => {
    render(<MoveText text="Zachary dropped Falcons (D/ST)." />);
    expect(screen.getByText("Zachary dropped Falcons (D/ST).")).toBeInTheDocument();
  });
});
