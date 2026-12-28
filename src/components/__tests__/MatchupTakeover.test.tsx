import { ThemeProvider } from "@mui/material/styles";
import { act, render } from "@testing-library/react";
import { playTakeover, Takeover } from "@/components/beta/MatchupTakeover";
import theme from "@/theme";

// The takeover over a manager's starters on the matchup: clinched, it's over, the week's top and lowest scores.

let recapOpen = false;
jest.mock("../WeeklyRecap", () => ({ useRecap: () => ({ isOpen: recapOpen }) }));

/** A matchup's starters with Isaiah (the viewer) on the left and Daniel on the right. */
const matchup = (me = "Isaiah") => (
  <ThemeProvider theme={theme}>
    <div data-side="left">
      <Takeover manager="Isaiah" mine={me === "Isaiah"} side="left" rows={9} />
    </div>
    <div data-side="right">
      <Takeover manager="Daniel" mine={me === "Daniel"} side="right" rows={9} />
    </div>
  </ThemeProvider>
);
/** Which sides have a takeover up, and of what. */
const shown = (c: HTMLElement) =>
  [...c.querySelectorAll("[data-takeover]")].map(
    (el) => `${el.closest("[data-side]")?.getAttribute("data-side")}:${el.getAttribute("data-takeover")}`,
  );

beforeEach(() => {
  jest.useFakeTimers();
  recapOpen = false;
});
afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

describe("the takeover over a manager's starters", () => {
  it("plays over the viewer's own starters only, wherever they are in the matchup", () => {
    for (const me of ["Isaiah", "Daniel"]) {
      const { container, unmount } = render(matchup(me));
      act(() => playTakeover("clinched", null));
      expect(shown(container)).toEqual([me === "Isaiah" ? "left:clinched" : "right:clinched"]);
      unmount();
    }
  });

  it("plays over a named manager's starters, and over nobody's in a game he isn't in", () => {
    const { container } = render(matchup());
    act(() => playTakeover("high", "Daniel"));
    expect(shown(container)).toEqual(["right:high"]);
    act(() => jest.advanceTimersByTime(5000));
    act(() => playTakeover("dead", "Chris"));
    expect(shown(container)).toEqual([]);
  });

  it("isn't on anyone's starters when the viewer isn't in the game", () => {
    const { container } = render(matchup("Chris"));
    act(() => playTakeover("low", null));
    expect(shown(container)).toEqual([]);
  });

  it("covers every starter, row by row, with its words, and clears itself after a few seconds", () => {
    const { container } = render(matchup());
    act(() => playTakeover("dead", null));
    const el = container.querySelector("[data-takeover=dead]")!;
    expect(el.textContent).toContain("IT'S OVER");
    expect(el.textContent?.match(/⚰️/g)).toHaveLength(9);
    act(() => jest.advanceTimersByTime(4100));
    expect(shown(container)).toEqual(["left:dead"]);
    act(() => jest.advanceTimersByTime(200));
    expect(shown(container)).toEqual([]);
  });

  it("from a tapped note, waits for the matchup to open, plays once, and not again when it's reopened", () => {
    act(() => playTakeover("clinched", null, { wait: true }));
    const first = render(matchup());
    expect(shown(first.container)).toEqual([]);
    act(() => jest.advanceTimersByTime(700));
    expect(shown(first.container)).toEqual(["left:clinched"]);
    first.unmount();
    const again = render(matchup());
    act(() => jest.advanceTimersByTime(1000));
    expect(shown(again.container)).toEqual([]);
  });

  it("from a tapped note, waits for someone else's matchup to be closed and his own to open", () => {
    act(() => playTakeover("high", null, { wait: true }));
    const other = render(matchup("Chris"));
    act(() => jest.advanceTimersByTime(1000));
    expect(shown(other.container)).toEqual([]);
    other.unmount();
    const his = render(matchup());
    act(() => jest.advanceTimersByTime(700));
    expect(shown(his.container)).toEqual(["left:high"]);
  });

  it("from a tapped note, waits while the weekly recap is up over the matchup", () => {
    recapOpen = true;
    act(() => playTakeover("low", null, { wait: true }));
    const { container, rerender } = render(matchup());
    act(() => jest.advanceTimersByTime(2000));
    expect(shown(container)).toEqual([]);
    recapOpen = false;
    rerender(matchup());
    act(() => jest.advanceTimersByTime(700));
    expect(shown(container)).toEqual(["left:low"]);
  });
});
