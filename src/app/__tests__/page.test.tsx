import { fireEvent, renderWithTheme, screen, waitForElementToBeRemoved, within } from "@/test-utils";
import { YAHOO_TIP } from "@/components/beta/YahooLock";
import AuthProvider from "@/components/AuthProvider";
import { leagueReleases } from "@/content/releaseNotes";
import { standings } from "@/content/standings";
import Home from "../page";

const reply = (body: unknown, ok = true) => Promise.resolve({ ok, status: ok ? 200 : 401, json: async () => body });

/** The page as `manager` sees it (nobody logged in by default). Everything else the page loads is missing. */
function open(hash = "", manager: string | null = null) {
  window.history.replaceState(null, "", `/${hash}`);
  Element.prototype.scrollIntoView = jest.fn();
  global.fetch = jest.fn((url: string) =>
    String(url).includes("/api/auth/me")
      ? reply({ user: manager ? { email: "x@example.com", manager } : null })
      : reply({}, false),
  ) as jest.Mock;
  return renderWithTheme(
    <AuthProvider>
      <Home />
    </AuthProvider>,
  );
}

/** Closes the release notes that greet a manager. */
async function closeNotes() {
  const notes = await screen.findByRole("dialog", { name: "What's new" });
  fireEvent.click(within(notes).getByRole("button", { name: "Close" }));
  await waitForElementToBeRemoved(notes);
}

describe("the league site", () => {
  it("opens on Matchups for a visitor, with the Yahoo league's games", async () => {
    const { container } = open();
    expect(await screen.findByRole("heading", { level: 2, name: "Matchups" })).toBeInTheDocument();
    expect(container.querySelector("footer")).not.toBeNull();
    expect(screen.queryByText("Beta test.")).toBeNull();
  });

  it("greets you with the release notes, then opens on your own matchup", async () => {
    open("", "Chris");
    expect(await screen.findByRole("dialog", { name: "What's new" })).toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await closeNotes();
    expect((await screen.findAllByRole("dialog")).some((d) => /Chris[\s\S]*Andrew/.test(d.textContent ?? ""))).toBe(
      true,
    );
  });

  it("asks a visitor to log in for My Team", async () => {
    open("#team");
    expect(await screen.findByText("Log in to see My Team")).toBeInTheDocument();
  });

  it("greys out moves, which are made on Yahoo", async () => {
    open("#team", "Isaiah");
    await closeNotes();
    expect(await screen.findByRole("heading", { level: 2, name: "My Team" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save lineup" })).toBeDisabled();
    expect(screen.getAllByRole("note", { name: YAHOO_TIP }).length).toBeGreaterThan(10);
    expect((global.fetch as jest.Mock).mock.calls.some(([url]) => url === "/api/beta/state")).toBe(false);
  });

  it("clicks through every release you missed", async () => {
    open("", "Isaiah");
    const notes = await screen.findByRole("dialog", { name: "What's new" });
    // By text: finding a button by its role takes much longer, and this list grows with every release.
    const click = (name: string) => fireEvent.click(within(notes).getByText(name, { selector: "button" }));
    const count = leagueReleases.length;
    leagueReleases.forEach((r, i) => {
      expect(within(notes).getByText(`v${r.version}`)).toBeInTheDocument();
      expect(within(notes).getByText(`${i + 1} of ${count}`)).toBeInTheDocument();
      if (i < count - 1) click("Next");
    });
    click("Back");
    expect(within(notes).getByText(`${count - 1} of ${count}`)).toBeInTheDocument();
    click("Next");
    click("Got it");
    await waitForElementToBeRemoved(notes);
  }, 20_000);

  it("goes straight to a linked matchup, without the release notes", async () => {
    open("#matchups/isaiah-vs-raymond", "Isaiah");
    expect((await screen.findAllByRole("dialog")).some((d) => /Raymond/.test(d.textContent ?? ""))).toBe(true);
    expect(screen.queryByRole("dialog", { name: "What's new" })).toBeNull();
  });

  it("leaves a note to tap instead of the pop-up when a notification opened the app", async () => {
    open("?from=notification#standings", "Isaiah");
    const note = await screen.findByRole("region", { name: "Release notes" }, { timeout: 4000 });
    expect(screen.queryByRole("dialog", { name: "What's new" })).toBeNull();
    expect(window.location.search + window.location.hash).toBe("#standings");
    fireEvent.click(within(note).getByRole("button", { name: /See what's new/ }));
    expect(await screen.findByRole("dialog", { name: "What's new" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Release notes" })).toBeNull();
  });

  it("keeps every release under League office", async () => {
    open("#league");
    fireEvent.click(await screen.findByRole("button", { name: /^Release Notes/ }));
    expect(await screen.findByRole("heading", { level: 2, name: "Release Notes" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "v1.0.0" })).toBeInTheDocument();
  });

  it("keeps the old links to the brackets working", async () => {
    open("#toiletbowl");
    expect(await screen.findByRole("region", { name: "Toilet Bowl bracket" })).toBeInTheDocument();
  });

  it("has copy links for the standings and the Most Points race", async () => {
    open("#standings/points-race");
    const race = await screen.findByRole("link", { name: "Copy link to the Most Points race" });
    expect(race).toHaveAttribute("href", "/s/standings/points-race.html");
    expect(document.getElementById("points-race")).toContainElement(race);
    expect(screen.getByRole("link", { name: "Copy link to the standings" })).toHaveAttribute(
      "href",
      "/s/standings/standings.html",
    );
  });

  it("shows Yahoo's standings", async () => {
    open("#standings");
    fireEvent.click(await screen.findByRole("tab", { name: "Standings" }));
    expect(screen.getAllByText(`${standings[0].wins}-${standings[0].losses}`).length).toBeGreaterThan(0);
  });
});
