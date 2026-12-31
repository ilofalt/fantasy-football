// Screenshots of the beta with a realistic league in it, so a change can be checked in a real
// browser without logging in to the live site.
//
//   npm run beta:shots                      # My Team, Players and Waivers, desktop and phone
//   npm run beta:shots -- waivers trades    # just these tabs ("home" is the main site's front page)
//   npm run beta:shots -- site:bracket         # a main league site tab (Playoffs)
//   npm run beta:shots -- "link:#matchups/a-vs-b/bad/<player>/int/1"   # a notification's link, banner mid-play
//   npm run beta:shots -- moments           # the moments' animations: notes' links and notes coming in
//   npm run beta:shots -- releases          # Release Notes: reacting to a note
//   npm run beta:shots -- --as=Raymond      # seen from another manager's account
//   npm run beta:shots -- team --dark       # in dark mode (pictures in test-results/beta-shots/dark)
//   npm run beta:shots -- players --card="Bhayshul Tuten"   # also that player's History tab and Game log popup
//   npm run beta:shots -- team --problem    # a starter benched, so My Team shows a lineup problem
//   npm run beta:shots -- team --notice     # a sample stat-correction alert at the top of every tab
//   npm run beta:shots -- trades --deadline # the trade deadline left on (it's off otherwise), so trades show closed
//   npm run beta:shots -- team matchups --live   # this week's games half in progress, half final, and
//                                                # the stat-line popup on a player's points opened
//   npm run beta:shots -- "link:#matchups/a-vs-b/td/<player>/1/6" "link:beta#matchups/a-vs-b/bad/<player>/fumble/1" --live --video
//                                           # also a video of each link's banner playing (link:beta… opens it on the beta)
//   npm run beta:shots -- team --weather    # a sample week's game-day weather (snow, rain, wind, freezing, sun,
//                                           # a dome) on My Team, and a sticker's hourly forecast opened
//   npm run beta:shots -- team --colorway=turf   # in that colorway from Edit profile's Colors (pictures in
//                                                # test-results/beta-shots/turf; --out=name picks another folder)
//   npm run beta:shots -- team --teams="Bears dark,Chargers light"   # those NFL team colorways picked, one
//                                                # after another (default Chiefs dark and Packers light)
//
// It runs its own throwaway copy of the site: an auth server on port 8788 with its own data file
// and a dev server on port 3100 (its build in .next-shots), so a `npm run dev` you already have
// running is left alone. The league is started fresh from public/beta/seed.json every time, as
// Isaiah (the commissioner), with a few players dropped onto waivers and claims put in on them.
// Live scores, injuries and stats still come from ESPN, as they do on the real page.
//
// Pictures go to test-results/beta-shots/: <tab>-<desktop|phone>.png is the first screen (what
// you see without scrolling) and <tab>-<desktop|phone>-full.png is the whole page.
//
// It also checks each tab on both sizes and prints PASS/FAIL (exiting 1 on any FAIL): no sideways
// scrolling, no page errors, and on a phone's My Team every starter on the first screen, not under the bottom bar.
// On a phone's My Team it also opens the second starter's swap sheet (swap-phone.png) and checks it lists choices.

import { spawn, execSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { chromium, devices } from "@playwright/test";
import { momentChecks } from "./moment-checks.mjs";

const AUTH_PORT = 8788;
const WEB_PORT = 3100;
const AUTH = `http://localhost:${AUTH_PORT}`;
const WEB = `http://localhost:${WEB_PORT}`;
const DATA_FILE = "node_modules/.cache/beta-shots-auth.json";
const DARK = process.argv.includes("--dark");
// --colorway=id: as if that colorway were picked in Edit profile (an id from COLORWAYS in src/theme.ts).
const COLORWAY = process.argv.find((a) => a.startsWith("--colorway="))?.slice(11);
const DARK_COLORWAYS = ["dark", "turf", "blackout"];
// --teams="Bears dark,Chargers light": the NFL team colorways to pick on My Team, with their ids from the teams file.
const TEAM_IDS = Object.fromEntries(
  [...readFileSync("src/lib/colorways/teams.ts", "utf8").matchAll(/\{ id: "(\w+)", name: "([^"]+)"/g)].map((m) => [
    m[2],
    m[1],
  ]),
);
const TEAMS_ARG = process.argv.find((a) => a.startsWith("--teams="))?.slice(8);
const TEAM_SHOTS = (TEAMS_ARG ? TEAMS_ARG.split(",") : ["Chiefs dark", "Packers light"]).map((label) => {
  const [, name, mode] = label.trim().match(/^(.+) (light|dark)$/) ?? [];
  if (!TEAM_IDS[name]) throw new Error(`--teams: no team colorway "${label}" (a team name, then light or dark)`);
  return [label.trim(), `${TEAM_IDS[name]}-${mode}`];
});
// --out=name: pictures in test-results/beta-shots/<name>, so runs side by side don't overwrite each other.
const OUT_NAME = process.argv.find((a) => a.startsWith("--out="))?.slice(6) ?? COLORWAY;
// --dark: the browser asks for dark mode, and the pictures go in a dark/ folder.
const OUT = OUT_NAME
  ? `test-results/beta-shots/${OUT_NAME}`
  : DARK
    ? "test-results/beta-shots/dark"
    : "test-results/beta-shots";
const args = process.argv.slice(2);
const CARD = args.find((a) => a.startsWith("--card="))?.slice(7) ?? "";
const PROBLEM = args.includes("--problem");
const NOTICE = args.includes("--notice");
const DEADLINE = args.includes("--deadline");
const LIVE = args.includes("--live");
const VIDEO = args.includes("--video");
const WEATHER = args.includes("--weather");
// --phone="iPhone 15": the phone to take the pictures on (a Playwright device; default iPhone 13). --phone-height=852:
// a taller screen than the device's browser leaves, like the app installed on the home screen.
const PHONE = devices[args.find((a) => a.startsWith("--phone="))?.slice(8) ?? "iPhone 13"];
const PHONE_HEIGHT = Number(args.find((a) => a.startsWith("--phone-height="))?.slice(15)) || 0;
const tabArgs = args.filter((a) => !a.startsWith("--"));
const tabs = tabArgs.length ? tabArgs : ["team", "players", "waivers"];
// --as=Name: whose account the pictures are taken from (default Isaiah).
const AS = args.find((a) => a.startsWith("--as="))?.slice(5) ?? "Isaiah";
// The weekly recap and the "get the app" prompt open by themselves; mark them as already closed.
const RECAP_WEEK = Number(readFileSync("src/content/recaps.ts", "utf8").match(/RECAP_WEEK = (\d+)/)?.[1] ?? 0);

/**
 * --weather: a WeatherFile (src/lib/beta/weather.ts) for the league's week, from the NFL schedule: each game gets
 * the next of snow, rain, sun, strong wind, freezing and a dome, with four hours from kickoff.
 */
/** Words on the page a weather sticker covers: it sits under a photo and mustn't run into a name or a team. */
async function stickerOverlaps(page) {
  return page.evaluate(() => {
    const stickers = [...document.querySelectorAll("[data-weather-sticker]")]
      .filter((e) => !e.closest("[role=dialog]"))
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0);
    const hit = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      if (!t.textContent.trim() || t.parentElement.closest("[data-weather-sticker], [role=dialog], [aria-hidden=true]"))
        continue;
      const range = document.createRange();
      range.selectNodeContents(t);
      for (const r of range.getClientRects())
        // With 2px to spare on either side, so a sticker never looks like it touches the words.
        for (const s of stickers)
          if (
            r.width > 0 &&
            r.left < s.right + 2 &&
            r.right > s.left - 2 &&
            r.top < s.bottom - 0.5 &&
            r.bottom > s.top + 0.5
          )
            hit.push(
              `${t.textContent.trim().slice(0, 30)} (${Math.round(Math.min(r.right, s.right) - Math.max(r.left, s.left))}×${Math.round(Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top))}px)`,
            );
    }
    return [...new Set(hit)];
  });
}

