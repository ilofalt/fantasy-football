import { scoreGame, type CorePlay, type EspnSummary } from "../scoring";

// The long ones the notifications call out (LiveEntry.long): touchdown plays of 50+ yards (the passer's and
// the scorer's), made field goals of 50+, and a defense's pick-sixes. Shorter ones, and misses, aren't.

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
          { homeAway: "home", score: "17", team: { id: DEN, abbreviation: "DEN" } },
          { homeAway: "away", score: "23", team: { id: BUF, abbreviation: "BUF" } },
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
            name: "passing",
            keys: ["completions/passingAttempts", "passingYards", "passingTouchdowns", "interceptions"],
            athletes: [{ athlete: { id: "3", displayName: "Josh Allen" }, stats: ["2/2", "76", "2", "1"] }],
          },
          {
            name: "rushing",
            keys: ["rushingAttempts", "rushingYards", "rushingTouchdowns"],
            athletes: [{ athlete: { id: "2", displayName: "James Cook III" }, stats: ["1", "55", "1"] }],
          },
          {
            name: "receiving",
            keys: ["receptions", "receivingYards", "receivingTouchdowns", "receivingTargets"],
            athletes: [{ athlete: { id: "1", displayName: "DJ Moore" }, stats: ["2", "76", "2", "2"] }],
          },
          {
            name: "kicking",
            keys: ["fieldGoalsMade/fieldGoalAttempts", "extraPointsMade/extraPointAttempts"],
            athletes: [{ athlete: { id: "4", displayName: "Tyler Bass" }, stats: ["1/3", "2/2"] }],
          },
        ],
      },
    ],
  },
} as unknown as EspnSummary;

const play = (
  type: string,
  text: string,
  yards: number,
  roles: [string, string][],
  offense = BUF,
  scoringPlay = true,
): CorePlay => ({
  type: { text: type },
  text,
  statYardage: yards,
  scoringPlay,
  start: { down: 1, distance: 10, team: team(offense) },
  participants: roles.map(([type, id]) => ({ type, athlete: person(id) })),
});

const plays: CorePlay[] = [
  play("Passing Touchdown", "J.Allen pass deep middle to D.Moore for 64 yards, TOUCHDOWN.", 64, [
    ["passer", "3"],
    ["receiver", "1"],
  ]),
  // 12 yards: a touchdown, but not a long one.
  play("Passing Touchdown", "J.Allen pass short right to D.Moore for 12 yards, TOUCHDOWN.", 12, [
    ["passer", "3"],
    ["receiver", "1"],
  ]),
  play("Rushing Touchdown", "J.Cook up the middle for 55 yards, TOUCHDOWN.", 55, [["rusher", "2"]]),
  play("Field Goal Good", "T.Bass 57 yard field goal is GOOD.", 0, [["kicker", "4"]]),
  play("Field Goal Missed", "T.Bass 58 yard field goal is No Good, Wide Right.", 0, [["kicker", "4"]], BUF, false),
  play("Field Goal Missed", "T.Bass 52 yard field goal is No Good.", 0, [["kicker", "4"]], BUF, false),
  // Denver threw it and Buffalo ran it back: Buffalo's pick-six.
  play(
    "Interception Return Touchdown",
    "B.Nix pass short left intended for C.Sutton INTERCEPTED by T.Bernard at DEN 30. T.Bernard for 30 yards, TOUCHDOWN.",
    30,
    [],
    DEN,
  ),
];

it("marks 50+ yard touchdowns and field goals, and pick-sixes", () => {
  const { players, defenses } = scoreGame(summary, plays);
  const long = (name: string) => players.find((p) => p.name === name)?.long;
  expect(long("DJ Moore")).toEqual({ td: [64] });
  expect(long("Josh Allen")).toEqual({ td: [64] });
  expect(long("James Cook III")).toEqual({ td: [55] });
  expect(long("Tyler Bass")).toEqual({ fg: [57] });
  expect(defenses.find((d) => d.team === "BUF")?.long).toEqual({ pick6: 1 });
  expect(defenses.find((d) => d.team === "DEN")?.long).toBeUndefined();
});
