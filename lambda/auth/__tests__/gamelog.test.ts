/**
 * @jest-environment node
 *
 * The player card's game log: every week so far, Week 1 first.
 */
import type { LivePoints } from "../../../src/lib/live/types";
import type { SeasonLines, SeasonPoints } from "../../../src/lib/live/season";
import { gameLog, type PlayedGame, type RawLog } from "../gamelog";

const NOW = Date.parse("2026-12-22T06:00:00Z"); // Week 15 is over, Week 16 hasn't started
const game = (week: number, date: string, opp: string, result: string, team = "DEN"): PlayedGame => ({
  eventId: `e${week}`,
  week,
  date,
  team,
  opp,
  result,
  stats: ["10", "48"],
});
const raw: RawLog = {
  title: "2026 Regular Season",
  labels: ["CAR", "YDS"],
  games: [
    game(15, "2026-12-20T21:25Z", "@ LV", "W 31-30"),
    game(7, "2026-10-25T20:00Z", "@ ARI", "W 30-16"),
    game(2, "2026-09-20T17:00Z", "vs JAX", "W 20-13"),
  ],
};
const season = {
  season: 2026,
  weeksDone: [],
  updatedAt: "",
  games: {
    e2: { week: 2, players: { jonahcoleman: 13.3 }, defenses: { DEN: 9, JAX: 4 } },
    e7: { week: 7, players: { jonahcoleman: 9.9 }, defenses: { DEN: 12, ARI: 1 } },
  },
} as unknown as SeasonPoints;
const key = Object.keys(season.games.e2.players)[0];
const none = () => undefined;
const coleman = { name: "Jonah Coleman", team: "DEN" };

describe("game log", () => {
  it("has a row for every week so far, first week first, with byes and missed games", () => {
    // Whatever nameKey makes of his name, the season file uses the same.
    const { nameKey } = jest.requireActual("../../../src/lib/live/types");
    for (const g of Object.values(season.games))
      if (key !== nameKey("Jonah Coleman")) g.players = { [nameKey("Jonah Coleman")]: g.players[key] };
    const log = gameLog(
      coleman,
      raw,
      { live: null, season, official: (w) => (w === 15 ? 16.7 : w === 9 ? 0 : undefined) },
      NOW,
    )!;
    expect(log.labels).toEqual(["Week", "Opp", "FPTS", "Result", "CAR", "YDS"]);
    expect(log.rows.map((r) => r.cells[0])).toEqual(Array.from({ length: 15 }, (_, i) => `Week ${i + 1}`));
    expect(log.rows[0].cells).toEqual(["Week 1", "@ KC", "–", "Did not play", "", ""]);
    expect(log.rows[1].cells).toEqual(["Week 2", "vs JAX", "13.30", "W 20-13", "10", "48"]);
    expect(log.rows[8].cells[3]).toBe("Did not play"); // on a roster, but Yahoo's 0 isn't a game
    expect(log.rows[9].cells).toEqual(["Week 10", "Bye", "–", "", "", ""]);
    expect(log.rows[14].cells).toEqual(["Week 15", "@ LV", "16.70", "W 31-30", "10", "48"]);
  });

  it("works from the site's own scoring when ESPN is down, and for team defenses", () => {
    expect(gameLog(coleman, null, { live: null, season, official: none }, NOW)!.rows[6].cells).toEqual([
      "Week 7",
      "@ ARI",
      "9.90",
      "",
    ]);
    const def = gameLog(
      { name: "Broncos", team: "DEN", defense: true },
      null,
      { live: null, season, official: none },
      NOW,
    )!;
    expect(def.rows[6].cells.slice(0, 3)).toEqual(["Week 7", "@ ARI", "12.00"]);
    expect(def.rows).toHaveLength(15);
    // No word on Week 1 from anywhere, so it doesn't claim he sat out.
    expect(gameLog(coleman, null, { live: null, season, official: none }, NOW)!.rows[0].cells).toEqual([
      "Week 1",
      "@ KC",
      "–",
      "",
    ]);
    expect(def.rows[0].cells[3]).toBe("");
  });

  it("ignores last season's games, and says nothing for someone who hasn't played", () => {
    const old: RawLog = { ...raw, games: [game(1, "2025-09-07T17:00Z", "vs KC", "W 1-0")] };
    expect(
      gameLog({ name: "Nobody Special", team: "DEN" }, old, { live: null, season, official: none }, NOW),
    ).toBeNull();
  });

  it("shows a game in progress as live, and leaves out one that hasn't kicked off", () => {
    const live = {
      season: 2026,
      seasonType: 2,
      week: 15,
      games: { DEN: { state: "in", detail: "Q2" } },
      players: {},
      defenses: {},
    } as unknown as LivePoints;
    const during = Date.parse("2026-12-20T22:00:00Z");
    const early = { ...raw, games: raw.games.slice(1) };
    expect(gameLog(coleman, early, { live, season, official: none }, during)!.rows.at(-1)!.cells.slice(0, 4)).toEqual([
      "Week 15",
      "@ LV",
      "–",
      "Live",
    ]);
    expect(
      gameLog(coleman, early, { live: null, season, official: none }, Date.parse("2026-12-20T18:30:00Z"))!.rows.at(-1)!
        .cells[0],
    ).toBe("Week 14");
  });

  it("gives each week's points the stat line that adds up to them, for the popup", () => {
    const { nameKey } = jest.requireActual("../../../src/lib/live/types");
    const k = nameKey("Jonah Coleman");
    const lines: SeasonLines = {
      season: 2026,
      games: {
        e2: {
          week: 2,
          players: { [k]: { line: "48 Rush Yds, 1 Rush TD", box: "10 car, 48 yds, 1 TD" } },
          defenses: {},
        },
        e7: { week: 7, players: { [k]: { line: "39 Rush Yds" } }, defenses: { DEN: "3 Sack, 1 Int", ARI: "" } },
        e15: { week: 15, players: { [k]: { line: "espn line", box: "15 car, 80 yds" } }, defenses: {} },
      },
    };
    const official = (w: number) => (w === 15 ? 16.7 : undefined);
    const officialLine = (w: number) => (w === 15 ? "80 Rush Yds, 1 Rec TD" : undefined);
    const log = gameLog(coleman, raw, { live: null, season, official, officialLine, lines }, NOW)!;
    expect(log.rows[1].stats).toEqual({
      line: "48 Rush Yds, 1 Rush TD",
      box: "10 car, 48 yds, 1 TD",
      team: "DEN",
      game: "Week 2 · W 20-13 vs JAX",
    });
    // Yahoo's points go with Yahoo's line; ESPN's box score still shows.
    expect(log.rows[14].stats).toMatchObject({ line: "80 Rush Yds, 1 Rec TD", box: "15 car, 80 yds" });
    expect(log.rows[0].stats).toBeUndefined(); // didn't play
    expect(log.rows[9].stats).toBeUndefined(); // bye
    const def = gameLog(
      { name: "Broncos", team: "DEN", defense: true },
      null,
      { live: null, season, official: none, lines },
      NOW,
    )!;
    expect(def.rows[6].stats).toMatchObject({ line: "3 Sack, 1 Int", team: "DEN" });
  });
});
