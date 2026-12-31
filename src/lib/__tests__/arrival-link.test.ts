import { arrivalHash, parseHash, splitArrival, splitTouchdown } from "../permalink";
import { withFx } from "../notify/sound";

describe("a player-joining note's link", () => {
  it("opens his matchup and names who arrives, the way the rows know them", () => {
    const hash = arrivalHash(["Amon-Ra St. Brown", "Josh Allen"], "trade", ["Isaiah", "Daniel"]);
    expect(hash).toBe("#matchups/isaiah-vs-daniel/new/amonra%20st%20brown,josh%20allen/trade");
    const { tab, anchor } = parseHash(hash);
    expect(tab).toBe("matchups");
    // Not a touchdown's or a mistake's.
    const split = splitTouchdown(anchor);
    expect(split.touchdown).toBeNull();
    expect(split.blunder).toBeNull();
    expect(splitArrival(split.anchor)).toEqual({
      anchor: "isaiah-vs-daniel",
      arrival: { keys: ["amonra st brown", "josh allen"], kind: "trade" },
    });
  });

  it("opens My Team on a bye", () => {
    const { tab, anchor } = parseHash(arrivalHash(["Lions"], "waiver", null));
    expect(tab).toBe("team");
    expect(splitArrival(anchor)).toEqual({ anchor: null, arrival: { keys: ["lions"], kind: "waiver" } });
  });

  it("leaves every other link alone", () => {
    expect(splitArrival("isaiah-vs-daniel")).toEqual({ anchor: "isaiah-vs-daniel", arrival: null });
    expect(splitArrival("isaiah-vs-daniel/new/x/free")).toEqual({
      anchor: "isaiah-vs-daniel/new/x/free",
      arrival: null,
    });
    expect(splitArrival(null)).toEqual({ anchor: null, arrival: null });
  });

  it("a waiver claim's goes straight to the row; a trade's plays its full screen first", () => {
    const waiver = `/ss.html${arrivalHash(["Josh Allen"], "waiver", ["Isaiah", "Daniel"])}`;
    expect(withFx(waiver, "waiverWon")).toBe(waiver);
    expect(withFx(`/ss.html${arrivalHash(["Josh Allen"], "trade", ["Isaiah", "Daniel"])}`, "tradeAccepted")).toBe(
      "/ss.html?fx=tradeAccepted#matchups/isaiah-vs-daniel/new/josh%20allen/trade",
    );
  });
});
