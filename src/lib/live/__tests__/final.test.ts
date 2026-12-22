import { buildLivePoints, type EspnScoreboard } from "../../../../lambda/scoreboard/espn";
import { applyLivePoints } from "../apply";
import { finalLine, liveLine, type LivePoints } from "../types";
import { gameLabel, gameStatus } from "@/components/beta/Matchups";
import type { WeekMatchups } from "@/lib/matchups/types";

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
});