function sampleWeather(season, week) {
  const nfl = JSON.parse(readFileSync("public/beta/nfl-schedule.json", "utf8"));
  const games = {};
  // Every look at every strength: light, steady, heavy (a blizzard, a downpour, a gale, bitter cold).
  const looks = [
    {
      words: ["Snow", "Heavy Snow", "Heavy Snow", "Blowing Snow"],
      temps: [26, 25, 24, 23],
      pop: [90, 100, 100, 90],
      wind: [20, 24, 28, 26],
      gust: [32, 38, 42, 38],
      snow: 4,
    },
    {
      words: ["Rain", "Thunderstorms", "Heavy Rain", "Rain"],
      temps: [71, 70, 70, 69],
      pop: [90, 100, 100, 80],
      wind: [10, 14, 16, 12],
      gust: [20, 30, 34, 24],
      rain: 0.9,
    },
    {
      words: ["Sunny", "Sunny", "Mostly Sunny", "Mostly Sunny"],
      temps: [75, 76, 76, 75],
      pop: [0, 0, 2, 3],
      wind: [9, 9, 10, 9],
      gust: [14, 15, 15, 14],
    },
    {
      words: ["Cloudy", "Mostly Cloudy", "Mostly Cloudy", "Cloudy"],
      temps: [41, 40, 40, 39],
      pop: [5, 5, 4, 3],
      wind: [36, 40, 42, 38],
      gust: [48, 54, 56, 50],
    },
    {
      words: ["Sunny", "Sunny", "Sunny", "Clear"],
      temps: [6, 5, 4, 3],
      pop: [0, 0, 0, 0],
      wind: [7, 8, 8, 7],
      gust: [12, 12, 12, 11],
    },
    { cover: "dome" },
    {
      words: ["Chance Light Rain", "Chance Light Rain", "Cloudy", "Cloudy"],
      temps: [58, 58, 57, 57],
      pop: [35, 40, 25, 20],
      wind: [8, 9, 9, 8],
      gust: [12, 14, 14, 12],
    },
    {
      words: ["Snow", "Snow", "Snow Showers", "Cloudy"],
      temps: [29, 29, 28, 28],
      pop: [60, 70, 60, 40],
      wind: [10, 12, 12, 10],
      gust: [16, 18, 18, 16],
      snow: 1,
    },
    {
      words: ["Cloudy", "Cloudy", "Mostly Cloudy", "Cloudy"],
      temps: [45, 45, 44, 44],
      pop: [5, 5, 5, 5],
      wind: [22, 24, 24, 22],
      gust: [30, 32, 34, 30],
    },
    {
      words: ["Mostly Sunny", "Sunny", "Sunny", "Mostly Clear"],
      temps: [20, 19, 18, 17],
      pop: [0, 0, 0, 0],
      wind: [7, 8, 8, 7],
      gust: [12, 12, 12, 11],
    },
    {
      words: ["Rain", "Rain", "Rain", "Showers"],
      temps: [48, 47, 47, 46],
      pop: [60, 70, 70, 60],
      wind: [10, 12, 12, 12],
      gust: [18, 20, 20, 18],
      rain: 0.3,
    },
    {
      words: ["Flurries", "Flurries", "Cloudy", "Cloudy"],
      temps: [30, 30, 29, 29],
      pop: [40, 40, 20, 20],
      wind: [8, 9, 9, 8],
      gust: [12, 14, 14, 12],
    },
  ];
  let i = 0;
  for (const [team, g] of Object.entries(nfl.weeks[String(week)] ?? {})) {
    if (!g.home || !g.start) continue;
    const look = looks[i++ % looks.length];
    const first = Math.floor(Date.parse(g.start) / 3_600_000) * 3_600_000;
    const w = look.cover
      ? { start: g.start, venue: "Sample Dome", cover: look.cover }
      : {
          start: g.start,
          venue: "Sample Stadium",
          updated: new Date(Date.now() - 3 * 3_600_000).toISOString(),
          checked: new Date().toISOString(),
          ...(look.snow ? { snow: look.snow } : {}),
          ...(look.rain ? { rain: look.rain } : {}),
          hours: look.words.map((word, h) => ({
            at: new Date(first + h * 3_600_000).toISOString(),
            word,
            temp: look.temps[h],
            pop: look.pop[h],
            dir: "NW",
            wind: look.wind[h],
            gust: look.gust[h],
            day: !look.night,
          })),
        };
    games[team] = w;
    games[g.opp] = w;
  }
  return { season, type: 2, week, at: Date.now(), games };
}

/**
 * --live: ESPN's real live file for this week with every game started (the first half of them in the 3rd
 * quarter, the rest final) and a made-up stat line for every player. Each line's points are what the
 * league's rules give it (src/lib/live/breakdown.ts), so the popup on a player's points adds up.
 */
const SAMPLE = {
  QB: [
    "245 Pass Yds, 2 Pass TD, 1 Int, 18 Rush Yds, 1 Rush 1st Downs",
    "21/32, 245 yds, 2 TD, 1 INT · 4 car, 18 yds",
    19.1,
  ],
  RB: [
    "72 Rush Yds, 1 Rush TD, 4 Rush 1st Downs, 23 Rec Yds, 1 Rec 1st Downs",
    "16 car, 72 yds, 1 TD · 3 tgt, 2 rec, 23 yds",
    18,
  ],
  WR: ["84 Rec Yds, 1 Rec TD, 4 Rec 1st Downs", "9 tgt, 6 rec, 84 yds, 1 TD", 16.4],
  TE: ["41 Rec Yds, 2 Rec 1st Downs, 1 Fum Lost", "5 tgt, 4 rec, 41 yds · 1 fum lost", 3.1],
  K: ["87 FG Yds, 1 FG Missed, 3 PAT Made", "FG 2/3, XP 3/3", 10.7],
  DEF: ["3 Sack, 1 Int, 6 TFL, 2 3 and Outs, 17 Pts Allow, 312 Yds Allow", undefined, 6],
};
async function liveFile() {
  const live = await (await fetch("https://ff.isaiahofalt.com/data/live-points.json")).json();
  // playerKey() in src/lib/live/types.ts.
  const key = (name, team) =>
    `${name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[.'’-]/g, "")
      .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, "")
      .replace(/\s+/g, " ")
      .trim()}|${team === "WSH" ? "WAS" : team.toUpperCase()}`;
  const teams = Object.keys(live.games).sort();
  teams.forEach((t, i) => {
    const g = live.games[t];
    const on = i < teams.length / 2;
    Object.assign(
      g,
      on ? { state: "in", detail: "Q3 4:12", period: 3, clock: 252 } : { state: "post", detail: "Final" },
    );
    g.score ??= 17 + (i % 3) * 7;
    g.oppScore ??= 14 + (i % 2) * 10;
  });
  const pool = [
    ...JSON.parse(readFileSync("public/beta/players.json", "utf8")),
    ...Object.values(JSON.parse(readFileSync("public/beta/seed.json", "utf8")).teams).flatMap((t) => t.roster),
  ];
  for (const p of pool) {
    const sample = SAMPLE[p.pos];
    if (!sample || !live.games[p.team]) continue;
    const [line, box, points] = sample;
    const entry = { name: p.name, team: p.team, points, line, ...(box ? { box } : {}) };
    if (p.pos === "DEF") live.defenses[p.team] = entry;
    else live.players[key(p.name, p.team)] = entry;
  }
  live.updatedAt = new Date().toISOString();
  return live;
}

