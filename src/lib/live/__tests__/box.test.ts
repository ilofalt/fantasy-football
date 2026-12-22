import { scoreGame, type EspnSummary } from "../scoring";
import { applyLivePoints } from "../apply";
import type { LivePoints } from "../types";
import type { WeekMatchups } from "@/lib/matchups/types";

const athlete = (id: string, displayName: string) => ({ athlete: { id, displayName } });

// A sliver of ESPN's game summary: just the box score.
const summary = {
  header: { competitions: [{ competitors: [] }] },
  boxscore: {
    teams: [],
    players: [
      {
        team: { id: "29", abbreviation: "CAR" },
        statistics: [
          {
            name: "passing",
            keys: ["completions/passingAttempts", "passingYards", "passingTouchdowns", "interceptions"],
            athletes: [{ ...athlete("1", "Bryce Young"), stats: ["18/27", "212", "2", "0"] }],
          },
          {
            name: "rushing",
            keys: ["rushingAttempts", "rushingYards", "rushingTouchdowns"],
            athletes: [{ ...athlete("1", "Bryce Young"), stats: ["3", "14", "0"] }],
          },
          {
            name: "receiving",
            keys: ["receptions", "receivingYards", "receivingTouchdowns", "receivingTargets"],
            athletes: [{ ...athlete("2", "Tetairoa McMillan"), stats: ["3", "56", "1", "4"] }],
          },
          {
            name: "kicking",
            keys: ["fieldGoalsMade/fieldGoalAttempts", "extraPointsMade/extraPointAttempts"],
            athletes: [{ ...athlete("3", "Ryan Fitzgerald"), stats: ["2/3", "3/3"] }],
          },
        ],
      },
    ],
  },
} as unknown as EspnSummary;

describe("box score at a glance", () => {
  const { players } = scoreGame(summary, []);
  const box = (name: string) => players.find((p) => p.name === name)?.box;

  it("lists targets, catches, yards and TDs for a receiver", () => {
    expect(box("Tetairoa McMillan")).toBe("4 tgt, 3 rec, 56 yds, 1 TD");
  });

  it("puts a quarterback's passing and rushing together, leaving out zero TDs and picks", () => {
    expect(box("Bryce Young")).toBe("18/27, 212 yds, 2 TD · 3 car, 14 yds");
  });

  it("gives a kicker's field goals and extra points", () => {
    expect(box("Ryan Fitzgerald")).toBe("FG 2/3, XP 3/3");
  });

  it("shows up on the league site's matchup lineups", () => {
    const week = {
      week: 15,
      updated: "",
      matchups: [
        {
          id: "a-b",
          bracket: "playoffs",
          teams: [
            {
              manager: "A",
              record: "",
              rank: 1,
              logoUrl: null,
              projected: 0,
              players: [
                {
                  slot: "WR",
                  name: "Tetairoa McMillan",
                  position: "WR",
                  nflTeam: "CAR",
                  projected: 12,
                  game: "",
                  imageUrl: null,
                },
              ],
            },
            { manager: "B", record: "", rank: 2, logoUrl: null, projected: 0, players: [] },
          ],
        },
      ],
    } as unknown as WeekMatchups;
    const live: LivePoints = {
      source: "ESPN",
      season: 2026,
      seasonType: 2,
      week: 15,
      updatedAt: "",
      games: { CAR: { state: "in", detail: "4:00 - 2nd" } },
      players: {
        "tetairoa mcmillan|CAR": {
          name: "Tetairoa McMillan",
          team: "CAR",
          points: 15.6,
          line: "",
          box: box("Tetairoa McMillan"),
        },
      },
      defenses: {},
    };
    expect(applyLivePoints(week, live).matchups[0].teams[0].players[0].statLine).toBe("4 tgt, 3 rec, 56 yds, 1 TD");
  });
});

describe("reading ESPN's numbers", () => {
  it("keeps negative yards (Tuten's catch for -1 counted as 0)", () => {
    const { num } = jest.requireActual("../scoring") as typeof import("../scoring");
    expect(num("-1")).toBe(-1);
    expect(num("56")).toBe(56);
    expect(num("3-21")).toBe(3);
    expect(num("18/27")).toBe(18);
    expect(num(undefined)).toBe(0);
  });

  it("scores a reversed play by the ruling after the review", () => {
    const rushing = {
      header: { competitions: [{ competitors: [] }] },
      boxscore: {
        teams: [],
        players: [
          {
            team: { id: "2", abbreviation: "BUF" },
            statistics: [
              {
                name: "rushing",
                keys: ["rushingAttempts", "rushingYards", "rushingTouchdowns"],
                athletes: [{ ...athlete("17", "Josh Allen"), stats: ["1", "10", "0"] }],
              },
            ],
          },
        ],
      },
    } as unknown as EspnSummary;
    const play = {
      type: { text: "Rush" },
      start: { down: 3, distance: 10, team: { $ref: "teams/2" } },
      participants: [{ type: "rusher", athlete: { $ref: "athletes/17" } }],
      text: "J.Allen scrambles right end to CHI 37 for 9 yards (G.Jarrett). Buffalo challenged the short of the line to gain ruling, and the play was REVERSED. J.Allen scrambles right tackle to CHI 36 for 10 yards (G.Jarrett).",
    };
    const { players } = scoreGame(rushing, [play]);
    // 9 yards on 3rd-and-10 was reversed to 10: a first down.
    expect(players.find((p) => p.name === "Josh Allen")?.line).toBe("10 Rush Yds, 1 Rush 1st Downs");
  });
});

