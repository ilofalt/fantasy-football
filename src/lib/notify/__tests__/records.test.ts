import { pastRecords } from "@/content/pastRecords";
import type { LivePoints } from "@/lib/live/types";
import type { SeasonData } from "@/lib/seasons/types";
import { BODY_MAX, TITLE_MAX } from "../fit";
import { recordNews } from "../records";

const NOW = Date.parse("2027-01-03T20:00:00Z");
const live = (state: "in" | "post" = "in"): LivePoints => ({
  source: "ESPN",
  season: 2026,
  seasonType: 2,
  week: 17,
  updatedAt: "",
  games: {
    DET: { state, detail: "", start: "2027-01-03T18:00:00Z" },
    CHI: { state: "pre", detail: "", start: "2027-01-04T01:00:00Z" },
  },
  players: {},
  defenses: {},
});
const player = (name: string, position: string, points?: number, slot = position, nflTeam = "DET") => ({
  name,
  position,
  points,
  slot,
  nflTeam,
});
const team = (manager: string, points: number, ...players: ReturnType<typeof player>[]) => ({
  manager,
  points,
  players,
});
/** A season in which each of these had this much as a starter through Week 16. */
const season = (...rows: [manager: string, name: string, position: string, points: number][]): SeasonData => ({
  year: 2026,
  moves: {},
  log: [],
  draft: [],
  trades: [],
  players: Object.fromEntries(rows.map(([, name, position]) => [name, [name, position, ""]])),
  // In twenty equal weeks, so no single one is a record.
  weeks: Array.from({ length: 20 }, (_, i) => ({
    week: i + 1,
    teams: rows.map(([manager, name, position, points]) => ({
      manager,
      points: points / 20,
      players: [[name, position, points / 20, 0, "DET", ""]],
    })),
  })),
});
const keys = (...a: Parameters<typeof recordNews>) => recordNews(...a).map((n) => n.key);

it("says nothing on an ordinary day", () => {
  const teams = [team("Matthew", 90, player("Jahmyr Gibbs", "RB", 20)), team("Ethan", 80)];
  expect(recordNews(teams, live(), pastRecords, null, NOW)).toEqual([]);
});

it("tells his manager when a week is close, and everyone when it's the record", () => {
  const at = (points: number) =>
    recordNews(
      [team("Matthew", 90, player("Jahmyr Gibbs", "RB", points)), team("Ethan", 80)],
      live(),
      pastRecords,
      null,
      NOW,
    );
  expect(at(47)).toEqual([]);
  expect(at(50).map((n) => [n.key, n.alerts.map((a) => a.to)])).toEqual([
    ["close|week|Matthew|Jahmyr Gibbs|RB", ["Matthew"]],
  ]);
  const [broke] = at(53.2);
  expect(broke.key).toBe("broke|week|Matthew|Jahmyr Gibbs|RB");
  expect(broke.alerts.map((a) => a.to)).toEqual(["Matthew", "Ethan"]);
  expect(broke.alerts[0].body).toBe(
    "Matthew's Jahmyr Gibbs has 53.20, the best week by an RB in league history. It was 53.10, Joe Mixon (Raymond), 2022.",
  );
  // Tying it isn't breaking it.
  expect(at(53.1)[0].key).toMatch(/^close/);
});

it("stops saying close once his game is over", () => {
  const teams = [team("Matthew", 90, player("Jahmyr Gibbs", "RB", 50))];
  expect(recordNews(teams, live("post"), pastRecords, null, NOW)).toEqual([]);
});

it("waits for the end of a defense's game", () => {
  const teams = [team("Matthew", 90, player("Browns", "DEF", 40))];
  expect(keys(teams, live(), pastRecords, null, NOW)).toEqual([]);
  expect(keys(teams, live("post"), pastRecords, null, NOW)).toEqual(["broke|week|Matthew|Browns|DEF"]);
});

it("adds this week to his season, as a starter only", () => {
  const so = season(["Matthew", "Jahmyr Gibbs", "RB", 403]);
  const at = (points: number, slot = "RB") =>
    keys([team("Matthew", 90, player("Jahmyr Gibbs", "RB", points, slot))], live(), pastRecords, so, NOW);
  expect(at(5)).toEqual([]);
  expect(at(12)).toEqual(["close|season|Matthew|Jahmyr Gibbs|RB"]);
  expect(at(19.4)).toEqual(["close|season|Matthew|Jahmyr Gibbs|RB"]);
  expect(at(19.41)).toEqual(["broke|season|Matthew|Jahmyr Gibbs|RB"]);
  expect(at(19.41, "BN")).toEqual([]);
});

it("doesn't announce a record he already had before this week", () => {
  const so = season(["Ethan", "Jaxon Smith-Njigba", "WR", 314.96]);
  expect(keys([team("Ethan", 90, player("Jaxon Smith-Njigba", "WR", 20))], live(), pastRecords, so, NOW)).toEqual([]);
});

it("knows a team's week and season", () => {
  const so = season(["Ethan", "Somebody", "WR", 1982.6]);
  const waiting = player("Christian Watson", "WR", undefined, "WR", "CHI");
  const at = (points: number) =>
    keys([team("Ethan", points, player("Cam Ward", "QB", 10), waiting)], live(), pastRecords, so, NOW);
  // 1,982.60 through Week 16 and the record is 2,094.91.
  expect(at(80)).toEqual([]);
  expect(at(100)).toEqual(["close|team-season|Ethan"]);
  expect(at(112.31)).toEqual(["close|team-season|Ethan"]);
  expect(at(112.32)).toEqual(["broke|team-season|Ethan"]);
  expect(at(179)).toEqual(["broke|team-week|Ethan", "broke|team-season|Ethan"]);
});

it("gives a shared week's record to the better one only", () => {
  const teams = [
    team("Matthew", 90, player("Jahmyr Gibbs", "RB", 60)),
    team("Ethan", 80, player("Chuba Hubbard", "RB", 55)),
  ];
  expect(keys(teams, live("post"), pastRecords, null, NOW)).toEqual(["broke|week|Matthew|Jahmyr Gibbs|RB"]);
});

it("fits on a phone, whoever it is", () => {
  const long = "Jacory Croskey-Merritt";
  for (const position of ["QB", "RB", "WR", "TE", "K", "DEF"])
    for (const more of [-1, 1]) {
      const record = pastRecords.week[position].points;
      const total = pastRecords.season[position].points;
      const teams = [
        team(
          "Jonathan",
          178 + more,
          player(long, position, record + more),
          player("Late", "WR", undefined, "WR", "CHI"),
        ),
      ];
      const so = season(["Jonathan", long, position, Math.round((total - record) * 10) / 10]);
      const news = recordNews(teams, live(position === "DEF" ? "post" : "in"), pastRecords, so, NOW);
      expect(news.length).toBeGreaterThan(0);
      for (const a of news.flatMap((n) => n.alerts)) {
        expect(a.title.length).toBeLessThanOrEqual(TITLE_MAX);
        expect(a.body.length).toBeLessThanOrEqual(BODY_MAX);
        expect(a.body).toMatch(/\.$/);
      }
    }
});
