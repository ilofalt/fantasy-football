import { readFileSync } from "node:fs";
import path from "node:path";
import { managerGames } from "@/lib/history/stats";
import { SEASON } from "@/lib/season/config";
import { currentSeason } from "@/lib/seasons/current";
import { cuts, freeWeeks, givenAway, neverHad, type PointsBook } from "@/lib/seasons/cuts";
import type { SeasonData } from "@/lib/seasons/types";
import { CUTS_THROUGH, dropAwards, mostGivenAway, worstDrops } from "../cuts";
import { history } from "../history";
import { historyArticles } from "../historyCorner";
import { seasonRecaps } from "../previousSeasons";
import { managerDropRecords, seasonDrops } from "../waivers";
import { weeklyData } from "../weekly";

// Every number the app quotes about dropped players and the ones nobody had, worked out again from every player's
// points (data/player-points.json). `npm run weekly:drops -- N` prints the new ones.

const read = (file: string) => JSON.parse(readFileSync(path.join(process.cwd(), file), "utf8"));
const book: PointsBook = read("data/player-points.json");
const seasons: SeasonData[] = [
  ...seasonRecaps.map((s) => read(`public/seasons/${s.year}.json`)),
  currentSeason(
    weeklyData.filter((w) => w.week <= CUTS_THROUGH),
    [],
    read(`public/seasons/${SEASON}-moves.json`),
  ),
];
const all = seasons.flatMap((s) => cuts(s, book[s.year])).sort((a, b) => b.points - a.points);
const totals = givenAway(all);
const article = (id: string) => historyArticles.find((a) => a.id === id)!;
const hundred = (n: number) => Math.round(n / 100) * 100;

describe("the count", () => {
  const season: SeasonData = {
    year: 2024,
    moves: {},
    players: { 1: ["Kept", "QB", ""], 2: ["Cut", "RB", ""] },
    weeks: [1, 2, 3, 4].map((week) => ({
      week,
      teams: [
        { manager: "A", points: 0, players: week === 1 || week === 4 ? [["2", "BN", week, 0, "", ""]] : [] },
        { manager: "B", points: 0, players: week === 3 ? [["2", "RB", 30, 0, "", ""]] : [] },
      ],
    })),
    log: [
      // A Tuesday, so he still had him in Week 1. The free agent came and went the same day.
      ["Sep 10", "A", "", "", "Same Day"],
      ["Sep 10", "A", "Same Day", "FA", "Cut"],
      ["Sep 12", "B", "Claimed", 5, ""],
      ["Sep 12", "B", "", "", "Claimed"],
    ],
    draft: [],
    trades: [],
  };
  const points = { Cut: ["RB", 1, 20, 3, 4], "Same Day": ["WR", 9, 9, 9, 9], Claimed: ["TE", 0, 7, null, 1] } as never;

  it("starts the week after, stops when he's back, and skips a free agent dropped the same day", () => {
    const found = cuts(season, points);
    expect(found.map((c) => [c.manager, c.player, c.points])).toEqual([
      // 20 on nobody's team, then what he really scored for B, until A had him again in Week 4.
      ["A", "Cut", 50],
      ["B", "Claimed", 8],
    ]);
    expect(found[0].after.map((w) => w.holder)).toEqual([null, "B"]);
  });

  it("finds the ones nobody had", () => {
    const more = { ...(points as object), Nobody: ["QB", 10, null, 12.5, 1] } as never;
    expect(neverHad(season, more)).toEqual([{ year: 2024, player: "Nobody", position: "QB", points: 23.5 }]);
    expect(freeWeeks(season, more)[0]).toMatchObject({ player: "Cut", week: 2, points: 20 });
  });
});

it("has every manager's worst drop", () => {
  const worst = new Map([...all].reverse().map((c) => [c.manager, c]));
  expect(Object.keys(worstDrops).sort()).toEqual([...worst.keys()].sort());
  for (const [manager, { year, player, date, points }] of Object.entries(worstDrops))
    expect({ manager, year, player, date, points }).toEqual({
      manager,
      year: worst.get(manager)!.year,
      player: worst.get(manager)!.player,
      date: worst.get(manager)!.date,
      points: worst.get(manager)!.points,
    });
});

it("gives the awards to the right managers", () => {
  expect(dropAwards.map((a) => a.winner)).toEqual([all[0].manager, totals[0].manager]);
  expect(totals.slice(0, 2).map((t) => ({ manager: t.manager, points: hundred(t.points), drops: t.cuts }))).toEqual(
    mostGivenAway,
  );
});

it("lists this season's drops on the Waiver Wire page", () => {
  const now = all.filter((c) => c.year === SEASON);
  // Each player once, for whoever it cost the most.
  const best = now.filter((c, i) => now.findIndex((x) => x.player === c.player) === i).slice(0, seasonDrops.length);
  expect(seasonDrops.map((d) => [d.player, d.manager, d.dropped, d.pointsAfter, d.weeksAfter])).toEqual(
    best.map((c) => [c.player, c.manager, c.date, c.points, c.after.length]),
  );
  expect(managerDropRecords).toEqual(
    givenAway(now).map((g) => ({ manager: g.manager, pointsGivenAway: g.points, drops: g.cuts })),
  );
});

