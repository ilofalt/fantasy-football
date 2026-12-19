import type { PostseasonBracket } from "@/content/postseason";
import type { HistoryGame } from "@/lib/history/types";
import type { LivePoints } from "@/lib/live/types";
import { autoScore, finalizeWeek, generateSchedule, roundRobin } from "../engine";
import { gameFor, resultOf, seasonSchedule } from "../schedule";
import type { BetaState, RosterEntry } from "../types";

const TWELVE = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

function makeState(week: number, managers = TWELVE, record = { w: 0, l: 0, t: 0 }): BetaState {
  return {
    season: 2026,
    week,
    settings: { tradeReviewHours: 48, tradeDeadline: null, lineupsLocked: false },
    teams: Object.fromEntries(managers.map((m) => [m, { manager: m, faab: 100, roster: [], picks: [], base: record }])),
    onWaivers: {},
    claims: [],
    waiverPriority: [...managers],
    trades: [],
    matchups: {},
    scores: {},
    adjustments: [],
    log: [],
  };
}

describe("roundRobin", () => {
  it("has every team play once a week and every other team once in 11 weeks", () => {
    const weeks = roundRobin(TWELVE, 11);
    const met = new Set<string>();
    for (const games of weeks) {
      expect(games).toHaveLength(6);
      const playing = games.flat();
      expect(new Set(playing).size).toBe(12);
      for (const [a, b] of games) met.add([a, b].sort().join("-"));
    }
    expect(met.size).toBe(66); // 12 choose 2
  });

  it("repeats the cycle to fill a 14-week season", () => {
    const weeks = roundRobin(TWELVE, 14);
    expect(weeks).toHaveLength(14);
    expect(weeks[11]).toEqual(weeks[0]);
  });

  it("gives one team a bye each week with an odd count", () => {
    const weeks = roundRobin(["A", "B", "C", "D", "E"], 5);
    for (const games of weeks) expect(games).toHaveLength(2);
  });
});

describe("generateSchedule", () => {
  it("fills every regular-season week still to come", () => {
    const r = generateSchedule(makeState(1), TWELVE, false, 0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (let w = 1; w <= 14; w++) expect(r.state.matchups[String(w)]).toHaveLength(6);
    expect(r.state.matchups["15"]).toBeUndefined();
  });

  it("keeps weeks already set and finished weeks", () => {
    const s = makeState(3);
    s.matchups["3"] = [["A", "B"]];
    s.matchups["2"] = [["A", "C"]];
    s.scores["2"] = { A: 1, C: 2 };
    const r = generateSchedule(s, TWELVE, false, 0);
    expect(r.ok && r.state.matchups["3"]).toEqual([["A", "B"]]);
    expect(r.ok && r.state.matchups["2"]).toEqual([["A", "C"]]);
    expect(r.ok && r.state.matchups["4"]).toHaveLength(6);
    // Replacing redoes week 3 but still leaves the finished week alone.
    const again = generateSchedule(s, TWELVE, true, 0);
    expect(again.ok && again.state.matchups["3"]).toHaveLength(6);
    expect(again.ok && again.state.matchups["2"]).toEqual([["A", "C"]]);
  });

  it("refuses a bad manager list and a finished regular season", () => {
    expect(generateSchedule(makeState(1), TWELVE.slice(1), false, 0).ok).toBe(false);
    expect(generateSchedule(makeState(1), [...TWELVE.slice(1), "B"], false, 0).ok).toBe(false);
    expect(generateSchedule(makeState(15), TWELVE, false, 0).ok).toBe(false);
  });
});

describe("box scores", () => {
  const roster: RosterEntry[] = [
    { id: "qb|PHI", name: "QB Guy", pos: "QB", team: "PHI", slot: "QB" },
    { id: "rb|SEA", name: "RB Guy", pos: "RB", team: "SEA", slot: "BN" },
  ];
  it("saves each team's lineup and points when a week goes final", () => {
    const s = makeState(15, ["A", "B"]);
    s.teams.A.roster = roster;
    s.matchups["15"] = [["A", "B"]];
    const live = {
      source: "ESPN",
      season: 2026,
      seasonType: 2,
      week: 15,
      updatedAt: "",
      games: { PHI: { state: "post", detail: "Final" }, SEA: { state: "post", detail: "Final" } },
      players: {
        "qb guy|PHI": { name: "QB Guy", team: "PHI", points: 20.5, line: "2 Pass TD" },
        "rb guy|SEA": { name: "RB Guy", team: "SEA", points: 9, line: "90 Rush Yds" },
      },
      defenses: {},
    } as LivePoints;
    const next = autoScore(s, live, 0);
    expect(next.scores["15"]).toEqual({ A: 20.5, B: 0 });
    expect(next.boxes?.["15"]?.A).toEqual([
      { ...roster[0], points: 20.5, line: "2 Pass TD" },
      { ...roster[1], points: 9, line: "90 Rush Yds" },
    ]);
  });

  it("keeps the lineup, without points, when the commissioner closes a week by hand", () => {
    const s = makeState(15, ["A", "B"]);
    s.teams.A.roster = roster;
    s.matchups["15"] = [["A", "B"]];
    const r = finalizeWeek(s, 15, { A: 10, B: 5 }, 0);
    expect(r.ok && r.state.boxes?.["15"]?.A.map((e) => e.points)).toEqual([null, null]);
  });
});

describe("seasonSchedule", () => {
  const brackets: { playoffs: PostseasonBracket; toiletbowl: PostseasonBracket } = {
    playoffs: {
      rounds: [
        { week: 15, name: "Round 1", games: [{ slots: [{ seed: 3 }, { seed: 6 }] }, { slots: [{ seed: 4 }, { seed: 5 }] }] },
        { week: 16, name: "Semifinals", games: [{ slots: [{ seed: 1 }, { label: "Lowest remaining seed" }] }] },
      ],
    } as unknown as PostseasonBracket,
    toiletbowl: { rounds: [] } as unknown as PostseasonBracket,
  };
  const yahoo: HistoryGame[] = [
    { year: 2026, week: 1, a: "A", aScore: 100, b: "B", bScore: 90, type: "regular" },
    { year: 2025, week: 1, a: "A", aScore: 1, b: "C", bScore: 2, type: "regular" },
  ];

  it("runs Week 1 to 17, from Yahoo, the beta and the brackets", () => {
    const s = makeState(15, TWELVE, { w: 7, l: 7, t: 0 });
    s.matchups["15"] = [["C", "F", "playoffs"]];
    const weeks = seasonSchedule(s, yahoo, brackets);
    expect(weeks.map((w) => w.week)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
    expect(weeks[0].games).toHaveLength(1);
    expect(weeks[0].games[0].source).toBe("yahoo");
    expect(resultOf(weeks[0].games[0])).toBe("W");
    expect(weeks[14].games[0].source).toBe("beta");
    expect(weeks[14].byes).toContain("A");
    const semi = weeks[15].games[0];
    expect(semi.source).toBe("tbd");
    expect(semi.sides[0].manager).not.toBeNull(); // the 1 seed is known
    expect(semi.sides[1]).toEqual({ manager: null, label: "Lowest remaining seed", score: null });
    expect(weeks[15].byes).toEqual([]);
  });

  it("puts the asked-for manager first", () => {
    const weeks = seasonSchedule(makeState(15, TWELVE, { w: 7, l: 7, t: 0 }), yahoo, brackets);
    const g = gameFor(weeks[0], "B")!;
    expect(g.sides[0].manager).toBe("B");
    expect(resultOf(g)).toBe("L");
    expect(gameFor(weeks[0], "L")).toBeNull();
  });
});
