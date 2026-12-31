import { readFileSync } from "node:fs";
import path from "node:path";
import { history } from "../history";
import { seasonRecaps } from "../previousSeasons";
import { bigWeeks, finalStandings, isStarter, rosteredPoints, topStarters, weekGames } from "@/lib/seasons/seasons";
import type { SeasonData } from "@/lib/seasons/types";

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

  it("opens with the champion and the best players", () => {
    expect(finalStandings(history, data)[0].manager).toBe(finish[0]);
    const best = topStarters(data);
    expect(best[0].points).toBeGreaterThan(best[9].points);
    expect(bigWeeks(data)[0].player[2]).toBeGreaterThan(40);
  });
});
