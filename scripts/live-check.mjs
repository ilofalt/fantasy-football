// Checks the live site's live connection before a game day, without logging in or changing anything:
//
//   node scripts/live-check.mjs
//
// 1. The league site, the beta and Second Season each open, with no page errors, and connect to /ws.
// 2. On the league site's Matchups tab, a made-up change to the live points is slipped into the page's
//    connection (Playwright stands between the page and the server; nothing is sent to anyone else): the
//    Texans-Eagles game "kicks off". The page must apply it within a second, showing "Live points updated".
// 3. A change that doesn't follow the page's copy (one went missing) makes the page load the file again.
//
// Prints PASS/FAIL and exits 1 on any FAIL. Pictures go to test-results/live-check/.

import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const SITE = process.env.SITE ?? "https://ff.isaiahofalt.com";
const OUT = "test-results/live-check";
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (ok, what) => results.push({ ok, what });

const browser = await chromium.launch();
try {
  // 1. Every version opens and connects.
  for (const path of ["/", "/beta.html", "/ss.html"]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let opened = false;
    page.on("websocket", (ws) => {
      if (!ws.url().endsWith("/ws")) return;
      ws.on("framereceived", () => {});
      opened = true;
    });
    await page.goto(SITE + path, { waitUntil: "domcontentloaded" });
    // A page with nobody logged in connects as a guest a few seconds after it knows there's no login.
    for (let i = 0; i < 20 && !opened; i++) await page.waitForTimeout(500);
    await page.waitForTimeout(1500);
    check(opened, `${path}: connected to /ws`);
    check(
      errors.length === 0,
      `${path}: no page errors${errors.length ? ` (${errors.join("; ").slice(0, 200)})` : ""}`,
    );
    await page.close();
  }

  // 2 and 3. A pushed change is applied; one that doesn't follow loads the file.
  const page = await browser.newPage();
  let toPage;
  let fileLoads = 0;
  page.on("request", (r) => r.url().includes("/data/live-points.json") && fileLoads++);
  await page.routeWebSocket(/\/ws$/, (ws) => {
    ws.connectToServer();
    toPage = ws;
  });
  await page.goto(`${SITE}/#matchups`, { waitUntil: "domcontentloaded" });
  await page.locator("section#matchups").waitFor({ timeout: 60_000 });
  for (let i = 0; i < 20 && !toPage; i++) await page.waitForTimeout(500);
  check(!!toPage, "the Matchups tab connected");
  // The copy the page loaded (CloudFront hands both the same one).
  const file = await page.evaluate(async () => (await fetch("/data/live-points.json", { cache: "no-store" })).json());
  const teams = Object.entries(file.games)
    .filter(([, g]) => g.state === "pre")
    .map(([t]) => t);
  const [home] = teams.filter((t) => file.games[t].home);
  const away = file.games[home]?.opp;
  check(!!home && !!away, `a game that hasn't started to kick off: ${away} at ${home}`);
  const status = page.getByRole("status").filter({ hasText: /Live points|ESPN/ });
  check((await status.count()) === 0, "before: no live line (no game on)");
  const loadsBefore = fileLoads;
  const kickoff = new Date().toISOString();
  const game = (t, score, oppScore) => ({
    ...file.games[t],
    state: "in",
    detail: "Q1 14:55",
    period: 1,
    clock: 895,
    score,
    oppScore,
  });
  toPage?.send(
    JSON.stringify({
      type: "points",
      since: file.updatedAt,
      updatedAt: kickoff,
      season: file.season,
      seasonType: file.seasonType,
      week: file.week,
      games: { [home]: game(home, 0, 0), [away]: game(away, 0, 0) },
    }),
  );
  const t0 = Date.now();
  await status
    .first()
    .waitFor({ timeout: 5_000 })
    .catch(() => {});
  const took = Date.now() - t0;
  const line = (await status.count()) ? await status.first().innerText() : "";
  check(/Live points updated/.test(line) && took < 1_500, `after a pushed kickoff: "${line}" in ${took} ms`);
  check(fileLoads === loadsBefore, "the change was applied without loading the file");
  await page.screenshot({ path: `${OUT}/matchups-after-push.png` });
  // A change from a file the page never had: it loads the file (and, finding no game on, the line goes).
  toPage?.send(
    JSON.stringify({
      type: "points",
      since: "2000-01-01T00:00:00.000Z",
      updatedAt: new Date().toISOString(),
      season: file.season,
      seasonType: file.seasonType,
      week: file.week,
      games: { [home]: game(home, 7, 0) },
    }),
  );
  await page.waitForTimeout(2_500);
  check(
    fileLoads > loadsBefore,
    `a change that didn't follow made the page load the file (${fileLoads - loadsBefore} load)`,
  );
  await page.close();
} finally {
  await browser.close();
}

for (const r of results) console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.what}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
