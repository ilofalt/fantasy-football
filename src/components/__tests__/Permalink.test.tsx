import { act, fireEvent, renderWithTheme, screen } from "@/test-utils";
import Permalink from "../Permalink";

describe("Permalink", () => {
  beforeEach(() => window.history.replaceState(null, "", "/"));

  function clipboard() {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    return writeText;
  }

  it("links to the item's share page", () => {
    renderWithTheme(<Permalink tab="news" anchor="week-7-preview" label="Week 7 preview" />);
    expect(screen.getByRole("link", { name: "Copy link to Week 7 preview" })).toHaveAttribute(
      "href",
      "/s/news/week-7-preview.html",
    );
  });

  it("points the address bar at the item and copies its share page, which previews it", async () => {
    const writeText = clipboard();
    renderWithTheme(<Permalink tab="news" anchor="week-7-preview" label="Week 7 preview" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("link", { name: "Copy link to Week 7 preview" }));
    });
    expect(window.location.hash).toBe("#news/week-7-preview");
    expect(writeText).toHaveBeenCalledWith("http://localhost/s/news/week-7-preview.html");
  });

  it("copies the site's own link for an item without a share page", async () => {
    const writeText = clipboard();
    renderWithTheme(<Permalink tab="sportsbook" anchor="bet-42" label="this bet" share={false} />);
    const link = screen.getByRole("link", { name: "Copy link to this bet" });
    expect(link).toHaveAttribute("href", "#sportsbook/bet-42");
    await act(async () => {
      fireEvent.click(link);
    });
    expect(writeText).toHaveBeenCalledWith("http://localhost/#sportsbook/bet-42");
  });
});
