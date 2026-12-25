import { renderWithTheme, screen, fireEvent, waitFor, within } from "@/test-utils";
import ColorwayPicker from "@/preview/components/ColorwayPicker";

const scheme = () => document.documentElement.getAttribute("data-mui-color-scheme");

async function openPicker() {
  const button = await screen.findByLabelText("Colors");
  await waitFor(() => expect(button).toBeVisible());
  fireEvent.click(button);
  return within(await screen.findByRole("menu", { name: "Colors" }));
}

describe("ColorwayPicker", () => {
  beforeEach(() => localStorage.clear());

  it("lists every colorway and matching the phone", async () => {
    renderWithTheme(<ColorwayPicker />);
    const menu = await openPicker();
    const names = menu.getAllByRole("menuitemradio").map((el) => el.textContent);
    expect(names).toEqual([
      expect.stringContaining("Match my phone"),
      expect.stringContaining("Daylight"),
      expect.stringContaining("Night game"),
      expect.stringContaining("Turf"),
      expect.stringContaining("Blackout"),
      expect.stringContaining("Field Day"),
      expect.stringContaining("Throwback"),
    ]);
    // Nobody has picked yet, so the page follows the phone.
    expect(menu.getByRole("menuitemradio", { name: /Match my phone/ })).toHaveAttribute("aria-checked", "true");
  });

  it("switches to a dark colorway, and back to following the phone", async () => {
    renderWithTheme(<ColorwayPicker />);
    fireEvent.click((await openPicker()).getByRole("menuitemradio", { name: /Turf/ }));
    await waitFor(() => expect(scheme()).toBe("turf"));
    expect(localStorage.getItem("mui-mode")).toBe("dark");

    const menu = await openPicker();
    expect(menu.getByRole("menuitemradio", { name: /Turf/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(menu.getByRole("menuitemradio", { name: /Match my phone/ }));
    await waitFor(() => expect(localStorage.getItem("mui-mode")).toBe("system"));
    expect(localStorage.getItem("mui-color-scheme-dark")).toBe("dark");
  });

  it("switches to a light colorway", async () => {
    renderWithTheme(<ColorwayPicker />);
    fireEvent.click((await openPicker()).getByRole("menuitemradio", { name: /Throwback/ }));
    await waitFor(() => expect(scheme()).toBe("throwback"));
    expect(localStorage.getItem("mui-mode")).toBe("light");
  });
});
