import { buildLivePoints, type EspnScoreboard } from "../../../../lambda/scoreboard/espn";
import { applyLivePoints } from "../apply";
import { finalLine, liveLine, type LivePoints } from "../types";
import { briefLabel, gameLabel, gameStatus, teamLabel } from "@/components/beta/Matchups";
import type { WeekMatchups } from "@/lib/matchups/types";
import { rosterNumbers } from "@/lib/league/state";

// Once a game is over, every place that shows a player's game reads like Yahoo: "Final W 28-7 vs MIA".

describe("a finished game's line", () => {
  it("gives the result, score and opponent", () => {
    expect(finalLine({ state: "post", detail: "Final", opp: "MIA", home: true, score: 28, oppScore: 7 })).toBe(
      "Final W 28-7 vs MIA",
    );
    expect(finalLine({ state: "post", detail: "Final", opp: "LAC", home: false, score: 21, oppScore: 31 })).toBe(
      "Final L 21-31 @ LAC",
    );
    expect(finalLine({ state: "post", detail: "Final/OT", opp: "BAL", home: false, score: 20, oppScore: 20 })).toBe(
      "Final/OT T 20-20 @ BAL",
    );
  });

  it("is nothing until the game is over and the score is known", () => {
    expect(finalLine({ state: "in", detail: "Q3", opp: "MIA", home: true, score: 14, oppScore: 7 })).toBeNull();
    expect(finalLine({ state: "post", detail: "Final" })).toBeNull();
    expect(finalLine(null)).toBeNull();
  });

  it("comes from ESPN's scoreboard in the live file", async () => {
    const board = {
      season: { year: 2026, type: 2 },
      week: { number: 15 },
      events: [
        {
          id: "1",
          date: "2026-12-20T18:00Z",
          status: { type: { state: "post", shortDetail: "Final" } },
          competitions: [
            {
              competitors: [
                { team: { abbreviation: "GB" }, homeAway: "home", score: "28" },
                { team: { abbreviation: "MIA" }, homeAway: "away", score: "7" },
              ],
            },
          ],
        },
      ],
    } as EspnScoreboard;
    const live = await buildLivePoints(board, new Date(), null, async () => ({ players: [], defenses: [] }) as never);
    expect(finalLine(live.games.GB)).toBe("Final W 28-7 vs MIA");
    expect(finalLine(live.games.MIA)).toBe("Final L 7-28 @ GB");
  });

  it("replaces the kickoff time on the league site's lineups", () => {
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
                  name: "Matthew Golden",
                  position: "WR",
                  nflTeam: "GB",
                  projected: 12,
                  game: "Sun 11:00 am vs Mia",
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
      games: { GB: { state: "post", detail: "Final", opp: "MIA", home: true, score: 28, oppScore: 7 } },
      players: {},
      defenses: {},
    };
    expect(applyLivePoints(week, live).matchups[0].teams[0].players[0].game).toBe("Final W 28-7 vs MIA");
  });

  it("shows the score, opponent and clock while the game is on", () => {
    const g = { state: "in" as const, detail: "Q3 4:12", opp: "MIA", home: false, score: 14, oppScore: 7 };
    expect(liveLine(g)).toBe("14-7 @ MIA · Q3 4:12");
    expect(liveLine({ ...g, state: "pre" })).toBeNull();
    expect(liveLine({ state: "in", detail: "Q1 15:00" })).toBeNull();
    expect(gameLabel(g)).toBe("14-7 @ MIA · Q3 4:12");
    expect(gameLabel(g, true)).toBe("14-7 @ MIA · Q3 4:12");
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
                  slot: "K",
                  name: "Jake Bates",
                  position: "K",
                  nflTeam: "DET",
                  projected: 9,
                  game: "Sun 11:00 am @ Mia",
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
      games: { DET: g },
      players: {},
      defenses: {},
    };
    expect(applyLivePoints(week, live).matchups[0].teams[0].players[0].game).toBe("14-7 @ MIA · Q3 4:12");
  });

  it("shows on the beta's lineups and team page", () => {
    const g = { opp: "MIA", home: true, state: "post" as const, detail: "Final", score: 28, oppScore: 7 };
    expect(gameStatus(g)).toBe("Final W 28-7 vs MIA");
    expect(gameLabel(g)).toBe("Final W 28-7 vs MIA");
    expect(gameLabel(g, true)).toBe("Final W 28-7 vs MIA");
  });

  it("fits a phone's line with his team in front, on My Team and in a matchup", () => {
    const g = { opp: "MIA", home: true, state: "post" as const, detail: "Final/OT", score: 28, oppScore: 7 };
    expect(teamLabel("KC", g)).toBe("KC W 28-7 vs MIA");
    expect(briefLabel("KC", g)).toEqual(["KC W 28-7"]);
  });
});

