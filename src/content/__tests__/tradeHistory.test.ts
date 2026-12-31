import { readFileSync } from "node:fs";
import path from "node:path";
import { SEASON } from "@/lib/season/config";
import { currentSeason } from "@/lib/seasons/current";
import { careerLedger, careerTrades, weekOfTrade } from "@/lib/trades/career";
import { history } from "../history";
import { historyArticles } from "../historyCorner";
import { seasonRecaps } from "../previousSeasons";
import { tradeHistory, TRADE_HISTORY_THROUGH } from "../tradeHistory";
import { trades } from "../trades";
import { weeklyData } from "../weekly";

const read = (f: string) => JSON.parse(readFileSync(path.join(process.cwd(), "public/seasons", `${f}.json`), "utf8"));
const seasons = [
  ...seasonRecaps.map((s) => read(String(s.year))),
  currentSeason(
    weeklyData.filter((w) => w.week <= TRADE_HISTORY_THROUGH),
    trades,
    read(`${SEASON}-moves`),
  ),
];
const games = history.games.filter((g) => g.year !== SEASON || g.week <= TRADE_HISTORY_THROUGH);
const all = careerTrades(seasons, games);
const signed = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n).toFixed(2)}`;

it("counts a trade from the right week", () => {
  expect(weekOfTrade("Sep 25", 2022)).toBe(3); // a Sunday
  expect(weekOfTrade("Nov 1", 2023)).toBe(9);
  expect(weekOfTrade("Sep 16", 2024)).toBe(3); // a Monday: the next week
  expect(weekOfTrade("Sep 16", 2025)).toBe(3); // a Tuesday
  for (const t of trades) expect(weekOfTrade(t.date, SEASON)).toBe(t.weeksCounted[0]);
});

it("ranks every trader by the numbers", () => {
  const rows = careerLedger(all).map((r, i) => {
    const n = Math.abs(r.wins);
    const won = r.wins ? `${n} ${n === 1 ? "game" : "games"} ${r.wins > 0 ? "won" : "lost"}` : "no games either way";
    return `${i + 1}. ${r.manager} · ${signed(r.net)} · ${r.won}-${r.lost} · ${won}`;
  });
  expect(tradeHistory.list!.slice(0, -1).map((x) => x.label)).toEqual(rows);
});

it("only quotes margins some trade or trader really has", () => {
  const ledger = careerLedger(all);
  const margins = all.flatMap(({ sides: [a, b] }) => [a.points - b.points, b.points - a.points]);
  const heist = Math.max(...margins);
  const less = (manager: string, by: number) => ledger.find((r) => r.manager === manager)!.net + by;
  const real = new Set(
    [...margins, ...ledger.map((r) => r.net), less("lanny", -heist), less("Zachary", heist)].map(signed),
  );
  const text = [...tradeHistory.paragraphs, ...tradeHistory.list!.map((x) => x.detail)].join(" ");
  expect((text.match(/[+−]\d+\.\d\d/g) ?? []).filter((n) => !real.has(n))).toEqual([]);
});

it("ranks History Corner's fleeces the same way", () => {
  const top = all
    .map(({ sides: [a, b] }) => (a.points > b.points ? [a, b] : [b, a]))
    .map(([w, l]) => ({ who: `${w.manager} over ${l.manager}`, by: w.points - l.points }))
    .sort((a, b) => b.by - a.by)
    .slice(0, 8);
  const list = historyArticles.find((a) => a.id === "biggest-trade-fleeces")!.list!;
  expect(list.map((x) => x.label.replace(/, \w+ \d+, \d{4}/, ""))).toEqual(
    top.map((t, i) => `${i + 1}. ${t.who} · ${signed(t.by)}`),
  );
});
