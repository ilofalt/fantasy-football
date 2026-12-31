import { readFileSync } from "node:fs";
import path from "node:path";
import { history } from "../history";
import { seasonRecaps } from "../previousSeasons";
import { bigWeeks, finalStandings, isStarter, rosteredPoints, topStarters, weekGames } from "@/lib/seasons/seasons";
import { managerStats, playerLogs, recordLists } from "@/lib/seasons/stats";
import { SEASON } from "@/lib/season/config";
import { allManagers } from "@/lib/history/stats";
import { currentSeason } from "@/lib/seasons/current";
import { allTimeAwards, managerInsights, rivalryInsights } from "@/lib/seasons/insights";
import { pastBreakdown } from "@/lib/seasons/scoring";
import type { SeasonData } from "@/lib/seasons/types";
import { trades } from "../trades";
import { weeklyData } from "../weekly";

const read = (year: number) =>
  JSON.parse(readFileSync(path.join(process.cwd(), "public/seasons", `${year}.json`), "utf8")) as SeasonData;

it("lists the seasons newest first, each once", () => {
  const years = seasonRecaps.map((s) => s.year);
  expect(years).toEqual([...new Set(years)].sort((a, b) => b - a));
});

describe.each(seasonRecaps.map((s) => s.year))("the %i season", (year) => {
  const data = read(year);
  const finish = history.seasons.find((s) => s.year === year)!.finish!;

  it("has every week, with everyone's lineup adding up to his score", () => {
    expect(data.weeks.map((w) => w.week)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
    for (const w of data.weeks) {
      expect(w.teams.map((t) => t.manager).sort()).toEqual([...finish].sort());
      for (const t of w.teams)
        expect(t.players.filter(isStarter).reduce((s, p) => s + p[2], 0)).toBeCloseTo(t.points, 1);
    }
  });

  it("matches every score in the league's history", () => {
    const off = history.games
      .filter((g) => g.year === year)
      .flatMap((g) => {
        const points = (m: string) => data.weeks[g.week - 1].teams.find((t) => t.manager === m)!.points;
        return Math.abs(points(g.a) - g.aScore) > 0.011 || Math.abs(points(g.b) - g.bScore) > 0.011
          ? [`Week ${g.week}: ${g.a} ${points(g.a)} vs ${g.aScore}, ${g.b} ${points(g.b)} vs ${g.bScore}`]
          : [];
      });
    expect(off).toEqual([]);
  });

  it("puts every team in a game or with none, every week", () => {
    for (const w of data.weeks) {
      const { games, idle } = weekGames(history, data, w.week);
      expect(games.length * 2 + idle.length).toBe(finish.length);
    }
  });

  it("knows every player it names, and who drafted and traded them", () => {
    for (const w of data.weeks)
      for (const t of w.teams) for (const p of t.players) expect(data.players[p[0]]).toBeDefined();
    for (const d of data.draft) expect(finish).toContain(d[3]);
    for (const t of data.trades) {
      expect(t.sides.length).toBeGreaterThan(1);
      for (const s of t.sides) expect(finish).toContain(s.manager);
    }
    expect(rosteredPoints(data).size).toBeGreaterThan(200);
  });

  it("has every pickup its managers made", () => {
    // Yahoo's own count leaves out one the commissioner made (Jonathan, 2022) and one undone the same day (Daniel, 2024).
    const uncounted = { 2022: "Jonathan", 2024: "Daniel" }[year as number];
    for (const manager of finish)
      expect([manager, data.log.filter((m) => m[1] === manager && m[2]).length]).toEqual([
        manager,
        data.moves[manager] + (manager === uncounted ? 1 : 0),
      ]);
    for (const m of data.log) expect(m[2] || m[4]).toBeTruthy();
  });

  it("has every player on the NFL team he played for that week", () => {
    for (const w of data.weeks) {
      expect(w.nfl!.length).toBeGreaterThan(12);
      const played = new Set(w.nfl!.flatMap((g) => [g[0], g[2]]));
      // Nobody scored for a team that had the week off.
      const off = w.teams.flatMap((t) => t.players.filter((p) => p[2] !== 0 && !played.has(p[4])));
      expect(off).toEqual([]);
    }
  });

  it("prices every stat line at that year's scoring", () => {
    const off = data.weeks.flatMap((w) =>
      w.teams.flatMap((t) =>
        t.players.filter((p) => {
          const rows = pastBreakdown(p[5], data.players[p[0]][1] === "DEF", year);
          return Math.abs(rows.reduce((n, r) => n + (r.points ?? 0), 0) - p[2]) > 0.02;
        }),
      ),
    );
    expect(off).toEqual([]);
  });

  it("opens with the champion and the best players", () => {
    expect(finalStandings(history, data)[0].manager).toBe(finish[0]);
    const best = topStarters(data);
    expect(best[0].points).toBeGreaterThan(best[9].points);
    expect(bigWeeks(data)[0].player[2]).toBeGreaterThan(40);
  });
});

it("has players on their old teams, not this year's", () => {
  const teams = (year: number, name: string) => {
    const data = read(year);
    return [
      ...new Set(
        data.weeks.flatMap((w) =>
          w.teams.flatMap((t) => t.players.filter((p) => data.players[p[0]][0] === name).map((p) => p[4])),
        ),
      ),
    ];
  };
  expect(teams(2023, "Kenneth Walker III")).toEqual(["SEA"]);
  expect(teams(2023, "Saquon Barkley")).toEqual(["NYG"]);
  expect(teams(2022, "Christian McCaffrey")).toEqual(["CAR", "SF"]);
  expect(teams(2024, "Davante Adams")).toEqual(["LV", "NYJ"]);
  expect(teams(2022, "Lamar Jackson")).toEqual(["BAL"]);
});

describe("every season with this one", () => {
  const moves = JSON.parse(readFileSync(path.join(process.cwd(), "public/seasons", `${SEASON}-moves.json`), "utf8"));
  const seasons = [currentSeason(weeklyData, trades, moves), ...seasonRecaps.map((s) => read(s.year))];
  const { current, former } = allManagers(history);

  it("has something to say about every manager", () => {
    for (const m of [...current, ...former]) {
      const i = managerInsights(history, seasons, m);
      expect(i.stats).toHaveLength(6);
      expect([i.bestWeek, i.bestSeason, i.bestPickup, i.benched].every(Boolean)).toBe(true);
    }
  });

  it("only counts a rivalry's own games", () => {
    const r = rivalryInsights(history, seasons, "Matthew", "Ethan");
    expect(r.performances).toHaveLength(5);
    const met = history.games.filter((g) => [g.a, g.b].sort().join() === "Ethan,Matthew");
    for (const f of [...r.performances, ...r.benched])
      expect(met.some((g) => g.year === f.year && g.week === f.week)).toBe(true);
  });

  it("gives every all-time award to somebody", () => {
    const awards = allTimeAwards(history, seasons);
    expect(awards.length).toBeGreaterThan(7);
    for (const a of awards) for (const m of a.winner.split(" and ")) expect([...current, ...former]).toContain(m);
  });
});

describe("the stats", () => {
  const stat = (seasons: SeasonData[], id: string, manager: string) =>
    managerStats(history, seasons)
      .find((s) => s.id === id)!
      .rows.find((r) => r.manager === manager)!.text;

  it("agrees with the recaps", () => {
    const y2025 = [read(2025)];
    expect(stat(y2025, "wins", "Jonathan")).toBe("9-5");
    expect(stat(y2025, "all-play", "Ethan")).toBe("106-48 (68.8%)");
    expect(stat(y2025, "efficiency", "lanny")).toBe("94.9%");
    expect(stat(y2025, "efficiency", "Raymond")).toBe("86.2%");
    expect(stat(y2025, "points", "Chris")).toBe("1,640.93");
    expect(stat(y2025, "top-scores", "Chris")).toBe("5");
    expect(stat([read(2024)], "all-play", "Abiy")).toBe("29-125 (18.8%)");
    expect(stat([read(2024)], "left-on-bench", "Jonathan")).toBe("256.29");
    expect(stat([read(2023)], "efficiency", "Abiy")).toBe("80.9%");
    const top = (id: string, seasons = y2025) => recordLists(history, seasons).find((l) => l.id === id)!.rows[0];
    expect(top("player-weeks")).toMatchObject({ title: "Jonathan Taylor", text: "50.60" });
    expect(top("blowouts")).toMatchObject({ title: "Chris", text: "97.54" });
    expect(top("best-pickups")).toMatchObject({ title: "Matthew Stafford", text: "195.28" });
    expect(top("benchings", [read(2023)])).toMatchObject({ title: "De'Von Achane", text: "50.55" });
  });

  it("adds every season up for All-time", () => {
    const all = seasonRecaps.map((s) => read(s.year));
    expect(stat(all, "all-play", "Isaiah")).toMatch(/^\d+-\d+ \(/);
    expect(stat(all, "win-streak", "Raymond")).toBe("8");
    const lists = recordLists(history, all);
    expect(lists.find((l) => l.id === "high-scores")!.rows[0]).toMatchObject({ title: "Matthew", text: "178.92" });
    expect(lists.find((l) => l.id === "low-scores")!.rows[0]).toMatchObject({ title: "Abiy", text: "36.91" });
    expect(lists.find((l) => l.id === "player-weeks")!.rows[0]).toMatchObject({ title: "Josh Allen", text: "53.38" });
    for (const l of lists) expect(new Set(l.rows.map((r) => r.key)).size).toBe(l.rows.length);
    for (const s of managerStats(history, all)) for (const r of s.rows) expect(Number.isFinite(r.value)).toBe(true);
    expect(playerLogs(all).length).toBeGreaterThan(1000);
  });
});
