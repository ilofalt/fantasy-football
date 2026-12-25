import { fireEvent, renderWithTheme, screen } from "@/test-utils";
import { YAHOO_TIP } from "@/components/beta/YahooLock";
import AuthProvider from "@/components/AuthProvider";
import { standings } from "@/content/standings";
import Home from "../(site)/page";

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

describe("the league site", () => {
  it("opens on Matchups for a visitor, with the Yahoo league's games", async () => {
    const { container } = open();
    expect(await screen.findByRole("heading", { level: 2, name: "Matchups" })).toBeInTheDocument();
    expect(container.querySelector("footer")).not.toBeNull();
    expect(screen.queryByText("Beta test.")).toBeNull();
  });

  it("opens on your own matchup when you're logged in", async () => {
    open("", "Isaiah");
    expect((await screen.findAllByRole("dialog")).some((d) => /Isaiah[\s\S]*Raymond/.test(d.textContent ?? ""))).toBe(
      true,
    );
  });

  it("asks a visitor to log in for My Team", async () => {
    open("#team");
    expect(await screen.findByText("Log in to see My Team")).toBeInTheDocument();
  });

  it("greys out moves, which are made on Yahoo", async () => {
    open("#team", "Isaiah");
    expect(await screen.findByRole("heading", { level: 2, name: "My Team" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save lineup" })).toBeDisabled();
    expect(screen.getAllByRole("note", { name: YAHOO_TIP }).length).toBeGreaterThan(10);
    expect((global.fetch as jest.Mock).mock.calls.some(([url]) => url === "/api/beta/state")).toBe(false);
  });

  it("keeps the old links to the brackets working", async () => {
    open("#toiletbowl");
    expect(await screen.findByRole("region", { name: "Toilet Bowl bracket" })).toBeInTheDocument();
  });

  it("shows Yahoo's standings", async () => {
    open("#standings");
    fireEvent.click(await screen.findByRole("tab", { name: "Standings" }));
    expect(screen.getAllByText(`${standings[0].wins}-${standings[0].losses}`).length).toBeGreaterThan(0);
  });
});