describe("a finished game already entered from Yahoo", () => {
  // Week 16: ESPN gave Jonathan Taylor 2 rushing first downs (13.50), Yahoo 3 (14.00).
  const taylor = {
    slot: "RB",
    name: "Jonathan Taylor",
    position: "RB",
    nflTeam: "IND",
    projected: 15.12,
    game: "Final L 23-41 vs Cin",
    points: 14,
    line: "62 Rush Yds, 1 Rush TD, 3 Rush 1st Downs, 3 Rec Yds",
    imageUrl: null,
  };
  const ravens = {
    slot: "DEF",
    name: "Ravens",
    position: "DEF",
    nflTeam: "BAL",
    projected: 8.51,
    game: "Final W 23-20 vs Cle",
    points: 13,
    line: "7 Sack, 9 TFL, 7 3 and Outs, 20 Pts Allow, 256 Yds Allow",
    imageUrl: null,
  };
  const kittle = {
    slot: "TE",
    name: "George Kittle",
    position: "TE",
    nflTeam: "SF",
    projected: 10.85,
    game: "Sun 2:25 pm @ KC",
    imageUrl: null,
  };
  const week = {
    week: 16,
    updated: "",
    status: "live",
    matchups: [
      {
        id: "a-b",
        bracket: "toiletbowl",
        teams: [
          { manager: "A", record: "", rank: 1, logoUrl: null, projected: 0, players: [taylor, ravens, kittle] },
          { manager: "B", record: "", rank: 2, logoUrl: null, projected: 0, players: [] },
        ],
      },
    ],
  } as unknown as WeekMatchups;
  const live: LivePoints = {
    source: "ESPN",
    season: 2026,
    seasonType: 2,
    week: 16,
    updatedAt: "",
    games: {
      IND: { state: "post", detail: "Final", opp: "CIN", home: true, score: 23, oppScore: 41 },
      BAL: { state: "post", detail: "Final", opp: "CLE", home: true, score: 23, oppScore: 20 },
      SF: { state: "in", detail: "Q2 3:44", opp: "KC", home: false, score: 6, oppScore: 6 },
    },
    players: {
      "jonathan taylor|IND": {
        name: "Jonathan Taylor",
        team: "IND",
        points: 13.5,
        line: "62 Rush Yds, 1 Rush TD, 2 Rush 1st Downs, 3 Rec Yds",
        box: "13 car, 62 yds, 1 TD · 2 tgt, 1 rec, 3 yds",
      },
      "george kittle|SF": { name: "George Kittle", team: "SF", points: 1.2, line: "12 Rec Yds", box: "1 rec, 12 yds" },
    },
    defenses: {
      BAL: { name: "BAL", team: "BAL", points: 14, line: "7 Sack, 9 TFL, 7 3 and Outs, 13 Pts Allow, 256 Yds Allow" },
    },
  } as unknown as LivePoints;
  const [mine] = applyLivePoints(week, live).matchups[0].teams;

  it("keeps Yahoo's points, not ESPN's", () => {
    expect(mine.players[0].points).toBe(14);
    expect(mine.players[1].points).toBe(13);
    expect(mine.points).toBe(28.2);
  });

  it("still shows ESPN's box at a glance, and a defense's line from the file", () => {
    expect(mine.players[0].statLine).toBe("13 car, 62 yds, 1 TD · 2 tgt, 1 rec, 3 yds");
    expect(mine.players[1].statLine).toBe(ravens.line);
  });

  it("gives the popup the line that adds up to Yahoo's points", () => {
    const { lines } = rosterNumbers(applyLivePoints(week, live));
    expect([...lines.values()]).toEqual([taylor.line, ravens.line]);
  });

  it("goes on taking ESPN's points for a game still on", () => {
    expect(mine.players[2].points).toBe(1.2);
  });
});

describe("a phone's line for a game that isn't over", () => {
  const live = { opp: "MIA", home: false, state: "in" as const, detail: "Q3 4:12", score: 14, oppScore: 7 };
  // 1:20 PM where the test runs, whatever its time zone.
  const pre = { opp: "DAL", home: false, state: "pre" as const, start: new Date(2026, 11, 27, 13, 20).toISOString() };

  it("reads like a scoreboard while it's on, with the whole clock", () => {
    expect(teamLabel("KC", live)).toBe("KC 14-7 MIA · Q3 4:12");
    expect(briefLabel("KC", live)).toEqual(["Q3 4:12"]);
  });

  it("gives the opponent and the kickoff before it", () => {
    expect(teamLabel("JAX", pre)).toBe("JAX @ DAL Sun 1:20p");
    expect(briefLabel("JAX", pre)).toEqual(["JAX @ DAL", "Sun 1:20p"]);
  });

  it("says why there's no game", () => {
    expect(teamLabel("KC", "bye")).toBe("KC · Bye");
    expect(teamLabel("KC", null)).toBe("KC");
    expect(briefLabel("KC", "bye")).toEqual(["KC", "Bye"]);
    expect(briefLabel("KC", "out")).toEqual(["KC", "Eliminated"]);
    expect(briefLabel("KC", null)).toEqual(["KC"]);
  });
});
