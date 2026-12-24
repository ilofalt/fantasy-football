import { breakdown } from "../breakdown";
import { scoreGame, type EspnSummary } from "../scoring";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { weeklyData } from "@/content/weekly";
import type { WeekMatchups } from "@/lib/matchups/types";

// The popup on a player's points lists his stat line with what each stat earned. Its numbers have to add
// up to the points next to it, so they're checked against the live scorer's own lines and against every
// line saved for a finished week.

const sum = (line: string, defense: boolean) =>
  Math.round(breakdown(line, defense).reduce((s, r) => s + (r.points ?? 0), 0) * 100) / 100;

describe("a stat line, stat by stat", () => {
  it("prices ESPN's line for a player with the league's rules", () => {
    const rows = breakdown("212 Pass Yds, 2 Pass TD, 1 Int, 3 Rush 1st Downs", false);
    expect(rows).toEqual([
      { label: "Passing yards", value: "212", points: 8.48 },
      { label: "Passing TDs", value: "2", points: 8 },
      { label: "Interceptions thrown", value: "1", points: -1 },
      { label: "Rushing first downs", value: "3", points: 1.5 },
    ]);
  });

  it("prices a defense, points and yards allowed included", () => {
    expect(breakdown("3 Sack, 1 Int, 17 Pts Allow, 310 Yds Allow", true)).toEqual([
      { label: "Sacks", value: "3", points: 3 },
      { label: "Interceptions", value: "1", points: 3 },
      { label: "Points allowed", value: "17", points: -2 },
      { label: "Yards allowed", value: "310", points: -2 },
    ]);
  });

  it("reads Yahoo's ranges and field goals made by distance", () => {
    expect(breakdown("Pts Allow 21-27, Yds Allow 500+", true).map((r) => r.points)).toEqual([-3, -5]);
    expect(breakdown("2 PAT Made, 1 FGM 50+, 87 FG Yds", false)).toEqual([
      { label: "Extra points made", value: "2", points: 2 },
      { label: "Field goals made, 50+ yds", value: "1", points: null },
      { label: "Field goal yards", value: "87", points: 8.7 },
    ]);
  });

  it("keeps a stat it doesn't know, without points, and has nothing for no line", () => {
    expect(breakdown("4 Mystery", false)).toEqual([{ label: "Mystery", value: "4", points: null }]);
    expect(breakdown("", false)).toEqual([]);
    expect(breakdown(undefined, true)).toEqual([]);
  });

  it("adds up to the points the live scorer gives each player, from the line it writes", () => {
    const athlete = (id: string, displayName: string) => ({ athlete: { id, displayName } });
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
                athletes: [{ ...athlete("1", "Bryce Young"), stats: ["18/27", "212", "2", "1"] }],
              },
              {
                name: "rushing",
                keys: ["rushingAttempts", "rushingYards", "rushingTouchdowns"],
                athletes: [
                  { ...athlete("1", "Bryce Young"), stats: ["3", "14", "0"] },
                  { ...athlete("4", "Chuba Hubbard"), stats: ["19", "87", "1"] },
                ],
              },
              {
                name: "receiving",
                keys: ["receptions", "receivingYards", "receivingTouchdowns", "receivingTargets"],
                athletes: [{ ...athlete("2", "Tetairoa McMillan"), stats: ["3", "56", "1", "4"] }],
              },
              {
                name: "fumbles",
                keys: ["fumbles", "fumblesLost"],
                athletes: [{ ...athlete("4", "Chuba Hubbard"), stats: ["1", "1"] }],
              },
              {
                name: "kicking",
                keys: ["fieldGoalsMade/fieldGoalAttempts", "extraPointsMade/extraPointAttempts"],
                athletes: [{ ...athlete("3", "Ryan Fitzgerald"), stats: ["2/2", "3/3"] }],
              },
            ],
          },
        ],
      },
    } as unknown as EspnSummary;
    const { players } = scoreGame(summary, []);
    expect(players.length).toBeGreaterThanOrEqual(4);
    for (const p of players) expect([p.name, sum(p.line, false)]).toEqual([p.name, p.points]);
  });

  it("adds up to Yahoo's points for every player in every finished week (src/content/weekly)", () => {
    // A week's "line" comes from `npm run weekly:lines -- N` (ESPN's box score, or Yahoo's own stats where
    // they differ). If this fails after a weekly update, the named player's line needs Yahoo's numbers.
    const wrong = weeklyData.flatMap((w) =>
      w.teams.flatMap((t) =>
        t.players
          .filter((p) => sum(p.line, p.position === "DEF") !== p.points)
          .map(
            (p) =>
              `Week ${w.week} ${t.manager} ${p.name}: "${p.line}" adds to ${sum(p.line, p.position === "DEF")}, not ${p.points}`,
          ),
      ),
    );
    expect(wrong).toEqual([]);
  });

  it("adds up in a final week's matchups file too, where the league site reads it", () => {
    const dir = join(__dirname, "../../../content/matchups");
    const wrong = readdirSync(dir)
      .filter((f) => /^week-\d+\.json$/.test(f))
      .flatMap((f) => {
        const w = JSON.parse(readFileSync(join(dir, f), "utf8")) as WeekMatchups;
        const teams = [...w.matchups.flatMap((m) => m.teams), ...(w.byes ?? []).map((b) => b.team)];
        return teams.flatMap((t) =>
          t.players
            .filter((p) => p.line !== undefined && sum(p.line, p.position === "DEF") !== p.points)
            .map(
              (p) =>
                `${f} ${t.manager} ${p.name}: "${p.line}" adds to ${sum(p.line!, p.position === "DEF")}, not ${p.points}`,
            ),
        );
      });
    expect(wrong).toEqual([]);
  });
});
