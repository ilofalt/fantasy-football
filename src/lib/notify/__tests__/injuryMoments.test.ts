import { BODY_MAX, TITLE_MAX } from "../fit";
import { injuryClass, injuryMoment, injuryMoments } from "../injuryMoments";
import { MOMENT_ROASTS } from "../moment-roasts";

describe("injury moments", () => {
  it("sorts ESPN's statuses", () => {
    expect(["", "Active", "healthy", "Probable"].map(injuryClass)).toEqual(["ok", "ok", "ok", "ok"]);
    expect(injuryClass(undefined)).toBe("ok");
    expect(["Questionable", "Doubtful"].map(injuryClass)).toEqual(["q", "q"]);
    expect(injuryClass("Out")).toBe("out");
    expect(injuryClass("Injured Reserve")).toBe("ir");
    expect(injuryClass("Suspension")).toBe("other");
  });

  it("is Out when he's ruled out or put on IR, cleared from Questionable or Doubtful, and activated off IR", () => {
    expect(injuryMoment("q", "out")).toBe("out");
    expect(injuryMoment("ok", "ir")).toBe("out");
    // Already out: moving from Out to IR, or back, is nothing new.
    expect(injuryMoment("out", "ir")).toBeNull();
    expect(injuryMoment("ir", "out")).toBeNull();
    expect(injuryMoment("q", "ok")).toBe("cleared");
    // Questionable to Doubtful, or Out to healthy, isn't a Questionable player cleared.
    expect(injuryMoment("q", "q")).toBeNull();
    expect(injuryMoment("out", "ok")).toBeNull();
    expect(injuryMoment("ir", "ok")).toBe("activated");
    expect(injuryMoment("ir", "q")).toBe("activated");
  });

  it("only counts players in both looks, and nothing when too many change at once", () => {
    expect([...injuryMoments({ a: "q", b: "ok" }, { a: "ok", b: "out", c: "out" })]).toEqual([
      ["a", "cleared"],
      ["b", "out"],
    ]);
    const all = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`p${i}`, "q" as const]));
    const none = Object.fromEntries(Object.keys(all).map((k) => [k, "ok" as const]));
    expect(injuryMoments(all, none).size).toBe(0);
  });

  it("fits every injury note on a phone, with a long name and every roast (fit.ts)", () => {
    const name = "Amon-Ra St. Brown";
    const notes: [string, string][] = [
      [`${name} is out`, "He's in your starting lineup."],
      [`${name} is good to go`, "He's cleared to play, and he's in your starting lineup."],
      [`${name} is off IR`, "He's back, so he can't stay in your IR spot."],
    ];
    const moments = ["out", "cleared", "activated"] as const;
    notes.forEach(([title, body], i) => {
      expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
      for (const lines of Object.values(MOMENT_ROASTS.moments[moments[i]]))
        for (const roast of lines) expect(`${body} ${roast}`.length).toBeLessThanOrEqual(BODY_MAX);
    });
  });
});
