import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { news } from "@/content/news";
import { historyArticles } from "@/content/historyCorner";
import { history } from "@/content/history";
import { tradeHistory } from "@/content/tradeHistory";
import { trades } from "@/content/trades";
import { weeklyData } from "@/content/weekly";
import { allManagers, slug } from "@/lib/history/stats";
import { buildReport } from "@/lib/weekly/report";
import { clip, findShareItem, shareImagePath, shareItems, sharePath } from "../items";
import { INTRO_ANCHOR } from "../paths";

const has = (tab: string, anchor: string) => findShareItem(tab, anchor) !== undefined;

describe("share pages", () => {
  const items = shareItems();

  it("gives every item a title, summary and a line above the title", () => {
    for (const i of items) {
      expect(i.title.trim()).not.toBe("");
      expect(i.description.trim()).not.toBe("");
      expect(i.kicker.trim()).not.toBe("");
    }
  });

  it("names each item once, in a form that works as a file name", () => {
    const keys = items.map((i) => `${i.tab}/${i.anchor}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const i of items) expect(`${i.tab}/${i.anchor}`).toMatch(/^[a-z]+\/[a-z0-9-]+$/);
  });

  it("has a page for every story, trade, award, manager and pair of managers", () => {
    for (const a of news) expect(has("news", a.id)).toBe(true);
    for (const a of historyArticles) expect(has("history", a.id)).toBe(true);
    for (const t of trades) expect(has("trades", t.id)).toBe(true);
    expect(has("trades", tradeHistory.id)).toBe(true);
    for (const c of buildReport(weeklyData[0])) expect(has("report", c.id)).toBe(true);
    const { current, former } = allManagers(history);
    const everyone = [...current, ...former];
    for (const a of everyone) {
      expect(has("managers", slug(a))).toBe(true);
      for (const b of everyone) if (a !== b) expect(has("rivalries", `${slug(a)}-vs-${slug(b)}`)).toBe(true);
    }
  });

  it("has a page for every copy-link button with a fixed item", () => {
    // <Permalink tab="waivers" anchor="week-pickups" …>: a new button like this needs an item in items.ts.
    const dir = join(process.cwd(), "src", "components");
    const fixed: [string, string][] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
      const src = readFileSync(join(dir, file), "utf8");
      for (const m of src.matchAll(/<Permalink\s+tab="([^"]+)"\s+anchor="([^"]+)"/g)) fixed.push([m[1], m[2]]);
      // Waiver Wire's sections pass their id through <Section id="…">.
      if (file === "Waivers.tsx")
        for (const m of src.matchAll(/<Section\s+id="([^"]+)"/g)) fixed.push(["waivers", m[1]]);
    }
    expect(fixed.length).toBeGreaterThan(10);
    for (const [tab, anchor] of fixed) expect(`${tab}/${anchor}: ${has(tab, anchor)}`).toBe(`${tab}/${anchor}: true`);
  });

  it("sums up a trade with its outcome for both sides before the players", () => {
    const trade = trades.find((t) => t.id === "andrew-nicholas-oct-6")!;
    const item = findShareItem("trades", trade.id)!;
    expect(item.title).toBe("Andrew and Nicholas trade");
    expect(item.description.startsWith(trade.headline)).toBe(true);
    expect(item.description).toMatch(
      /It (cost|won|changed no games for) Andrew .* and (cost|won|changed no games for) Nicholas/,
    );
    expect(item.description.indexOf("It ")).toBeLessThan(item.description.indexOf("Andrew got"));
  });

  it("says who leads a rivalry and who won the last meeting", () => {
    expect(findShareItem("rivalries", "isaiah-vs-jonathan")!.description).toMatch(
      /^(Isaiah leads|Jonathan leads|All-time series tied) .*Last meeting: /,
    );
  });

  it("puts pages and pictures at fixed paths", () => {
    expect(sharePath("news", "week-15-recap")).toBe("/s/news/week-15-recap.html");
    expect(shareImagePath("news", "week-15-recap")).toBe("/og/news/week-15-recap.png");
  });

  it("has a page for each finals intro, with its own picture", () => {
    // Second Season's (the Matchup of the Week) has none: its link opens the intro itself.
    for (const anchor of [INTRO_ANCHOR.champ, INTRO_ANCHOR.toilet]) {
      const { image } = findShareItem("bracket", anchor)!;
      expect(existsSync(join(process.cwd(), "public", image!))).toBe(true);
    }
  });

  it("cuts long text at a word", () => {
    expect(clip("short", 10)).toBe("short");
    expect(clip("Nicholas runs away with it, Andrew is at the casino", 30)).toBe("Nicholas runs away with it…");
  });
});