/** "1. Sam Darnold · lanny, 2024 · 301.95" */
const label = (c: (typeof all)[number]) => `${c.player} · ${c.manager}, ${c.year} · ${c.points.toFixed(2)}`;
const labels = (id: string) => article(id).list!.map((x) => x.label);

it("ranks the worst drops ever", () => {
  const backs = all.filter((c) => book[c.year][c.player]?.[0] === "RB").slice(0, 3);
  const top = totals[0];
  expect(labels("worst-drops-ever")).toEqual([
    ...all.slice(0, 7).map((c, i) => `${i + 1}. ${label(c)}`),
    `Worst drop of a running back: ${label(backs[0])}`,
    `2nd: ${label(backs[1])}`,
    `3rd: ${label(backs[2])}`,
    `Most points given away: ${top.manager}, about ${hundred(top.points).toLocaleString("en-US")}`,
  ]);
  const [, ...next] = totals.slice(0, 5).map((t) => `${t.manager} (${hundred(t.points).toLocaleString("en-US")})`);
  expect(article("worst-drops-ever").list!.at(-1)!.detail.replace("about ", "")).toBe(
    `Then ${next.slice(0, 3).join(", ")}, and ${next[3]}.`,
  );
});

it("ranks the players nobody had", () => {
  const never = seasons.flatMap((s) => neverHad(s, book[s.year])).sort((a, b) => b.points - a.points);
  const free = seasons.flatMap((s) => freeWeeks(s, book[s.year])).sort((a, b) => b.points - a.points);
  const other = never.find((p) => !["QB", "K"].includes(p.position))!;
  const name = (player: string) => player.replace(/ II$/, "");
  const place = ["Best week", "2nd", "3rd", "4th", "5th"];
  expect(labels("best-players-nobody-had")).toEqual([
    ...never.slice(0, 5).map((p, i) => `${i + 1}. ${name(p.player)} · ${p.year} · ${p.points.toFixed(2)}`),
    `Best who wasn't a quarterback or a kicker: ${other.player} · ${other.year} · ${other.points.toFixed(2)}`,
    ...free.slice(0, 5).map((p, i) => `${place[i]}: ${p.player} · Week ${p.week}, ${p.year} · ${p.points.toFixed(2)}`),
  ]);
  expect(never.slice(0, 8).every((p) => p.position === "QB")).toBe(true);
});

it("only quotes numbers that are real", () => {
  const real = new Set<string>();
  const add = (n: number) => real.add(n.toFixed(2));
  for (const s of seasons) {
    // What each player scored in a week, and while one manager had him.
    for (const row of Object.values(book[s.year])) for (const n of row.slice(1)) if (typeof n === "number") add(n);
    const had = new Map<string, number>();
    for (const w of s.weeks)
      for (const t of w.teams)
        for (const p of t.players) {
          add(p[2]);
          const key = `${t.manager}|${p[0]}`;
          had.set(key, (had.get(key) ?? 0) + p[2]);
        }
    had.forEach(add);
    neverHad(s, book[s.year]).forEach((p) => add(p.points));
    givenAway(all.filter((c) => c.year === s.year)).forEach((g) => add(g.points));
  }
  for (const c of all) {
    add(c.points);
    for (const holder of new Set(c.after.map((w) => w.holder)))
      add(c.after.filter((w) => w.holder === holder).reduce((n, w) => n + w.points, 0));
  }
  for (const g of history.games) [g.aScore, g.bScore].forEach(add);
  const after = (player: string, manager: string, year: number, holder: string) =>
    all
      .find((c) => c.player === player && c.manager === manager && c.year === year)!
      .after.reduce((n, w) => n + (w.holder === holder ? w.points : 0), 0);
  // The two lanny handed Raymond, and Isaiah's 2022 final with Evans in the lineup for a 0.
  add(after("Sam Darnold", "lanny", 2024, "Raymond") + after("Chuba Hubbard", "lanny", 2024, "Raymond"));
  const final = managerGames(history, "Isaiah", ["playoff"]).find((g) => g.year === 2022 && g.week === 17)!;
  add(final.pf + (book[2022]["Mike Evans"][17] as number));

  const text = ["worst-drops-ever", "best-players-nobody-had"]
    .map(article)
    .flatMap((a) => [a.dek, ...a.paragraphs, ...a.list!.flatMap((x) => [x.label, x.detail])])
    .join(" ")
    .replace(/,(?=\d{3})/g, "");
  expect((text.match(/\d+\.\d\d/g) ?? []).filter((n) => !real.has(n))).toEqual([]);
  // The single-season record the story gives Nicholas.
  const years = seasons.flatMap((s) => givenAway(all.filter((c) => c.year === s.year)));
  expect(Math.max(...years.map((g) => g.points))).toBe(years.find((g) => g.manager === "Nicholas")!.points);
  expect(text).toContain(years.find((g) => g.manager === "Nicholas")!.points.toFixed(2));
});
