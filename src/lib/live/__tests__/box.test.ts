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
            { manager: "A", record: "", rank: 1, logoUrl: null, projected: 0, players: [{ slot: "WR", name: "Tetairoa McMillan", position: "WR", nflTeam: "CAR", projected: 12, game: "", imageUrl: null }] },
            { manager: "B", record: "", rank: 2, logoUrl: null, projected: 0, players: [] },
          ],
        },
      ],
    } as unknown as WeekMatchups;
    const live: LivePoints = {
      source: "ESPN", season: 2026, seasonType: 2, week: 15, updatedAt: "",
      games: { CAR: { state: "in", detail: "4:00 - 2nd" } },
      players: { "tetairoa mcmillan|CAR": { name: "Tetairoa McMillan", team: "CAR", points: 15.6, line: "", box: box("Tetairoa McMillan") } },
      defenses: {},
    };
    expect(applyLivePoints(week, live).matchups[0].teams[0].players[0].statLine).toBe("4 tgt, 3 rec, 56 yds, 1 TD");
  });
});
