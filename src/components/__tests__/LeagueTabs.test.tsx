import { fireEvent, renderWithTheme, screen } from "@/test-utils";
import LeagueTabs from "../LeagueTabs";

beforeEach(() => {
  global.fetch = jest.fn(() => new Promise(() => {})) as jest.Mock;
  window.history.replaceState(null, "", "/");
});

/** Opens a group's dropdown and picks one of its tabs. */
function pick(group: string, item: string) {
  fireEvent.click(screen.getByRole("tab", { name: group }));
  fireEvent.click(screen.getByRole("menuitem", { name: item }));
}

describe("LeagueTabs", () => {
  it("starts on Matchups", () => {
    renderWithTheme(<LeagueTabs />);
    expect(screen.getByRole("tab", { name: "Matchups" })).toHaveAttribute("aria-selected", "true");
    expect(document.querySelector("#matchups")).not.toBeNull();
  });

  it("groups tabs into dropdowns", () => {
    renderWithTheme(<LeagueTabs />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
      "Matchups",
      "SportsBook",
      "News",
      "Postseason",
      "League",
      "Transactions",
      "History",
    ]);
    fireEvent.click(screen.getByRole("tab", { name: "Postseason" }));
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Playoffs", "Toilet Bowl"]);
  });

  it("switches between every tab and updates the URL hash", () => {
    renderWithTheme(<LeagueTabs />);

    pick("News", "News");
    expect(screen.getByRole("heading", { name: "League News" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#news");
    expect(screen.getByRole("tab", { name: "News" })).toHaveAttribute("aria-selected", "true");

    pick("News", "Weekly Report");
    expect(screen.getByRole("heading", { level: 2, name: /Week \d+ Report/ })).toBeInTheDocument();
    expect(window.location.hash).toBe("#report");

    pick("Postseason", "Playoffs");
    expect(screen.getByRole("heading", { level: 2, name: "Playoffs" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#playoffs");
    expect(screen.getByRole("tab", { name: "Postseason" })).toHaveAttribute("aria-selected", "true");

    pick("Postseason", "Toilet Bowl");
    expect(screen.getByRole("heading", { level: 2, name: "Toilet Bowl" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#toiletbowl");

    pick("History", "Rivalries");
    expect(screen.getByRole("heading", { level: 2, name: "Rivalries" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#rivalries");

    pick("History", "History Corner");
    expect(screen.getByRole("heading", { level: 2, name: "History Corner" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#history");

    pick("League", "Managers");
    expect(screen.getByRole("heading", { level: 2, name: "Managers" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#managers");

    pick("League", "Trading Cards");
    expect(window.location.hash).toBe("#cards");

    pick("League", "Suggestion Box");
    expect(screen.getByRole("heading", { level: 2, name: "Suggestion Box" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#suggestions");

    pick("League", "Superlatives");
    expect(screen.getByRole("heading", { level: 2, name: "Superlatives" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#superlatives");

    pick("Transactions", "Track Trades");
    expect(screen.getByRole("heading", { level: 2, name: "Track Trades" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#trades");

    pick("Transactions", "Waiver Wire");
    expect(screen.getByRole("heading", { level: 2, name: "Waiver Wire" })).toBeInTheDocument();
    expect(window.location.hash).toBe("#waivers");

    fireEvent.click(screen.getByRole("tab", { name: "Matchups" }));
    expect(window.location.hash).toBe("");
  });

  it("opens the tab named in the URL hash", () => {
    window.history.replaceState(null, "", "/#trades");
    renderWithTheme(<LeagueTabs />);
    expect(screen.getByRole("tab", { name: "Transactions" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { level: 2, name: "Track Trades" })).toBeInTheDocument();
  });

  it("opens the tab from a deep link to a specific item and scrolls to it", () => {
    const scrollIntoView = jest.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    window.history.replaceState(null, "", "/#news/week-15-preview");
    renderWithTheme(<LeagueTabs />);
    expect(screen.getByRole("tab", { name: "News" })).toHaveAttribute("aria-selected", "true");
    expect(document.getElementById("week-15-preview")).not.toBeNull();
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it("falls back to Matchups for an unknown hash", () => {
    window.history.replaceState(null, "", "/#nope");
    renderWithTheme(<LeagueTabs />);
    expect(screen.getByRole("tab", { name: "Matchups" })).toHaveAttribute("aria-selected", "true");
  });
});
