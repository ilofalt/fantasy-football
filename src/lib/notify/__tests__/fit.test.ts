/**
 * Every game-day notification fits on a phone (fit.ts): for every pair of managers, at every margin, with
 * three-digit scores and a long name, the body is at most BODY_MAX and the title at most TITLE_MAX. A roast
 * that's too long for its note is skipped for one that fits, not cut off.
 */
import type { LiveGame, LivePoints } from "@/lib/live/types";
import { blunderAlerts, byeAlert, resultAlert, touchdownAlerts, type ScoringTeam } from "../alerts";
import { BODY_MAX, TITLE_MAX, scoreLine } from "../fit";
import { decidedAlerts, longAlerts } from "../moments";
import { pickFitting, TD_ROASTS } from "../roasts";

const NOW = Date.parse("2026-12-27T22:00:00Z");
const on: LiveGame = { state: "in", detail: "Q3 5:00", start: "2026-12-27T18:00:00Z" };
const over: LiveGame = { state: "post", detail: "Final", start: "2026-12-27T18:00:00Z" };
const MANAGERS = Object.keys(TD_ROASTS.close);
const pairs = MANAGERS.flatMap((a) => MANAGERS.filter((b) => b !== a).map((b) => [a, b] as const));
/** Close, behind and blowout, from both sides, with the longest numbers a score can have. */
const SCORES: [number, number][] = [
  [188.88, 184.44],
  [184.44, 188.88],
  [188.88, 168.88],
  [168.88, 188.88],
  [188.88, 108.88],
  [108.88, 188.88],
];
/** A long name; the title has it after the play and whose player he is. */
const NAME = "Trevor Lawrence";
const KEY = "trevor lawrence|JAX";

function live(games: Record<string, LiveGame>): LivePoints {
  return {
    source: "ESPN",
    season: 2026,
    seasonType: 2,
    week: 17,
    updatedAt: "",
    games,
    players: { [KEY]: { name: NAME, team: "JAX", points: 38.88, line: "", long: { td: [88], fg: [58] } } },
    defenses: {},
  };
}
const team = (manager: string, points: number, slot = "QB"): ScoringTeam => ({
  manager,
  points,
  players: [{ name: NAME, nflTeam: "JAX", position: "QB", slot }],
});

const notes: { title: string; body: string }[] = [];
afterEach(() => {
  for (const n of notes.splice(0)) {
    expect([n.body, n.body.length]).toEqual([n.body, Math.min(n.body.length, BODY_MAX)]);
    expect([n.title, n.title.length]).toEqual([n.title, Math.min(n.title.length, TITLE_MAX)]);
  }
});

describe("every notification fits on a phone", () => {
  it("picks the roast in turn when it fits, the next one that does when it doesn't", () => {
    const lines = ["a long one here", "short", "medium one"];
    expect(pickFitting(lines, 0)).toBe("a long one here");
    expect(pickFitting(lines, 0, 10)).toBe("short");
    expect(pickFitting(lines, 2, 10)).toBe("medium one");
    expect(pickFitting(lines, 0, 2)).toBe("short");
    expect(pickFitting([], 0, 10)).toBe("");
  });

  it("says the score short", () => {
    expect(scoreLine(90, 80, "Daniel")).toBe("Up 90.00\u201380.00 on Daniel.");
    expect(scoreLine(80, 90, "Daniel")).toBe("Down 80.00\u201390.00 to Daniel.");
    expect(scoreLine(80, 80, "Daniel")).toBe("Tied with Daniel at 80.00.");
    expect(scoreLine(90, 80)).toBe("You're up 90.00\u201380.00.");
  });

  it("touchdowns: one on the bench, or two at once", () => {
    for (const [a, b] of pairs)
      for (const [mine, theirs] of SCORES)
        for (const [slot, fresh] of [
          ["BN", [1, 0, 0, 0, 0]],
          ["QB", [1, 1, 0, 0, 0]],
        ] as const)
          // Each starts the roasts at a different line.
          for (let n = 0; n < 3; n++)
            notes.push(
              ...touchdownAlerts(
                team(a, mine, slot),
                team(b, theirs),
                { [KEY]: [n, 0, 0, 0, 0] },
                { [KEY]: [n + fresh[0], fresh[1], 0, 0, 0] },
                live({ JAX: on }),
                NOW,
              ),
            );
    expect(notes.length).toBeGreaterThan(pairs.length);
  });

  it("mistakes, to both managers", () => {
    for (const [a, b] of pairs)
      for (const [mine, theirs] of SCORES)
        for (let what = 0; what < 4; what++)
          for (const count of [1, 2]) {
            const after = [0, 0, 0, 0];
            after[what] = count;
            notes.push(...blunderAlerts(team(a, mine), team(b, theirs), {}, { [KEY]: after }, live({ JAX: on }), NOW));
          }
    expect(notes.length).toBeGreaterThan(pairs.length);
  });

  it("long touchdowns and field goals", () => {
    for (const [a, b] of pairs)
      for (const [mine, theirs] of SCORES)
        notes.push(
          ...longAlerts(team(a, mine), team(b, theirs), {}, { [KEY]: [1, 1, 0] }, {}, {}, live({ JAX: on }), NOW),
        );
    expect(notes.length).toBeGreaterThan(pairs.length);
  });

  it("a game decided early", () => {
    for (const [a, b] of pairs) {
      const d = decidedAlerts(team(a, 188.88), team(b, 108.88), live({ JAX: over }), NOW);
      notes.push(...d!.alerts);
    }
  });

  it("results, the week's best and worst, the title game, the Toilet Bowl and a bye", () => {
    for (const [a, b] of pairs)
      for (const [mine, theirs] of SCORES)
        for (const safe of [false, true])
          // The top score won its game, and the lowest lost.
          for (const moment of [undefined, mine > theirs ? "high" : "low", "champ", "toilet"] as const)
            notes.push(resultAlert({ manager: a, points: mine }, { manager: b, points: theirs }, 17, safe, moment));
    for (const m of MANAGERS) for (const rank of [1, 2, 6, 11, 12]) notes.push(byeAlert(m, 188.88, rank, 12, 17));
  });
});
