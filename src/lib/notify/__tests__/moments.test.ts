import { MANAGERS_BY_TEAM } from "@/content/managers";
import type { LiveGame, LivePoints } from "@/lib/live/types";
import { byeAlert, resultAlert, type ScoringTeam } from "../alerts";
import { MOMENT_ROASTS, momentRoast } from "../moment-roasts";
import { decidedAlerts, longAlerts, longsIn } from "../moments";
import { withFx } from "../sound";

const NOW = Date.parse("2026-12-27T22:00:00Z");
const on: LiveGame = { state: "in", detail: "Q3 5:00", start: "2026-12-27T18:00:00Z" };
const over: LiveGame = { state: "post", detail: "Final", start: "2026-12-27T18:00:00Z" };
const later: LiveGame = { state: "pre", detail: "Mon 6:15 PM", start: "2026-12-29T01:15:00Z" };

function live(games: Record<string, LiveGame>, players: LivePoints["players"] = {}): LivePoints {
  return { source: "ESPN", season: 2026, seasonType: 2, week: 17, updatedAt: "", games, players, defenses: {} };
}
const team = (manager: string, points: number, players: [string, string, string?][]): ScoringTeam => ({
  manager,
  points,
  players: players.map(([name, nflTeam, position = "WR"]) => ({ name, nflTeam, position, slot: position })),
});

describe("a game decided before it's over", () => {
  it("tells the winner he's clinched it and the loser it's over, once the team behind has nobody left", () => {
    const isaiah = team("Isaiah", 120, [
      ["A", "SF"],
      ["B", "DET"],
    ]);
    const daniel = team("Daniel", 90, [["C", "SF"]]);
    // Daniel's guy is still on: not yet.
    expect(decidedAlerts(isaiah, daniel, live({ SF: on, DET: later }), NOW)).toBeNull();
    const d = decidedAlerts(isaiah, daniel, live({ SF: over, DET: later }), NOW)!;
    expect(d.alerts.map((a) => [a.to, a.title, a.sound, a.hash])).toEqual([
      ["Isaiah", "You've clinched it against Daniel 🔒", "clinched", "#matchups/isaiah-vs-daniel"],
      ["Daniel", "It's over against Isaiah", "dead", "#matchups/daniel-vs-isaiah"],
    ]);
    expect(d.alerts[1].body).toMatch(/^You have nobody left to play, and Isaiah is up 30\.00\. /);
    expect(MOMENT_ROASTS.moments.dead.Daniel.some((r) => d.alerts[1].body.endsWith(r))).toBe(true);
    expect(MOMENT_ROASTS.moments.clinched.Daniel.some((r) => d.alerts[0].body.endsWith(r))).toBe(true);
  });

  it("waits while the team ahead could still lose the lead with players still to play", () => {
    // A defense still to play could lose up to 10, a kicker 3, anyone else 4: 17 here.
    const isaiah = team("Isaiah", 106, [
      ["DEF", "DET", "DEF"],
      ["K", "DET", "K"],
      ["X", "DET"],
    ]);
    const daniel = team("Daniel", 90, [["C", "SF"]]);
    expect(decidedAlerts(isaiah, daniel, live({ SF: over, DET: later }), NOW)).toBeNull();
    expect(decidedAlerts({ ...isaiah, points: 108 }, daniel, live({ SF: over, DET: later }), NOW)).not.toBeNull();
  });

  it("leaves a game within a point to the final numbers, and says nothing days later", () => {
    const a = team("Isaiah", 100.5, [["A", "SF"]]);
    const b = team("Daniel", 100, [["C", "SF"]]);
    expect(decidedAlerts(a, b, live({ SF: over }), NOW)).toBeNull();
    const c = team("Daniel", 80, [["C", "SF"]]);
    expect(decidedAlerts(a, c, live({ SF: over }), NOW)).not.toBeNull();
    expect(decidedAlerts(a, c, live({ SF: over }), NOW + 3 * 24 * 3600_000)).toBeNull();
  });
});