describe("defense and first-down details ESPN's totals get wrong", () => {
  // Minnesota (1) at home against Atlanta (2).
  const game = (players: unknown[] = [], teamStats: Record<string, Record<string, string>> = {}) =>
    ({
      header: {
        competitions: [
          {
            competitors: [
              { homeAway: "home", score: "0", team: { id: "1", abbreviation: "MIN" } },
              { homeAway: "away", score: "0", team: { id: "2", abbreviation: "ATL" } },
            ],
          },
        ],
      },
      boxscore: {
        teams: ["1", "2"].map((id) => ({
          team: { id, abbreviation: id === "1" ? "MIN" : "ATL" },
          statistics: Object.entries(teamStats[id] ?? {}).map(([name, displayValue]) => ({ name, displayValue })),
        })),
        players,
      },
    }) as unknown as EspnSummary;
  const defense = (r: ReturnType<typeof scoreGame>, team: string) =>
    r.defenses.find((d) => d.name === team)?.line ?? "";

  it("scores a kickoff return TD once, as a return TD, not also as a defensive TD", () => {
    // ESPN lists Myles Price's kickoff return TD under defensive TDs too (team total 2).
    const players = [
      {
        team: { id: "1", abbreviation: "MIN" },
        statistics: [
          {
            name: "kickReturns",
            keys: ["kickReturns", "kickReturnYards", "kickReturnTouchdowns"],
            athletes: [{ ...athlete("9", "Myles Price"), stats: ["1", "99", "1"] }],
          },
          {
            name: "defensive",
            keys: ["tacklesForLoss", "defensiveTouchdowns"],
            athletes: [{ ...athlete("9", "Myles Price"), stats: ["0", "1"] }],
          },
        ],
      },
    ];
    const line = defense(scoreGame(game(players, { "1": { defensiveTouchdowns: "2" } }), []), "MIN");
    expect(line).toContain("1 Ret TD");
    expect(line).not.toMatch(/\d TD,/);
  });

  it("gives no fumble recovery for a fumble out of the end zone", () => {
    const play = {
      type: { text: "Rush" },
      start: { down: 1, distance: 10, team: { $ref: "teams/1" } },
      text: "J.Hill up the middle to ATL 1 for 36 yards (W.Lee). FUMBLES (W.Lee), touched at ATL 1, ball out of bounds in End Zone, Touchback.",
    };
    const line = defense(scoreGame(game([], { "1": { fumblesLost: "1" } }), [play]), "ATL");
    expect(line).not.toContain("Fum Rec");
  });

  it("scores a blocked extra point returned for 2", () => {
    const play = {
      type: { text: "Passing Touchdown" },
      scoringPlay: true,
      homeScore: 6,
      awayScore: 2,
      start: { down: 1, distance: 5, team: { $ref: "teams/1" } },
      text: "B.Mayfield pass short left to T.Hurst for 5 yards, TOUCHDOWN. extra point is Blocked (E.Burke). DEFENSIVE TWO-POINT ATTEMPT. E.Burke recovered the blocked kick. ATTEMPT SUCCEEDS.",
    };
    expect(defense(scoreGame(game(), [play]), "ATL")).toContain("1 XP Ret");
  });

  const rusher = (stats: string[]) => [
    {
      team: { id: "1", abbreviation: "MIN" },
      statistics: [
        {
          name: "rushing",
          keys: ["rushingAttempts", "rushingYards", "rushingTouchdowns"],
          athletes: [{ ...athlete("5", "Javonte Williams"), stats }],
        },
      ],
    },
  ];
  const run = (text: string, endDown: number) => ({
    type: { text: "Rush" },
    start: { down: 2, distance: 6, team: { $ref: "teams/1" } },
    end: { down: endDown, team: { $ref: "teams/1" } },
    participants: [{ type: "rusher", athlete: { $ref: "athletes/5" } }],
    text,
  });

  it("gives no first down when offensive holding took it back", () => {
    const play = run(
      "J.Williams up the middle to ATL 20 for 7 yards (K.Winston).PENALTY on MIN-C.Beebe, Offensive Holding, 10 yards, enforced at ATL 25.",
      2,
    );
    expect(scoreGame(game(rusher(["1", "-3", "0"])), [play]).players[0].line).not.toContain("1st Down");
  });

  it("still gives the first down when the penalty is declined", () => {
    const play = run(
      "J.Williams up the middle to ATL 20 for 7 yards (K.Winston). Penalty on ATL-K.Winston, Defensive Holding, declined.",
      1,
    );
    expect(scoreGame(game(rusher(["1", "7", "0"])), [play]).players[0].line).toContain("1 Rush 1st Downs");
  });
});
