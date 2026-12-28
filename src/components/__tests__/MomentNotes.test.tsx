import { act, render } from "@testing-library/react";
import NotificationSound from "@/components/NotificationSound";
import { playFx } from "@/components/MomentFx";
import { playTakeover } from "@/components/beta/MatchupTakeover";

// A notification coming in while the site is open: the service worker hands the page its sound, link and title
// (public/sw.js), and the page plays its animation along with the sound.

jest.mock("../MomentFx", () => ({ playFx: jest.fn(), __esModule: true, default: () => null }));
jest.mock("../beta/MatchupTakeover", () => ({ playTakeover: jest.fn(), Takeover: () => null }));

describe("a notification coming in while the site is open", () => {
  /** The service worker's side of it: the page hears the note's sound, link and title. */
  const sw = new EventTarget() as EventTarget & { startMessages: () => void };
  sw.startMessages = () => {};
  beforeAll(() => Object.defineProperty(navigator, "serviceWorker", { value: sw, configurable: true }));

  const arrives = (data: object) =>
    act(() => {
      sw.dispatchEvent(new MessageEvent("message", { data: { type: "ff-sound", ...data } }));
    });

  it("plays each one's animation: over the page, over the viewer's starters, or none", () => {
    render(<NotificationSound />);
    arrives({ sound: "trade", url: "/ss.html#trades/offer-t1", title: "Trade offer from Chris" });
    expect(playFx).toHaveBeenLastCalledWith("trade", "Trade offer from Chris");
    arrives({ sound: "tradeAccepted", url: "/ss.html#trades/offer-t1", title: "Chris accepted your trade" });
    expect(playFx).toHaveBeenLastCalledWith("tradeAccepted", "Chris accepted your trade");
    arrives({ sound: "clinched", url: "/#matchups/isaiah-vs-daniel", title: "You've clinched it" });
    expect(playTakeover).toHaveBeenLastCalledWith("clinched", null);
    // Only their sound: a touchdown (its row has its banner), a mistake, an @-mention, the title game.
    for (const [sound, url] of [
      ["touchdown", "/#matchups/isaiah-vs-daniel/td/x%7CPHI/1/6"],
      ["fumble", "/#matchups/isaiah-vs-daniel/bad/x%7CPHI/fumble/1"],
      ["mention", "/#chat"],
      ["champ", "/?recap=17"],
      ["longFg", "/#matchups/isaiah-vs-daniel"],
    ])
      arrives({ sound, url, title: "x" });
    expect(playFx).toHaveBeenCalledTimes(2);
    expect(playTakeover).toHaveBeenCalledTimes(1);
  });
});
