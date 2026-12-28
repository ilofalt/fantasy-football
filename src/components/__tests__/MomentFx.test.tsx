import { act, render, screen } from "@testing-library/react";
import MomentFx, { playFx } from "@/components/MomentFx";
import { playTakeover } from "@/components/beta/MatchupTakeover";

// What a notification's link plays as the page opens (?fx=), and a note's bar as it comes in.

jest.mock("../beta/MatchupTakeover", () => ({ playTakeover: jest.fn(), Takeover: () => null }));

const at = (url: string) => window.history.replaceState(null, "", url);
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => {
  act(() => jest.runOnlyPendingTimers());
  jest.useRealTimers();
  at("/");
});

it("a trade offer's link: the news bar, and ?fx= comes off the address (its trade stays in it)", () => {
  at("/ss.html?fx=trade#trades/offer-t1");
  render(<MomentFx />);
  expect(window.location.search).toBe("");
  expect(window.location.hash).toBe("#trades/offer-t1");
  expect(document.querySelector("[data-fx]")).toBeNull();
  act(() => jest.advanceTimersByTime(600));
  expect(document.querySelector("[data-fx=trade]")?.textContent).toContain("DEAL… OR NO DEAL?");
  act(() => jest.advanceTimersByTime(4900));
  expect(document.querySelector("[data-fx]")).toBeNull();
});

it("a trade accepted's link: the whole screen", () => {
  at("/beta.html?fx=tradeAccepted#trades/offer-t1");
  render(<MomentFx />);
  act(() => jest.advanceTimersByTime(600));
  expect(document.querySelector("[data-fx=tradeAccepted]")?.textContent).toContain("IT'S A DEAL!");
});

it("a takeover's link waits for the viewer's matchup, with nothing over the page", () => {
  at("/?fx=clinched#matchups/isaiah-vs-daniel");
  render(<MomentFx />);
  expect(playTakeover).toHaveBeenCalledWith("clinched", null, { wait: true });
  act(() => jest.advanceTimersByTime(1000));
  expect(document.querySelector("[data-fx]")).toBeNull();
  expect(window.location.search).toBe("");
});

it("a moment without an animation, or a made-up one, plays nothing and leaves the address alone", () => {
  for (const fx of ["champ", "mention", "longFg", "nonsense"]) {
    at(`/?fx=${fx}#matchups`);
    const { unmount } = render(<MomentFx />);
    act(() => jest.advanceTimersByTime(1000));
    expect(document.querySelector("[data-fx]")).toBeNull();
    expect(playTakeover).not.toHaveBeenCalled();
    expect(window.location.search).toBe(`?fx=${fx}`);
    unmount();
  }
});

it("a note coming in shows its title in the bar, and the next one replaces it", () => {
  render(<MomentFx />);
  act(() => playFx("waiverWon", "You got Jaylen Warren"));
  const bar = document.querySelector("[data-fx=waiverWon]");
  expect(bar?.textContent).toContain("IT'S FREE REAL ESTATE");
  expect(bar?.textContent).toContain("You got Jaylen Warren");
  expect(screen.getByRole("status")).toBe(bar);
  act(() => playFx("out", "Puka Nacua is out"));
  expect(document.querySelector("[data-fx=waiverWon]")).toBeNull();
  expect(document.querySelector("[data-fx=out]")?.textContent).toContain("Puka Nacua is out");
});