const consoleErrors = new Set();
const children = [];
function start(cmd, env) {
  const child = spawn(cmd, { shell: true, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  child.log = () => log;
  children.push(child);
  return child;
}
function stopAll() {
  for (const c of children) {
    try {
      if (process.platform === "win32") execSync(`taskkill /pid ${c.pid} /T /F`, { stdio: "ignore" });
      else process.kill(-c.pid);
    } catch {}
  }
}
process.on("exit", stopAll);
process.on("SIGINT", () => process.exit(130));

/**
 * --live: taps the first player's points on the screen, photographs his stat-line popup and checks that
 * its stats add up to the points tapped, then closes it.
 */
async function statsPopup(page, name, check, shots, within = page) {
  const button = within.locator('[aria-haspopup="dialog"][aria-label*="See his stat line"]').locator("visible=true");
  const count = await button.count();
  check(count > 0, count ? `${count} players' points open a stat line` : "no player's points open a stat line");
  if (!count) return;
  await button.first().click();
  const pop = page.getByRole("dialog", { name: /stat line/ });
  await pop.waitFor({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(400);
  const sums = await pop.evaluate((el) => ({
    rows: [...el.querySelectorAll("[data-stat-points]")].map((c) => Number(c.getAttribute("data-stat-points"))),
    total: Number(el.querySelector("[data-stat-total]")?.getAttribute("data-stat-total")),
  }));
  const added = Math.round(sums.rows.reduce((s, v) => s + v, 0) * 100) / 100;
  check(
    sums.rows.length > 0 && Math.abs(added - sums.total) < 0.005,
    `stat line popup: ${sums.rows.length} stats add to ${added}, points ${sums.total}`,
  );
  await page.screenshot({ path: `${OUT}/stats-${name}.png` });
  shots.push(`${OUT}/stats-${name}.png`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
}

async function waitFor(url, child, what, ms = 180_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`${what} stopped:\n${child.log()}`);
    try {
      await fetch(url);
      return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${what} didn't start in time:\n${child.log()}`);
}

/** Calls the auth server as one manager. */
async function api(cookie, path, body) {
  const res = await fetch(`${AUTH}/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return {
    ok: res.ok,
    json,
    cookie: res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; "),
  };
}

const cookies = {};
async function signup(manager) {
  if (cookies[manager]) return cookies[manager];
  const r = await api(null, "auth/signup", {
    email: `${manager.toLowerCase()}@beta-shots.test`,
    password: "beta-shots-password",
    manager,
  });
  if (!r.ok) throw new Error(`Sign-up for ${manager} failed: ${JSON.stringify(r.json)}`);
  cookies[manager] = r.cookie;
  return r.cookie;
}

/** Drops bench players until `count` are on waivers (players whose game has started can't be dropped). */
async function dropBench(cookie, state, manager, count) {
  const dropped = [];
  for (const r of state.teams[manager].roster.filter((x) => x.slot === "BN")) {
    if (dropped.length === count) break;
    const res = await api(cookie, "beta/drop", { playerId: r.id });
    if (res.ok) dropped.push(r);
  }
  return dropped;
}

async function seed() {
  // The commissioner starts the league; another manager puts players on waivers.
  const isaiah = await signup("Isaiah");
  const other = AS === "Nicholas" ? "Andrew" : "Nicholas";
  const otherCookie = await signup(other);
  const me = AS === "Isaiah" ? isaiah : await signup(AS);
  const init = await api(isaiah, "beta/init", { seed: JSON.parse(readFileSync("public/beta/seed.json", "utf8")) });
  if (!init.ok) throw new Error(`Starting the beta failed: ${JSON.stringify(init.json)}`);
  const state = init.json.state;
  if (!state.teams[AS]) throw new Error(`${AS} has no team in the beta.`);
  // The release notes greet everyone too: count them all as closed.
  await api(me, "prefs", { releaseSeen: { league: 1e9, ss: 1e9 } });
  // Trades stay open whatever day it is, so the offers below go in (--deadline keeps Yahoo's, to see trades closed).
  if (!DEADLINE) await api(isaiah, "beta/settings", { tradeDeadline: "none" });

  // Their players on waivers, plus one of yours, then claims on theirs.
  const theirs = await dropBench(otherCookie, state, other, 3);
  await dropBench(me, state, AS, 1);
  const faab = state.teams[AS].faab;
  const bench = state.teams[AS].roster.filter((x) => x.slot === "BN");
  let claims = 0;
  for (const [i, p] of theirs.slice(0, 2).entries()) {
    const body = { player: { id: p.id, name: p.name, pos: p.pos, team: p.team }, bid: Math.min([7, 2][i], faab) };
    // The first claim fits in the spot the drop opened; the second drops a bench player.
    if (i > 0 && bench.at(-1)) body.dropId = bench.at(-1).id;
    const res = await api(me, "beta/add", body);
    if (res.ok) claims++;
    else console.log(`Couldn't claim ${p.name}: ${res.json.error}`);
  }
  // A three-way trade waiting on you (the red badge on Transactions, and the Trades tab's top section):
  // a third manager sends you a bench player, you send one to `other`, and `other` sends one back to them.
  const proposer = [AS, other].includes("Matthew") ? "Zachary" : "Matthew";
  const proposerCookie = await signup(proposer);
  const now = (await api(me, "beta/state")).json.state;
  const benchOf = (m) => now.teams[m].roster.filter((x) => x.slot === "BN");
  const [mine, theirsBn, propBn] = [benchOf(AS)[0], benchOf(other)[0], benchOf(proposer)[0]];
  let traded = false;
  if (mine && theirsBn && propBn) {
    const leg = (from, to, players) => ({ from, to, players, picks: [], faab: 0 });
    const res = await api(proposerCookie, "beta/trade", {
      legs: [leg(proposer, AS, [propBn.id]), leg(AS, other, [mine.id]), leg(other, proposer, [theirsBn.id])],
      note: "Everybody wins.",
    });
    traded = res.ok;
    if (!res.ok) console.log(`Couldn't propose the three-way trade: ${res.json.error}`);
  }
  // League Chat: Nicholas offers Raymond a bench player for Josh Allen, Raymond trashes it, and a
  // message with quick reactions under it.
  const nick = await signup("Nicholas");
  const ray = await signup("Raymond");
  const latest = (await api(me, "beta/state")).json.state;
  const nickBn = latest.teams.Nicholas.roster.filter((x) => x.slot === "BN").at(-1);
  const allen = latest.teams.Raymond.roster.find((x) => x.name === "Josh Allen");
  if (nickBn && allen) {
    const leg = (from, to, players) => ({ from, to, players, picks: [], faab: 0 });
    const offer = await api(nick, "beta/trade", {
      legs: [leg("Nicholas", "Raymond", [nickBn.id]), leg("Raymond", "Nicholas", [allen.id])],
      note: "Trust me, it's a steal.",
    });
    if (offer.ok) {
      const t = offer.json.state.trades.find((x) => x.from === "Nicholas" && x.status === "proposed");
      await api(ray, "beta/chat", { reaction: "trash", target: { kind: "trade", id: t.id }, text: "Not even close." });
      const said = await api(nick, "beta/chat", { text: "Worth a shot." });
      const id = said.json.messages?.at(-1)?.id;
      if (id)
        for (const [who, r] of [
          [ray, "laugh"],
          [isaiah, "laugh"],
          [otherCookie, "skull"],
        ])
          await api(who, "beta/chat/react", { id, reaction: r });
      // Names with an @ are picked out (yours in the accent color), and those managers get a notification.
      const dream = await api(ray, "beta/chat", { text: "@Nicholas you're dreaming." });
      // An edited message: "(edited)" after it opens what it said before.
      const dreamId = dream.json.messages?.at(-1)?.id;
      if (dreamId)
        await api(ray, "beta/chat/edit", { id: dreamId, text: "@Nicholas you're dreaming. @Isaiah veto this one." });
    } else console.log(`Couldn't send Nicholas's offer: ${offer.json.error}`);
  }
  // SportsBook: open bets of a few kinds (each posted in League Chat with a Take it button), one taken,
  // and two settled by the commissioner (one a push) so the leaderboard has rows.
  if (tabs.some((t) => /(^|:)(sportsbook|chat)$/.test(t))) {
    const weekNo = Math.max(
      ...readdirSync("src/content/matchups").map((f) => Number(/^week-(\d+)\.json$/.exec(f)?.[1] ?? 0)),
    );
    const file = JSON.parse(readFileSync(`src/content/matchups/week-${weekNo}.json`, "utf8"));
    const on = (m) => {
      const g = file.matchups.find((x) => x.teams.some((t) => t.manager === m));
      return { week: weekNo, matchupId: g.id, teams: g.teams.map((t) => t.manager) };
    };
    const matt = await signup("Matthew");
    const bet = async (who, body) => {
      const res = await api(who, "bets", body);
      if (!res.ok) console.log(`Couldn't place a bet: ${res.json.error}`);
      return res.json.bets?.[0]?.id;
    };
    // A game neither side of the bet is in (whoever is still playing that week).
    const other = file.matchups.find((x) => x.teams.every((t) => !["Raymond", "Nicholas"].includes(t.manager)));
    const settledOne = await bet(ray, { ...on(other.teams[0].manager), pick: other.teams[0].manager, amount: 4 });
    const pushOne = await bet(nick, {
      ...on("Matthew"),
      kind: "total",
      pick: "Matthew",
      line: 118.5,
      side: "under",
      amount: 6,
    });
    const takenOne = await bet(matt, {
      week: weekNo,
      kind: "top",
      matchupId: "",
      teams: ["Matthew", "Matthew"],
      pick: "Matthew",
      side: "yes",
      amount: 5,
    });
    for (const [id, taker] of [
      [settledOne, nick],
      [pushOne, ray],
      [takenOne, ray],
    ])
      if (id) await api(taker, `bets/${id}/accept`, { seen: id === settledOne ? 4 : id === pushOne ? 6 : 5 });
    if (settledOne) await api(isaiah, `bets/${settledOne}/settle`, { outcome: "taker" });
    if (pushOne) await api(isaiah, `bets/${pushOne}/settle`, { outcome: "push" });
    await bet(ray, {
      week: 17,
      kind: "champion",
      matchupId: "",
      teams: ["Ethan", "Ethan"],
      pick: "Ethan",
      side: "no",
      amount: 10,
    });
    await bet(matt, {
      week: 17,
      kind: "season",
      matchupId: "",
      teams: ["Ethan", "Ethan"],
      pick: "Ethan",
      line: 2094.5,
      side: "over",
      amount: 3,
    });
    await bet(nick, { ...on("Nicholas"), kind: "spread", pick: "Nicholas", line: 6.5, amount: 5 });
    const all = (await api(isaiah, "bets")).json.bets ?? [];
    console.log(`SportsBook: ${all.map((b) => `${b.kind ?? "winner"} ${b.status}`).join(", ")}`);
  }
  // --problem: bench a starter whose game hasn't started (his spot left empty) for My Team's lineup problem bar.
  if (PROBLEM) {
    const team = (await api(me, "beta/state")).json.state.teams[AS];
    let benched = null;
    for (const s of team.roster.filter((x) => x.slot !== "BN" && x.slot !== "IR")) {
      const res = await api(me, "beta/lineup", {
        slots: team.roster.map((x) => ({ id: x.id, slot: x === s ? "BN" : x.slot })),
      });
      if (res.ok) {
        benched = s;
        break;
      }
    }
    console.log(
      benched ? `Benched ${benched.name} (${benched.slot}).` : "Couldn't bench any starter: every game has started.",
    );
  }
  console.log(
    `League ready as ${AS}: ${theirs.length + 1} players on waivers, ${claims} claims in${traded ? ", a three-way trade waiting on you" : ""}.`,
  );
  return me;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  rmSync(DATA_FILE, { force: true });
  console.log("Starting the auth server and the dev server…");
  const auth = start("npm run auth:local", { AUTH_PORT: String(AUTH_PORT), DEV_AUTH_FILE: DATA_FILE });
  const web = start(`npx next dev -p ${WEB_PORT}`, { AUTH_PORT: String(AUTH_PORT), NEXT_DIST_DIR: ".next-shots" });
  await waitFor(`${AUTH}/api/auth/me`, auth, "The auth server");
  const cookie = await seed();
  await waitFor(WEB, web, "The dev server");

  const browser = await chromium.launch();
  const shots = [];
  const results = [];
  for (const [device, opts] of [
    ["desktop", { viewport: { width: 1440, height: 900 } }],
    ["phone", PHONE_HEIGHT ? { ...PHONE, viewport: { ...PHONE.viewport, height: PHONE_HEIGHT } } : PHONE],
  ]) {
    const context = await browser.newContext({
      ...opts,
      colorScheme: DARK ? "dark" : "light",
      // --video: each page is recorded; only the link pages' videos are kept.
      ...(VIDEO ? { recordVideo: { dir: `${OUT}/video-tmp`, size: opts.viewport } } : {}),
    });
    await context.addCookies(
      cookie.split("; ").map((c) => {
        const [name, ...rest] = c.split("=");
        return { name, value: rest.join("="), domain: "localhost", path: "/" };
      }),
    );
    if (COLORWAY) {
      // What the Colors menu saves (MUI's keys), read before the page first paints.
      await context.addInitScript(
        ([id, mode]) => {
          localStorage.setItem("mui-mode", mode);
          localStorage.setItem(`mui-color-scheme-${mode}`, id);
        },
        [COLORWAY, DARK_COLORWAYS.includes(COLORWAY) ? "dark" : "light"],
      );
    }
    await context.addInitScript(
      ([manager, week]) => {
        localStorage.setItem("ff-install-dismissed", "1");
        localStorage.setItem("ff:recap-dismissed", JSON.stringify({ [manager]: week }));
      },
      [AS, RECAP_WEEK],
    );
    const page = await context.newPage();
    // --notice: the browser's copy of the league gets a sample stat-correction alert (the server's doesn't change).
    if (NOTICE) {
      await page.route("**/api/beta/state", async (route) => {
        const res = await route.fetch();
        const body = await res.json();
        if (body.state) {
          body.state.notices = [
            {
              id: "shots-sample",
              at: Date.now(),
              title: `Stat corrections for Week ${body.state.week - 1}`,
              items: ["Bhayshul Tuten (Isaiah): 14.40 → 14.50 (Rec Yds -1 → 0)", "Score: Isaiah 101.20 → 101.30"],
            },
          ];
        }
        await route.fulfill({ response: res, json: body });
      });
    }
    if (LIVE) {
      const live = await liveFile();
      await page.route("**/data/live-points.json*", (route) => route.fulfill({ json: live }));
    }
    // --weather: the browser gets a sample week's weather (the hourly job doesn't run here).
    if (WEATHER) {
      await page.route("**/api/weather", async (route) => {
        const res = await route.fetch({
          url: route
            .request()
            .url()
            .replace(/\/api\/weather$/, "/api/beta/state"),
        });
        const { state } = await res.json();
        await route.fulfill({ json: { weather: sampleWeather(state.season, state.week) } });
      });
    }
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Console errors (React warnings and the like) are listed after the checks, without failing them.
    page.on("console", (m) => m.type() === "error" && consoleErrors.add(`${device}: ${m.text().slice(0, 300)}`));
    // A failed request's console error doesn't say which URL; list those too.
    page.on(
      "response",
      (r) => r.status() >= 400 && consoleErrors.add(`${device}: ${r.status()} ${r.url().slice(0, 200)}`),
    );
    for (const tab of tabs) {
      // The first visit compiles the page, which can take a while.
      // "home" is the main league site's front page, for checking its header; the rest are beta tabs.
      if (tab === "home") {
        await page.goto(`${WEB}/`, { timeout: 180_000 });
        await page.locator("header").first().waitFor({ timeout: 120_000 });
        // Logged in, the front page opens your matchup in a popup; close it to see the page.
        await page.waitForTimeout(2000);
        await page.keyboard.press("Escape");
      } else if (tab === "moments") {
        // The moments' animations from their notifications' links and as notes come in (moment-checks.mjs).
        try {
          await momentChecks({ page, device, WEB, AS, results, shots, OUT });
        } catch (e) {
          // What the page showed when a step gave up.
          await page.screenshot({ path: `${OUT}/moment-stuck-${device}.png` }).catch(() => {});
          console.log(`Stuck at ${page.url()}`);
          throw e;
        }
        continue;
      } else if (tab === "matchups-open") {
        // Your game opens by itself on the app's first screen only; Matchups opens on Playoffs in the playoffs,
        // with the playoff and Toilet Bowl games first; Release Notes has no week.
        const check = (ok, what) => results.push({ ok, what: `matchups-open · ${device}: ${what}` });
        const dialogUp = () =>
          page
            .getByRole("dialog")
            .first()
            .waitFor({ timeout: 8_000 })
            .then(() => true)
            .catch(() => false);
        await page.goto(`${WEB}/`, { timeout: 180_000 });
        await page.locator("header").first().waitFor({ timeout: 120_000 });
        check(await dialogUp(), "opening the app: your game opens");
        await page.keyboard.press("Escape");
        await page.waitForTimeout(800);
        // Somewhere else, then back to the games: it stays shut.
        await page.evaluate(() => (location.hash = "team"));
        await page.waitForTimeout(1200);
        await page.evaluate(() => (location.hash = "matchups"));
        check(!(await dialogUp()), "coming back to Matchups: it doesn't open again");
        // The app opened from a trade's link, then Matchups: it doesn't open.
        await page.goto(`${WEB}/?from=notification#trades`, { timeout: 180_000 });
        await page.locator("header").first().waitFor({ timeout: 120_000 });
        await page.waitForTimeout(1500);
        await page.evaluate(() => (location.hash = "matchups"));
        check(!(await dialogUp()), "opened from another notification, then Matchups: it doesn't open");
        // The section's button: the Playoffs page.
        await page.goto(`${WEB}/#team`, { timeout: 180_000 });
        await page.locator("header").first().waitFor({ timeout: 120_000 });
        await page.waitForTimeout(1500);
        const sections = page.getByRole(device === "phone" ? "navigation" : "tablist", { name: "League sections" });
        await sections.getByRole(device === "phone" ? "button" : "tab", { name: /^Matchups/ }).click();
        await page.waitForTimeout(1200);
        const hash = await page.evaluate(() => location.hash);
        check(hash === "#bracket", `the Matchups button opens the Playoffs page (${hash})`);
        // The week's games: playoffs, then the Toilet Bowl, then the rest.
        await page.evaluate(() => (location.hash = "matchups"));
        await page.waitForTimeout(1500);
        await page.keyboard.press("Escape");
        const order = await page.evaluate(() =>
          [...document.querySelectorAll("main *")]
            .filter((el) => el.childElementCount === 0)
            .map((el) => el.textContent.trim())
            .filter((t) => /^(Playoffs|Toilet Bowl|\d+(st|nd|rd|th) place)$/.test(t)),
        );
        const rank = (t) => (t === "Playoffs" ? 0 : t === "Toilet Bowl" ? 1 : 2);
        check(
          order.length > 0 && order.every((t, i) => i === 0 || rank(order[i - 1]) <= rank(t)),
          `playoff games, then the Toilet Bowl, then the rest (${order.join(", ")})`,
        );
        let path = `${OUT}/matchups-order-${device}.png`;
        await page.screenshot({ path });
        shots.push(path);
        // Release Notes: no week in its heading.
        await page.evaluate(() => (location.hash = "releases"));
        await page.waitForTimeout(1500);
        const heading = await page.evaluate(
          () => document.querySelector("h2")?.parentElement?.parentElement?.textContent,
        );
        check(!/Week \d|Wild Card/.test(heading ?? ""), `Release Notes' heading has no week (${heading})`);
        path = `${OUT}/releases-heading-${device}.png`;
        await page.screenshot({ path });
        shots.push(path);
        continue;
      } else if (tab === "title") {
        // The league's name in the header goes to My Team, from another tab.
        await page.goto(`${WEB}/#standings`, { timeout: 180_000 });
        await page.locator("header").first().waitFor({ timeout: 120_000 });
        await page.waitForTimeout(2000);
        await page.keyboard.press("Escape");
        await page.getByRole("link", { name: /Live Defined = Live Racist/ }).click();
        await page.waitForTimeout(1000);
        const on = await page.evaluate(() => ({
          hash: location.hash,
          tab: document.querySelector("[aria-current=page], [aria-selected=true]")?.textContent ?? "",
        }));
        results.push({
          ok: on.hash === "#team" && /My Team/.test(on.tab),
          what: `title · ${device}: tapping the league's name opens My Team (${JSON.stringify(on)})`,
        });
        const path = `${OUT}/title-${device}.png`;
        await page.screenshot({ path });
        shots.push(path);
        continue;
      } else if (tab === "releases") {
        // Release Notes: react to the newest note, see it saved after a reload, then take it back.
        const check = (ok, what) => results.push({ ok, what: `releases · ${device}: ${what}` });
        const open = async () => {
          await page.goto(`${WEB}/#releases`, { timeout: 180_000 });
          await page.locator("[id^=v]").first().waitFor({ timeout: 120_000 });
        };
        await open();
        const button = page.getByRole("button", { name: /^React to / }).first();
        await button.waitFor({ timeout: 30_000 });
        const label = await button.getAttribute("aria-label");
        await button.click();
        await page.getByRole("button", { name: "Fire", exact: true }).click();
        const chip = page.getByRole("button", { name: new RegExp(`^Fire: ${AS}`) }).first();
        check(
          await chip
            .waitFor({ timeout: 10_000 })
            .then(() => true)
            .catch(() => false),
          `${label}: 🔥 under it`,
        );
        await page.waitForTimeout(800);
        let path = `${OUT}/releases-${device}.png`;
        await page.screenshot({ path });
        shots.push(path);
        await open();
        check(
          await chip
            .waitFor({ timeout: 15_000 })
            .then(() => true)
            .catch(() => false),
          "still there after a reload",
        );
        await chip.click();
        await page.waitForTimeout(1500);
        check((await chip.count()) === 0, "tapping it again takes it back");
        await page
          .getByRole("button", { name: /^React to / })
          .first()
          .click();
        await page.waitForTimeout(500);
        path = `${OUT}/releases-picker-${device}.png`;
        await page.screenshot({ path });
        shots.push(path);
        await page.keyboard.press("Escape");
        continue;
      } else if (tab.startsWith("link:")) {
        // "link:<hash>" opens the league site at a notification's link, like
        // link:#matchups/isaiah-vs-raymond/bad/geno%20smith%7CNYJ/int/1, and catches its banner mid-play.
        const hash = tab.slice(5);
        await page.goto(`${WEB}/${hash}`, { timeout: 180_000 });
        const banner = page.locator("[data-play=td], [data-play=bad]").first();
        const seen = await banner
          .waitFor({ timeout: 60_000 })
          .then(() => true)
          .catch(() => false);
        await page.waitForTimeout(1300);
        results.push({ ok: seen, what: `${tab} · ${device}: ${seen ? "its banner played" : "no banner"}` });
        const path = `${OUT}/link-${device}.png`;
        await page.screenshot({ path });
        shots.push(path);
        if (VIDEO) {
          // Now that the page is compiled, a fresh tab opens the link again on camera, start to finish.
          const rec = await context.newPage();
          if (LIVE) {
            const live = await liveFile();
            await rec.route("**/data/live-points.json*", (route) => route.fulfill({ json: live }));
          }
          await rec.goto(`${WEB}/${hash}`, { timeout: 180_000 });
          await rec
            .locator("[data-play=td], [data-play=bad]")
            .first()
            .waitFor({ timeout: 60_000 })
            .catch(() => {});
          await rec.waitForTimeout(6000);
          const video = rec.video();
          await rec.close();
          const kind = /\/(td|bad\/[^/]+\/[a-z]+)\//.exec(hash)?.[1].replace(/^bad\/[^/]+\//, "") ?? "play";
          const name = `${OUT}/video-${hash.startsWith("beta") ? "beta" : "main"}-${kind}-${device}.webm`;
          await video?.saveAs(name);
          shots.push(name);
        }
        continue;
      } else if (tab.startsWith("site:")) {
        // "site:<tab>" is one of the main league site's tabs, like site:playoffs.
        const id = tab.slice(5);
        await page.goto(`${WEB}/#${id}`, { timeout: 180_000 });
        await page
          .locator(`section#${{ tradetracker: "trades", waiverwire: "waivers" }[id] ?? id}`)
          .waitFor({ timeout: 120_000 });
        await page.waitForTimeout(2000);
        await page.keyboard.press("Escape");
      } else {
        await page.goto(`${WEB}/beta${tab === "team" ? "" : `#${tab}`}`, { timeout: 180_000 });
        // The league site's Trades and Waivers pages keep their own section ids inside the beta.
        const sectionId = { tradetracker: "trades", waiverwire: "waivers" }[tab] ?? tab;
        await page.locator(`section#${sectionId}`).waitFor({ timeout: 120_000 });
      }
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);
      // Checks, on desktop and phone alike.
      const check = (ok, what) => {
        results.push({ ok, what: `${tab} · ${device}: ${what}` });
      };
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(sideways <= 1, sideways <= 1 ? "no sideways scrolling" : `page is ${sideways}px wider than the screen`);
      // The header (title, Beta tag, account button) stays on one line.
      const header = await page.evaluate(() => document.querySelector("header")?.getBoundingClientRect().height ?? 0);
      check(
        header > 0 && header <= 64,
        `header is ${Math.round(header)}px tall${header > 64 ? " (wrapped onto a second line)" : ""}`,
      );
      if (tab === "team" && device === "phone") {
        // On a phone every starter has to be on the first screen, not cut off or under the bottom bar.
        // (Desktop keeps its roomier rows; a short scroll there is fine.)
        const rows = await page.evaluate(() =>
          [...document.querySelectorAll("[data-starter]")]
            .filter((el) => el.getClientRects().length > 0)
            .map((el) => {
              const r = el.getBoundingClientRect();
              const y = r.bottom - 3;
              const top = document.elementFromPoint(r.left + r.width / 2, y);
              return {
                slot: el.getAttribute("data-starter"),
                shown: y < window.innerHeight && !!top && el.contains(top),
              };
            }),
        );
        const hidden = rows.filter((r) => !r.shown).map((r) => r.slot);
        check(
          rows.length >= 9 && hidden.length === 0,
          hidden.length
            ? `starters off the first screen: ${hidden.join(", ")}`
            : `all ${rows.length} starters on the first screen`,
        );
      }
      const base = `${OUT}/${tab.replace(":", "-")}-${device}`;
      await page.screenshot({ path: `${base}.png` });
      await page.screenshot({ path: `${base}-full.png`, fullPage: true });
      shots.push(`${base}.png`, `${base}-full.png`);
      // --live: tap the first player's points for his stat line, and check its stats add up to them. (The
      // front page shows team totals only, with no player's points to tap; matchups does it in its game.)
      if (LIVE && tab === "site:matchups") {
        // A week Yahoo scored: its lines are each player's top three stats, so the popup needs its
        // "Other stats" row to add up to Yahoo's points.
        await page.getByRole("tab", { name: "Week 15", exact: true }).locator("visible=true").first().click();
        await page.waitForTimeout(800);
        const game = page.getByRole("dialog");
        if (!(await game.isVisible())) await page.locator("section#matchups .MuiCardActionArea-root").first().click();
        await game.waitFor({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(800);
        await statsPopup(page, `site-week15-${device}`, check, shots);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(400);
      } else if (LIVE && (tab === "players" || tab === "site:players")) {
        // Desktop has a column of this week's points; a phone's list shows the column it's sorted by, so
        // there the points are tapped on the player's card.
        if (device === "desktop") await statsPopup(page, `${tab.replace(":", "-")}-${device}`, check, shots);
        await page.locator('button[aria-label^="Open "]').locator("visible=true").first().click();
        await page.waitForTimeout(800);
        await statsPopup(page, `${tab.replace(":", "-")}-card-${device}`, check, shots);
        // On desktop the card is a side panel, which Escape leaves open; a phone's card closes on Escape.
        const closePanel = page.getByRole("button", { name: "Close player" }).locator("visible=true");
        if (await closePanel.count()) await closePanel.first().click();
        else await page.keyboard.press("Escape");
        await page.waitForTimeout(400);
      } else if (LIVE && tab !== "matchups" && tab !== "home") await statsPopup(page, `${tab}-${device}`, check, shots);
      // --card="Player Name": on the Players tab, also open that player's window at its History tab.
      if (tab === "players" && CARD) {
        await page.getByText(CARD, { exact: true }).locator("visible=true").first().click();
        await page.getByRole("tab", { name: "History" }).click();
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${OUT}/card-${device}.png` });
        shots.push(`${OUT}/card-${device}.png`);
        // Its Game log: a week's points open his stat line that week, the same popup as My Team's.
        await page.getByRole("tab", { name: "Game log" }).click();
        await page
          .locator("td")
          .filter({ hasText: /^Week \d+$/ })
          .first()
          .waitFor({ timeout: 15000 })
          .catch(() => {});
        const card = page
          .locator(".MuiDrawer-root, [role=dialog]")
          .filter({ has: page.getByRole("tab", { name: "Game log" }) })
          .last();
        await statsPopup(page, `card-log-${device}`, check, shots, card);
        const close = page.getByRole("button", { name: "Close player" }).locator("visible=true");
        if (await close.count()) await close.first().click();
        else await page.keyboard.press("Escape");
        await page.waitForTimeout(400);
      }
      // Trades: the three-way offer waiting on you, its Accept dialog and the trade builder (via Counter).
      if (tab === "trades") {
        const badge = await page.locator('[aria-label*="waiting on you"]').locator("visible=true").count();
        check(badge > 0, badge ? "the nav shows a trade waiting on you" : "no trade badge in the nav");
        for (const [button, name] of [
          ["Accept", "accept"],
          ["Counter", "counter"],
        ]) {
          const b = page.getByRole("button", { name: button, exact: true }).first();
          if (!(await b.count())) continue;
          await b.click();
          await page
            .getByRole("dialog")
            .waitFor({ timeout: 5000 })
            .catch(() => {});
          await page.waitForTimeout(800);
          await page.screenshot({ path: `${OUT}/${name}-${device}.png` });
          shots.push(`${OUT}/${name}-${device}.png`);
          await page.keyboard.press("Escape");
          await page.waitForTimeout(400);
        }
      }
      // SportsBook: every kind of bet to pick from, a line filled in from the projections, and the leaderboard.
      if (tab.endsWith("sportsbook")) {
        const kinds = await page.getByRole("radiogroup", { name: "Kind of bet" }).getByRole("radio").count();
        check(kinds === 7, `${kinds} kinds of bet to pick from`);
        const board = await page.getByRole("list", { name: "SportsBook leaderboard" }).getByRole("listitem").count();
        check(board >= 2, `${board} managers on the leaderboard`);
        await page.getByRole("radio", { name: "Spread" }).click();

        const team = page.getByRole("group", { name: "Spread for" }).getByRole("button").first();
        if (await team.count()) {
          await team.click();
          const line = await page.getByRole("spinbutton", { name: /^Spread for/ }).inputValue();
          check(
            line !== "" && Math.abs(Number(line) * 2 - Math.round(Number(line) * 2)) < 1e-9,
            `spread line filled in: ${line}`,
          );
          await page.getByLabel("FAAB to bet").fill("3");
          const said = await page.getByText(/^You.re betting 3 FAAB that/).count();
          check(
            said === 1,
            said ? "the form says what each side is betting" : "no sentence saying what each side bets",
          );
        } else check(false, "no team to pick for a spread");
        await page.waitForTimeout(600); // let the chips and labels finish moving
        await page.screenshot({ path: `${OUT}/sportsbook-form-${device}.png` });
        shots.push(`${OUT}/sportsbook-form-${device}.png`);
        await page.getByRole("heading", { name: "Leaderboard" }).scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${OUT}/sportsbook-board-${device}.png` });
        shots.push(`${OUT}/sportsbook-board-${device}.png`);
      }
      // League Chat: a bet posted there can be taken from the chat (on the phone, for real).
      if (tab.endsWith("chat")) {
        const take = page.getByRole("button", { name: "Take it" }).last();
        if (await take.count()) {
          await take.scrollIntoViewIfNeeded();
          await take.click();
          const confirm = page.getByRole("button", { name: "Take the bet" });
          check(await confirm.isVisible(), "Take it asks before taking the bet");
          await page.screenshot({ path: `${OUT}/chat-bet-${device}.png` });
          shots.push(`${OUT}/chat-bet-${device}.png`);
          if (device === "phone") {
            await confirm.click();
            const took = await page
              .getByText(new RegExp(`^${AS} took it: `))
              .waitFor({ timeout: 5000 })
              .then(() => true)
              .catch(() => false);
            check(took, took ? "taking it in the chat matched the bet" : "the bet didn't show as taken");
            await page.screenshot({ path: `${OUT}/chat-bet-taken-${device}.png` });
            shots.push(`${OUT}/chat-bet-taken-${device}.png`);
          } else await page.getByRole("button", { name: "Cancel" }).click();
        } else check(false, "no Take it button on a bet in the chat");
      }
      // League Chat: an edited message's "(edited)" shows its earlier versions, and your own message can be edited.
      if (tab === "chat") {
        const mark = page.getByRole("button", { name: "Edited: see the earlier versions" }).first();
        if (await mark.count()) {
          await mark.scrollIntoViewIfNeeded();
          await mark.click();
          await page.waitForTimeout(500);
          const shown = await page.getByText("Edit history").isVisible();
          check(shown, shown ? "(edited) opens the edit history" : "(edited) didn't open the edit history");
          await page.screenshot({ path: `${OUT}/chat-edited-${device}.png` });
          shots.push(`${OUT}/chat-edited-${device}.png`);
          await page.keyboard.press("Escape");
        } else check(false, "no (edited) mark on the edited message");
        const box = page.getByRole("textbox", { name: "Message the league" });
        await box.fill(`checking edits from the ${device}`);
        await box.press("Enter");
        const mine = page.getByText(`checking edits from the ${device}`);
        await mine.waitFor({ timeout: 5000 }).catch(() => {});
        const pencil = page.getByRole("button", { name: "Edit message" }).last();
        if (await pencil.count()) {
          await pencil.click({ force: true });
          const field = page.getByRole("textbox", { name: "Edit your message" });
          await field.fill(`checking edits from the ${device}, edited`);
          await page.waitForTimeout(500);
          await page.screenshot({ path: `${OUT}/chat-editing-${device}.png` });
          shots.push(`${OUT}/chat-editing-${device}.png`);
          await field.press("Enter");
          const saved = await page
            .getByText(`checking edits from the ${device}, edited`)
            .waitFor({ timeout: 5000 })
            .then(() => true)
            .catch(() => false);
          check(saved, saved ? "editing your own message saves it" : "the edit didn't save");
        } else check(false, "no Edit button on your own message");
      }
      // League Chat: it opens on the newest message, and messages show their quick reactions.
      if (tab === "chat") {
        const info = await page.evaluate(() => {
          const items = document.querySelectorAll('[role="log"] > *');
          const last = items[items.length - 1];
          const r = last?.getBoundingClientRect();
          const scrollers = [...document.querySelectorAll("*")]
            .filter(
              (el) => el.scrollHeight > el.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowY),
            )
            .map((el) => `${el.tagName}.${[...el.classList].slice(0, 2).join(".")}`);
          return {
            bottom: r ? Math.round(r.bottom) : -1,
            height: window.innerHeight,
            scrollY: Math.round(window.scrollY),
            docH: document.documentElement.scrollHeight,
            scrollers,
          };
        });
        console.log(`chat ${device}:`, JSON.stringify(info));
        const chips = await page.locator('[role="log"] button[aria-pressed]').count();
        check(chips > 0, chips ? `${chips} quick reactions shown under messages` : "no quick reactions under messages");
        await page.locator('[role="log"] > *').last().scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}/chat-bottom-${device}.png` });
        shots.push(`${OUT}/chat-bottom-${device}.png`);
        // Typing "@" and the start of a name offers the managers it could be.
        const box = page.getByRole("textbox", { name: "Message the league" });
        await box.fill("nice one @r");
        const offered = await page.getByRole("option").allTextContents();
        check(offered.includes("Raymond"), `"@r" offers ${offered.join(", ") || "nobody"}`);
        await page.screenshot({ path: `${OUT}/chat-mention-${device}.png` });
        shots.push(`${OUT}/chat-mention-${device}.png`);
        await box.fill("");
      }
      // Matchups: open the first game; on a phone it's a sheet that a swipe down closes.
      if (tab === "matchups") {
        // On a phone the tab opens your own matchup by itself; click a game only if nothing is open.
        const sheet = page.getByRole("dialog");
        if (!(await sheet.isVisible())) await page.locator("section#matchups .MuiCardActionArea-root").first().click();
        await sheet.waitFor({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${OUT}/matchup-${device}.png` });
        shots.push(`${OUT}/matchup-${device}.png`);
        // --weather: the open matchup's rows have the weather too.
        if (WEATHER) {
          const stickers = await page.locator("[role=dialog] [data-weather-sticker]").locator("visible=true").count();
          check(stickers > 0, `weather shows in the matchup (${stickers} stickers)`);
          {
            const over = await stickerOverlaps(page);
            check(!over.length, `no weather sticker covers any words${over.length ? `: ${over.join(", ")}` : ""}`);
          }
        }
        // Every starter on the first screen of the window, with no scrolling, and every row the same height
        // whatever state his game is in (compare a run with --live to one without).
        const starters = await page.evaluate(() => {
          const paper = document.querySelector("[role=dialog] .MuiDialog-paper, .MuiDrawer-paper");
          const box = paper?.getBoundingClientRect();
          const rows = [...document.querySelectorAll("[data-matchup-starter]")].map((el) => el.getBoundingClientRect());
          const bottom = Math.min(window.innerHeight, box?.bottom ?? window.innerHeight);
          return {
            n: rows.length,
            hidden: rows.filter((r) => r.bottom > bottom + 0.5 || r.top < (box?.top ?? 0)).length,
            heights: [...new Set(rows.map((r) => Math.round(r.height)))],
          };
        });
        check(
          starters.n > 0 && starters.hidden === 0,
          starters.n
            ? `${starters.n - starters.hidden} of ${starters.n} matchup starters on the first screen`
            : "no starters in the matchup window",
        );
        check(starters.heights.length === 1, `matchup rows ${starters.heights.join(", ")}px tall`);
        if (LIVE) await statsPopup(page, `matchup-${device}`, check, shots);
        if (device === "desktop") {
          // A player in the matchup opens in the side panel, on top, with the window moved left out from under it.
          await sheet.locator('button[aria-label^="Open "]').first().click();
          const close = page.getByRole("button", { name: "Close player" });
          await close.waitFor({ timeout: 5000 }).catch(() => {});
          await page.waitForTimeout(700);
          const layout = await page.evaluate(() => {
            const btn = document.querySelector('[aria-label="Close player"]');
            const panel = btn?.closest(".MuiDrawer-paper");
            const win = document.querySelector('.MuiDialog-paper[role="dialog"]');
            if (!panel || !win) return null;
            const p = panel.getBoundingClientRect();
            const w = win.getBoundingClientRect();
            const top = document.elementFromPoint(p.left + p.width / 2, p.top + p.height / 2);
            return { onTop: panel.contains(top), clear: w.right <= p.left + 1 };
          });
          check(
            !!layout,
            layout ? "a player in the matchup opens in the side panel" : "no side panel over the matchup",
          );
          if (layout) {
            check(
              layout.onTop,
              layout.onTop ? "the panel is on top of the matchup" : "the panel is behind the matchup",
            );
            check(
              layout.clear,
              layout.clear ? "the matchup moves left, clear of the panel" : "the panel covers the matchup",
            );
          }
          await page.screenshot({ path: `${OUT}/matchup-card-${device}.png` });
          shots.push(`${OUT}/matchup-card-${device}.png`);
          if (await close.isVisible().catch(() => false)) await close.click();
          await page.waitForTimeout(300);
        }
        if (device === "phone") {
          // A finger dragging the sheet's top edge down 400px, as touch events (Playwright has no touch drag).
          await page.evaluate(async () => {
            const paper = document.querySelector('[role="dialog"]');
            const box = paper.getBoundingClientRect();
            const x = box.left + box.width / 2;
            const fire = (type, y) => {
              const t = new Touch({ identifier: 1, target: paper, clientX: x, clientY: y, pageX: x, pageY: y });
              paper.dispatchEvent(
                new TouchEvent(type, {
                  bubbles: true,
                  cancelable: true,
                  touches: type === "touchend" ? [] : [t],
                  targetTouches: type === "touchend" ? [] : [t],
                  changedTouches: [t],
                }),
              );
            };
            const top = box.top + 12;
            fire("touchstart", top);
            for (let i = 1; i <= 10; i++) {
              fire("touchmove", top + i * 40);
              await new Promise((r) => setTimeout(r, 16));
            }
            fire("touchend", top + 400);
          });
          await page.waitForTimeout(900);
          const stillOpen = await page
            .getByRole("dialog")
            .isVisible()
            .catch(() => false);
          check(
            !stillOpen,
            stillOpen ? "the matchup sheet didn't close on a swipe down" : "the matchup sheet closes on a swipe down",
          );
        }
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
      }
      // Edit profile, from the account menu: every colorway with one checked, the page in the one picked,
      // and a picture put up that then shows as the account button. Logged in, there's no Colors button.
      if (tab === "team" || tab === "site:team") {
        const scheme = await page.evaluate(() => document.documentElement.getAttribute("data-mui-color-scheme"));
        const want = COLORWAY ?? (DARK ? "dark" : "light");
        check(scheme === want, `the page is in the "${scheme}" colors${scheme === want ? "" : ` (wanted "${want}")`}`);
        check((await page.getByRole("button", { name: "Colors" }).count()) === 0, "no Colors button in the header");
        check((await page.getByText("isaiahofalt.com").count()) === 0, "no isaiahofalt.com link");
        await page.getByRole("button", { name: `Account menu for ${AS}` }).click();
        const menu = page.getByRole("menu");
        await menu.waitFor({ timeout: 5000 }).catch(() => {});
        const items = (await menu.getByRole("menuitem").allTextContents()).join(" | ");
        check(!/Log out|sounds|isaiahofalt/i.test(items), `the account menu: ${items}`);
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${OUT}/menu-${tab.replace(":", "-")}-${device}.png` });
        shots.push(`${OUT}/menu-${tab.replace(":", "-")}-${device}.png`);
        await menu.getByRole("menuitem", { name: "Edit profile" }).click();
        const dialog = page.getByRole("dialog", { name: "Edit profile" });
        await dialog.waitFor({ timeout: 5000 }).catch(() => {});
        const colors = dialog.getByRole("radiogroup", { name: "Colors" });
        const choices = await colors.getByRole("radio").count();
        const picked = await colors.locator('[aria-checked="true"]').count();
        check(choices === 7 && picked === 1, `Edit profile's Colors has ${choices} choices, ${picked} checked`);
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${OUT}/profile-${tab.replace(":", "-")}-${device}.png` });
        shots.push(`${OUT}/profile-${tab.replace(":", "-")}-${device}.png`);
        await dialog.locator('input[type="file"]').setInputFiles("public/og-image.png");
        const mine = page.locator(`button[aria-label="Account menu for ${AS}"] img[src*="/api/photos/"]`);
        const shows = await mine
          .waitFor({ timeout: 15_000 })
          .then(() => true)
          .catch(() => false);
        check(shows, shows ? "an uploaded picture shows as the account button" : "the uploaded picture didn't show");
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${OUT}/profile-picture-${tab.replace(":", "-")}-${device}.png` });
        shots.push(`${OUT}/profile-picture-${tab.replace(":", "-")}-${device}.png`);
        // Back to no picture, so the other pictures look as before.
        await dialog.getByRole("button", { name: "Remove" }).click();
        await page.waitForTimeout(800);
        // NFL team colors: not in the page's download until "NFL teams" is tapped.
        const teamsLoaded = () =>
          page.evaluate(async () => {
            const urls = performance
              .getEntriesByType("resource")
              .map((e) => e.name)
              .filter((u) => /\.js(\?|$)/.test(u));
            for (const u of urls) if ((await (await fetch(u)).text()).includes("Honolulu blue and silver")) return true;
            return false;
          });
        check(!(await teamsLoaded()), "the NFL team colors aren't downloaded until asked for");
        const saved = await page.evaluate(() => ({ ...localStorage }));
        await dialog.getByRole("button", { name: "NFL teams" }).click();
        const teams = dialog.getByRole("radiogroup", { name: "NFL team colors" });
        await teams.waitFor({ timeout: 30_000 }).catch(() => {});
        check((await teams.getByRole("radio").count()) === 32, "NFL teams opens with all 32 teams");
        await teams.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}/teams-${tab.replace(":", "-")}-${device}.png` });
        shots.push(`${OUT}/teams-${tab.replace(":", "-")}-${device}.png`);
        for (const [label, id] of TEAM_SHOTS) {
          const mode = label.endsWith("light") ? "Light" : "Dark";
          await dialog.getByRole("button", { name: mode, exact: true }).click();
          await teams.getByRole("radio", { name: label }).click();
          await page.waitForTimeout(300);
          await page.keyboard.press("Escape");
          // A reload puts it back from the browser's copy, with no download.
          await page.reload();
          await page
            .waitForFunction((want) => document.documentElement.dataset.ffTeam === want, id, { timeout: 30_000 })
            .catch(() => {});
          const on = await page.evaluate(() => document.documentElement.dataset.ffTeam);
          check(on === id, `${label} is back after a reload (${on})`);
          await page.waitForTimeout(1500);
          await page.screenshot({ path: `${OUT}/team-${id}-${tab.replace(":", "-")}-${device}.png` });
          shots.push(`${OUT}/team-${id}-${tab.replace(":", "-")}-${device}.png`);
          if (label === TEAM_SHOTS.at(-1)[0]) break;
          await page.getByRole("button", { name: `Account menu for ${AS}` }).click();
          await page.getByRole("menuitem", { name: "Edit profile" }).click();
          await dialog.waitFor({ timeout: 5000 });
          await dialog.getByRole("button", { name: "NFL teams" }).click();
          await teams.waitFor({ timeout: 30_000 });
        }
        // Back to the colors from before, for the pictures after this.
        await page.evaluate((s) => {
          localStorage.clear();
          for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
        }, saved);
        await page.reload();
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(2500);
      }
      // My Team: the best projected lineup's preview, from "Best lineup" (or "Fix" when there are lineup problems).
      // (Not with --live: every game has started, so there's no lineup left to set.)
      if (tab === "team" && !LIVE) {
        const problems = await page.locator('[data-testid="lineup-problems"]').locator("visible=true").count();
        const open = page
          .getByRole("button", { name: problems ? "Fix" : "Best lineup" })
          .locator("visible=true")
          .first();
        check(
          (await open.count()) > 0,
          problems ? "the lineup problem bar shows, with Fix" : "the Best lineup button shows",
        );
        if (await open.count()) {
          await open.click();
          await page
            .getByRole("dialog")
            .waitFor({ timeout: 5000 })
            .catch(() => {});
          await page.waitForTimeout(600);
          await page.screenshot({ path: `${OUT}/best-${device}.png` });
          shots.push(`${OUT}/best-${device}.png`);
          await page.keyboard.press("Escape");
          await page.waitForTimeout(400);
        }
      }
      // --weather: the weather is on My Team's rows, and a sticker opens the game's hourly forecast.
      if (tab === "team" && WEATHER) {
        const rows = await page.locator("[data-weather]").locator("visible=true").count();
        const stickers = page.locator("[data-weather-sticker]").locator("visible=true");
        check(rows > 0 && (await stickers.count()) > 0, `weather shows on My Team (${rows} rows)`);
        {
          const over = await stickerOverlaps(page);
          check(!over.length, `no weather sticker covers any words${over.length ? `: ${over.join(", ")}` : ""}`);
        }
        const snow = page.locator('[data-weather-sticker="snow"]').locator("visible=true");
        const open = (await snow.count()) ? snow.first() : stickers.first();
        if (await open.count()) {
          await open.click();
          const dialog = page.getByRole("dialog");
          await dialog.waitFor({ timeout: 5000 }).catch(() => {});
          await page.waitForTimeout(700);
          const hours = await dialog.locator("tbody tr").count();
          check(hours === 4, `the forecast sheet lists ${hours} hours`);
          await page.screenshot({ path: `${OUT}/weather-${device}.png` });
          shots.push(`${OUT}/weather-${device}.png`);
          // Its React button, in the corner: the reaction window shows the forecast and every reaction.
          const react = page.getByRole("button", { name: / playing in |^React to the weather for / }).last();
          check((await react.count()) > 0, "the forecast has a React button");
          if (await react.count()) {
            await react.click();
            const win = page.getByRole("dialog").filter({ has: page.getByRole("radiogroup", { name: "Reaction" }) });
            await win.waitFor({ timeout: 5000 }).catch(() => {});
            await win
              .getByRole("radio", { name: "Crying" })
              .click()
              .catch(() => {});
            await page.waitForTimeout(500);
            const radios = await win.getByRole("radio").count();
            const card = await win.locator("[data-forecast-card]").count();
            check(radios === 8 && card === 1, `the weather's reaction window has ${radios} reactions and the forecast`);
            await page.screenshot({ path: `${OUT}/weather-react-${device}.png` });
            shots.push(`${OUT}/weather-react-${device}.png`);
            await page.keyboard.press("Escape");
            await page.waitForTimeout(400);
          }
          await page.keyboard.press("Escape");
          await page.waitForTimeout(400);
        }
      }
      // --weather on Players: the pickups list has each player's game weather too.
      if (tab === "players" && WEATHER) {
        const rows = await page.locator("[data-weather-sticker]").locator("visible=true").count();
        check(rows > 0, `weather shows on Players (${rows} stickers)`);
        {
          const over = await stickerOverlaps(page);
          check(!over.length, `no weather sticker covers any words${over.length ? `: ${over.join(", ")}` : ""}`);
        }
      }
      // The league site has the weather too.
      if (tab === "site:team" && WEATHER) {
        const rows = await page.locator("[data-weather-sticker]").locator("visible=true").count();
        check(rows > 0, `weather shows on the league site's My Team (${rows} stickers)`);
      }
      // Players: tick two players to compare and open the comparison.
      if (tab === "players") {
        const pick = page.locator('button[aria-label^="Compare "]').locator("visible=true");
        await pick.nth(0).click();
        await pick.nth(0).click(); // the first one is now "Take ... out", so the next "Compare" is the second row
        await page.getByRole("button", { name: /^Compare 2$/ }).click();
        const dialog = page.getByRole("dialog");
        await dialog.waitFor({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(1200);
        const cols = await dialog.locator('[data-testid="compare-player"]').count();
        check(cols === 2, `comparison shows ${cols} players`);
        await page.screenshot({ path: `${OUT}/compare-${device}.png` });
        shots.push(`${OUT}/compare-${device}.png`);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(400);
      }
      // Suggestion Box: a suggestion typed in and the box clicked, so the text shows inside its outline.
      if (tab === "site:suggestions" || tab === "suggestions") {
        const box = page.locator("section#suggestions textarea:not([aria-hidden])").first();
        await box.click();
        await box.fill("Make the Toilet Bowl loser buy the whole league wings.\nAnd a second line, to see it wrap.");
        await page.waitForTimeout(400);
        await page
          .locator("section#suggestions .MuiCard-root")
          .first()
          .screenshot({
            path: `${OUT}/${tab.replace(":", "-")}-typed-${device}.png`,
          });
        shots.push(`${OUT}/${tab.replace(":", "-")}-typed-${device}.png`);
      }
      // Track Trades: every trade has "If this trade never happened", and its week list opens.
      if (tab === "site:tradetracker") {
        const cards = await page.locator("section#trades article").count();
        const panels = await page.getByRole("region", { name: "If this trade never happened" }).count();
        check(cards > 0 && panels === cards, `${panels} of ${cards} trades show what would have happened without them`);
        await page.screenshot({ path: `${OUT}/site-trade-list-${device}.png` });
        shots.push(`${OUT}/site-trade-list-${device}.png`);
        // A trade in the list at the top jumps down to its write-up.
        const links = page.getByRole("list", { name: "All trades" }).getByRole("link");
        const href = await links.nth(5).getAttribute("href");
        await links.nth(5).click();
        // A smooth scroll down a phone's long page takes over a second: give it up to 4.
        const landed = await page
          .waitForFunction(
            (id) => {
              const r = document.getElementById(id)?.getBoundingClientRect();
              return !!r && r.top >= 0 && r.top < window.innerHeight / 2;
            },
            decodeURIComponent(href.split("/").pop()),
            { timeout: 4000 },
          )
          .then(() => true)
          .catch(() => false);
        check(
          landed,
          landed ? "a trade in the list jumps to its write-up" : `the list link ${href} didn't scroll to it`,
        );
        const panel = page.getByRole("region", { name: "If this trade never happened" }).first();
        await panel.locator("summary").first().click();
        await panel.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        await panel.screenshot({ path: `${OUT}/site-trade-whatif-${device}.png` });
        shots.push(`${OUT}/site-trade-whatif-${device}.png`);
      }
      // The league site's Matchups: the matchup window ("what you need", the all-time record), then a
      // player's card and the comparison from it.
      if (tab === "site:matchups") {
        await page.locator("section#matchups .MuiCardActionArea-root").first().click();
        const dialog = page.getByRole("dialog");
        await dialog.waitFor({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(800);
        const series = await dialog.locator('[data-testid="series"]').count();
        check(
          series > 0,
          series ? "the matchup window shows the all-time record" : "no all-time record in the matchup window",
        );
        await page.screenshot({ path: `${OUT}/site-matchup-${device}.png` });
        shots.push(`${OUT}/site-matchup-${device}.png`);
        await dialog.locator('button[aria-label^="Open "]').first().click();
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `${OUT}/site-card-${device}.png` });
        shots.push(`${OUT}/site-card-${device}.png`);
        // Older player cards had a Compare button; take that picture only when there is one.
        const compare = page.getByRole("button", { name: "Compare" });
        if (await compare.count()) {
          await compare.click();
          await page.waitForTimeout(500);
          const box = page.getByLabel("Add a player to compare");
          await box.fill("Kelce");
          await page
            .getByRole("option")
            .first()
            .click()
            .catch(() => {});
          await page.waitForTimeout(1500);
          await page.screenshot({ path: `${OUT}/site-compare-${device}.png` });
          shots.push(`${OUT}/site-compare-${device}.png`);
        }
        for (let i = 0; i < 3; i++) {
          await page.keyboard.press("Escape");
          await page.waitForTimeout(300);
        }
      }
      // Phones: tapping a starter's slot opens the swap sheet, which lists who he can trade places with.
      // (Not with --live: every game has started, so the lineup is locked.)
      if (tab === "team" && device === "phone" && !LIVE) {
        await page.locator('button[aria-label^="Move "]').locator("visible=true").nth(1).click();
        const sheet = page.getByRole("dialog");
        await sheet.waitFor({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(600);
        const options = await sheet
          .locator(".MuiButtonBase-root:not([aria-label])")
          .count()
          .catch(() => 0);
        check(
          options > 0,
          options ? `swap sheet opens with ${options} choices` : "swap sheet didn't open or lists nobody",
        );
        await page.screenshot({ path: `${OUT}/swap-${device}.png` });
        shots.push(`${OUT}/swap-${device}.png`);
        await page.keyboard.press("Escape");
      }
    }
    results.push({
      ok: errors.length === 0,
      what: `${device}: ${errors.length ? `page errors: ${errors.join(" | ")}` : "no page errors"}`,
    });
    await context.close();
  }
  await browser.close();
  console.log(`Saved:\n  ${shots.join("\n  ")}`);
  if (consoleErrors.size) console.log(`\nConsole errors:\n  ${[...consoleErrors].join("\n  ")}`);
  console.log(`\nChecks:\n${results.map((r) => `  ${r.ok ? "PASS" : "FAIL"}  ${r.what}`).join("\n")}`);
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e.stack ?? e.message ?? e);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
