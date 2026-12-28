import { scoreGame, type CorePlay, type EspnSummary } from "../scoring";

// A run or catch that reaches the line to gain and is then fumbled away isn't a first down, as on Yahoo.
// Week 16, Bills at Broncos: DJ Moore's three catches reached the sticks, Yahoo counted 2.

const BUF = "2";
const DEN = "7";
const team = (id: string) => ({ $ref: `http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/teams/${id}` });
const person = (id: string) => ({
  $ref: `http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/athletes/${id}`,
});

const summary = {
  header: {
    competitions: [
      {
        competitors: [
          { homeAway: "home", score: "20", team: { id: DEN, abbreviation: "DEN" } },
          { homeAway: "away", score: "24", team: { id: BUF, abbreviation: "BUF" } },
        ],
      },
    ],
  },
  boxscore: {
    teams: [],
    players: [
      {
        team: { id: BUF, abbreviation: "BUF" },
        statistics: [
          {
            name: "rushing",
            keys: ["rushingAttempts", "rushingYards", "rushingTouchdowns"],
            athletes: [{ athlete: { id: "2", displayName: "James Cook III" }, stats: ["3", "24", "1"] }],
          },
          {
            name: "receiving",
            keys: ["receptions", "receivingYards", "receivingTouchdowns", "receivingTargets"],
            athletes: [{ athlete: { id: "1", displayName: "DJ Moore" }, stats: ["3", "70", "1", "4"] }],
          },
          {
            name: "fumbles",
            keys: ["fumbles", "fumblesLost"],
            athletes: [
              { athlete: { id: "1", displayName: "DJ Moore" }, stats: ["1", "1"] },
              { athlete: { id: "2", displayName: "James Cook III" }, stats: ["2", "0"] },
            ],
          },
        ],
      },
    ],
  },
} as unknown as EspnSummary;

const play = (
  type: string,
  text: string,
  down: number,
  distance: number,
  role: "receiver" | "rusher",
  id: string,
): CorePlay => ({
  type: { text: type },
  text,
  start: { down, distance, team: team(BUF) },
  participants: [{ type: role, athlete: person(id) }],
});

const plays: CorePlay[] = [
  play(
    "Fumble Recovery (Opponent)",
    "J.Allen pass short left to D.Moore to DEN 17 for 12 yards (J.Strnad). FUMBLES (J.Strnad), RECOVERED by DEN-P.Surtain at DEN 14. P.Surtain to DEN 26 for 12 yards (D.Dawkins).",
    2,
    1,
    "receiver",
    "1",
  ),
  play(
    "Pass Reception",
    "(Shotgun) J.Allen pass short left to D.Moore ran ob at BUF 49 for 12 yards (T.Hufanga).",
    2,
    10,
    "receiver",
    "1",
  ),
  play(
    "Passing Touchdown",
    "(Shotgun) J.Allen pass deep middle to D.Moore for 46 yards, TOUCHDOWN [M.Roach].",
    1,
    5,
    "receiver",
    "1",
  ),
  // His own team recovers: still a first down.
  play(
    "Fumble Recovery (Own)",
    "J.Cook right tackle to DEN 30 for 11 yards (Z.Allen). FUMBLES (Z.Allen), and recovers at DEN 30.",
    1,
    10,
    "rusher",
    "2",
  ),
  // Fumbled into the end zone and recovered by himself for the touchdown: ESPN files it as a fumble
  // recovery, but it's a score, so a first down (Jonathan Taylor's 8-yard run on 1st-and-goal, Week 16).
  {
    ...play(
      "Fumble Recovery (Own)",
      "J.Cook left guard to DEN 1 for 7 yards (B.Cook). FUMBLES (B.Cook), and recovers at DEN 0. TOUCHDOWN.",
      1,
      8,
      "rusher",
      "2",
    ),
    scoringPlay: true,
  },
  // A lost fumble ESPN still files as a run.
  play(
    "Rush",
    "J.Cook left end to DEN 40 for 5 yards (P.Surtain). FUMBLES (P.Surtain), RECOVERED by DEN-N.Bonitto at DEN 41.",
    3,
    2,
    "rusher",
    "2",
  ),
];

describe("a first down that's fumbled away", () => {
  const { players } = scoreGame(summary, plays);
  const of = (name: string) => players.find((p) => p.name === name)!;

  it("doesn't count when the defense recovers, as on Yahoo", () => {
    expect(of("DJ Moore").line).toContain("2 Rec 1st Downs");
    expect(of("DJ Moore").points).toBe(12);
  });

  it("counts when his own team gets it back, a touchdown he recovered himself included", () => {
    expect(of("James Cook III").line).toContain("2 Rush 1st Downs");
  });
});
