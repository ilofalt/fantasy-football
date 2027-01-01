// What players did after somebody cut them, for a finished week:
//
//   npm run weekly:drops -- 17
//
// It adds the week to data/player-points.json, which has every player's points, on a roster or not: the ones on a
// roster from src/content/weekly/week-N.json, everyone else from ESPN's box scores with the live scorer. A number
// that's already there stays. Then it prints what goes in src/content/waivers.ts (this season's drops),
// src/content/cuts.ts (every manager's worst drop) and History Corner's two stories. Run it after the week's file and
// its moves (public/seasons/<year>-moves.json) are in. data/ isn't part of the site: phones never download it.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { buildLivePoints, getScoreboard } from "../lambda/scoreboard/espn";
import { nameKey } from "../src/lib/live/types";
import { SEASON } from "../src/lib/season/config";
import { currentSeason } from "../src/lib/seasons/current";
import {
  cuts,
  freeWeeks,
  givenAway,
  neverHad,
  type Cut,
  type PlayerPoints,
  type PointsBook,
} from "../src/lib/seasons/cuts";
import type { SeasonData } from "../src/lib/seasons/types";
import type { WeekData } from "../src/lib/weekly/types";

const BOOK = "data/player-points.json";
// Yahoo calls a defense by its nickname, ESPN by its team.
const DEFENSES: Record<string, string> = {
  ARI: "Cardinals",
  ATL: "Falcons",
  BAL: "Ravens",
  BUF: "Bills",
  CAR: "Panthers",
  CHI: "Bears",
  CIN: "Bengals",
  CLE: "Browns",
  DAL: "Cowboys",
  DEN: "Broncos",
  DET: "Lions",
  GB: "Packers",
  HOU: "Texans",
  IND: "Colts",
  JAX: "Jaguars",
  KC: "Chiefs",
  LAC: "Chargers",
  LAR: "Rams",
  LV: "Raiders",
  MIA: "Dolphins",
  MIN: "Vikings",
  NE: "Patriots",
  NO: "Saints",
  NYG: "Giants",
  NYJ: "Jets",
  PHI: "Eagles",
  PIT: "Steelers",
  SEA: "Seahawks",
  SF: "49ers",
  TB: "Buccaneers",
  TEN: "Titans",
  WAS: "Commanders",
};

const week = Number(process.argv[2]);
if (!Number.isInteger(week) || week < 1) {
  console.error("Usage: npm run weekly:drops -- <week>");
  process.exit(1);
}
const json = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const weekFile = (n: number) => `src/content/weekly/week-${n}.json`;

/** One player to a line, by name, so a week's changes are easy to read. */
const write = (book: PointsBook) =>
  writeFileSync(
    BOOK,
    `{\n${Object.entries(book)
      .map(
        ([year, players]) =>
          `  "${year}": {\n${Object.entries(players)
            .map(([name, row]) => `    ${JSON.stringify(name)}: ${JSON.stringify(row)}`)
            .join(",\n")}\n  }`,
      )
      .join(",\n")}\n}\n`,
  );

async function addWeek(players: PlayerPoints, weeks: WeekData[]) {
  const put = (name: string, position: string, points: number) => {
    const row = (players[name] ??= [position]);
    while (row.length <= week) row.push(null);
    if (row[week] === null) row[week] = points;
  };
  for (const p of weeks.at(-1)!.teams.flatMap((t) => t.players)) put(p.name, p.position, p.points);
  const known = new Map(Object.keys(players).map((n) => [nameKey(n), n]));
  const live = await buildLivePoints(await getScoreboard(week));
  // ESPN doesn't say what position he plays; a new name gets one by hand if he ever makes a list.
  for (const p of Object.values(live.players)) put(known.get(nameKey(p.name)) ?? p.name, "?", p.points);
  for (const d of Object.values(live.defenses)) put(DEFENSES[d.team], "DEF", d.points);
  for (const row of Object.values(players)) while (row.length <= week) row.push(null);
}

const line = (c: Cut) => {
  const by = new Map<string, number>();
  for (const w of c.after) by.set(w.holder ?? "nobody", (by.get(w.holder ?? "nobody") ?? 0) + w.points);
  const who = [...by].sort((a, b) => b[1] - a[1]).map(([m, n]) => `${m} ${n.toFixed(2)}`);
  return `  ${c.points.toFixed(2)}  ${c.player}, cut by ${c.manager} ${c.date}, ${c.year}, ${c.after.length} weeks (${who.join(", ")})`;
};
const print = (title: string, rows: string[]) => console.log(`\n${title}\n${rows.join("\n")}`);

async function main() {
  const book = json<PointsBook>(BOOK);
  const weeks: WeekData[] = [];
  for (let n = 1; n <= week; n++) {
    if (!existsSync(weekFile(n))) throw new Error(`${weekFile(n)} doesn't exist yet: add the week's file first.`);
    weeks.push(json<WeekData>(weekFile(n)));
  }
  await addWeek((book[SEASON] ??= {}), weeks);
  write(book);

  const past = Object.keys(book).filter((y) => Number(y) !== SEASON);
  const seasons = [
    ...past.map((y) => json<SeasonData>(`public/seasons/${y}.json`)),
    currentSeason(weeks, [], json(`public/seasons/${SEASON}-moves.json`)),
  ];
  const all = seasons.flatMap((s) => cuts(s, book[s.year])).sort((a, b) => b.points - a.points);
  const now = all.filter((c) => c.year === SEASON);
  const managers = (rows: ReturnType<typeof givenAway>) =>
    rows.map((m) => `  ${m.manager} ${m.points.toFixed(2)}, ${m.cuts} drops`);
  print(`${SEASON}: worst drops`, now.slice(0, 15).map(line));
  print(`${SEASON}: points given away`, managers(givenAway(now)));
  print("Every season: worst drops", all.slice(0, 25).map(line));
  print("Every season: points given away", managers(givenAway(all)));
  print(
    "Each manager's worst drop",
    [...new Map([...all].reverse().map((c) => [c.manager, c])).values()].reverse().map(line),
  );
  const never = seasons.flatMap((s) => neverHad(s, book[s.year])).sort((a, b) => b.points - a.points);
  print(
    "Never on a team",
    never.slice(0, 15).map((p) => `  ${p.points.toFixed(2)}  ${p.player} (${p.position}), ${p.year}`),
  );
  const free = seasons.flatMap((s) => freeWeeks(s, book[s.year])).sort((a, b) => b.points - a.points);
  print(
    "Best weeks on nobody's team",
    free.slice(0, 15).map((p) => `  ${p.points.toFixed(2)}  ${p.player} (${p.position}), Week ${p.week}, ${p.year}`),
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