describe("long ones", () => {
  it("sends a 50+ yard field goal, and a long touchdown whose distance came after its touchdown note", () => {
    const k = { name: "Jason Myers", team: "SEA", points: 9, line: "57 FG Yds", long: { fg: [57] } };
    const wr = { name: "DK Metcalf", team: "SEA", points: 12, line: "64 Rec Yds, 1 Rec TD", long: { td: [64] } };
    const l = live({ SEA: on }, { "jason myers|SEA": k, "dk metcalf|SEA": wr });
    const me = team("Isaiah", 80, [
      ["Jason Myers", "SEA", "K"],
      ["DK Metcalf", "SEA"],
    ]);
    const them = team("Daniel", 100, []);
    const after = longsIn(l);
    const td = { "dk metcalf|SEA": [0, 0, 1, 0, 0] };
    // The touchdown was told last time; its distance came in now.
    const alerts = longAlerts(me, them, {}, after, td, td, l, NOW);
    expect(alerts.map((a) => [a.to, a.title, a.sound])).toEqual([
      ["Isaiah", "57-yard field goal! Jason Myers", "longFg"],
      ["Isaiah", "That touchdown went 64 yards! DK Metcalf", "bigTd"],
    ]);
    expect(alerts[0].body).toMatch(/^Jason Myers drilled it from 57\. You're losing to Daniel 80\.00 to 100\.00\. ./);
    // Told with its touchdown this time: no second note.
    expect(longAlerts(me, them, {}, after, {}, td, l, NOW).map((a) => a.title)).toEqual([
      "57-yard field goal! Jason Myers",
    ]);
    // Nothing new, nothing sent.
    expect(longAlerts(me, them, after, after, td, td, l, NOW)).toEqual([]);
  });
});

describe("the end of the season and the week", () => {
  it("the title game's winner is champion, and the Toilet Bowl's loser is last", () => {
    const champ = resultAlert({ manager: "Noah", points: 130 }, { manager: "Ethan", points: 110 }, 17, true, "champ");
    expect([champ.title, champ.sound]).toEqual(["🏆 You're the champion! 130.00 to 110.00", "champ"]);
    expect(champ.body).toMatch(/^You beat Ethan by 20\.00 for the title\. ./);
    const toilet = resultAlert({ manager: "Chris", points: 80 }, { manager: "lanny", points: 95 }, 17, false, "toilet");
    expect([toilet.title, toilet.sound]).toEqual(["🚽 You lost the Toilet Bowl, 80.00 to 95.00", "toilet"]);
    expect(MOMENT_ROASTS.moments.toilet.Chris.some((r) => toilet.body.endsWith(r))).toBe(true);
  });

  it("a bye's note plays the top or lowest score's sound, and otherwise none", () => {
    expect(byeAlert("Matthew", 140, 1, 12, 16).sound).toBe("high");
    expect(byeAlert("Matthew", 60, 12, 12, 16).sound).toBe("low");
    expect(byeAlert("Matthew", 100, 6, 12, 16).sound).toBeUndefined();
  });
});

describe("the roasts", () => {
  const managers = [...new Set(Object.values(MANAGERS_BY_TEAM))];

  it("have lines about every manager for every moment", () => {
    expect(managers.length).toBeGreaterThanOrEqual(12);
    for (const [moment, lines] of Object.entries(MOMENT_ROASTS.moments))
      for (const m of managers) expect([moment, m, (lines[m] ?? []).length > 0]).toEqual([moment, m, true]);
  });

  it("stay the same for the same moment, and fall back for anyone else", () => {
    expect(momentRoast("out", "Raymond", "x")).toBe(momentRoast("out", "Raymond", "x"));
    expect(MOMENT_ROASTS.moments.out._).toContain(momentRoast("out", "Somebody", "x"));
  });
});

describe("a note's link asks for its animation", () => {
  it("adds ?fx= before the hash for the ones with an animation, but not to a touchdown's or mistake's link", () => {
    expect(withFx("/#matchups/isaiah-vs-daniel", "clinched")).toBe("/?fx=clinched#matchups/isaiah-vs-daniel");
    expect(withFx("/#matchups/isaiah-vs-daniel", "high")).toBe("/?fx=high#matchups/isaiah-vs-daniel");
    expect(withFx("/ss.html#trades/offer-t1", "tradeAccepted")).toBe("/ss.html?fx=tradeAccepted#trades/offer-t1");
    // Only their sound: the title game, the Toilet Bowl, an @-mention, a long play (its row has its banner).
    expect(withFx("/?recap=17", "champ")).toBe("/?recap=17");
    expect(withFx("/#matchups/a-vs-b", "longFg")).toBe("/#matchups/a-vs-b");
    expect(withFx("/ss.html#trades", "trade")).toBe("/ss.html?fx=trade#trades");
    expect(withFx("/#matchups/a-vs-b/td/x/1/6", "bigTd")).toBe("/#matchups/a-vs-b/td/x/1/6");
    expect(withFx("/#chat", "chat")).toBe("/#chat");
    expect(withFx("/#matchups/a-vs-b", "oppTd")).toBe("/#matchups/a-vs-b");
  });
});
