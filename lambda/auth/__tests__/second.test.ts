/**
 * @jest-environment node
 *
 * Second Season through the real request handler: its league and chat are its own, the beta is never
 * touched, and it starts and runs by itself.
 */
import seed from "../../../public/beta/seed.json";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import { currentMatchups } from "../../../src/content/matchups";
import { MANAGER_NAMES } from "../core";
import { newState } from "../../../src/lib/beta/engine";
import { route } from "../handler";
import { createMemoryStore } from "../memory";
import pool from "../../../public/beta/players.json";
import { getSecondProjections, secondTick, waiverNotes } from "../second";
import { advanceSecond, newSecondSeason } from "../../../src/lib/beta/second";
import { nightAfter } from "../../../src/lib/beta/engine";
import { eliminated, SS_FAAB_START } from "../../../src/lib/beta/rules";
import type { AuthStore } from "../core";
import { roundOf } from "../../../src/lib/beta/rules";
import { nameKey, playerKey, type LivePoints } from "../../../src/lib/live/types";
import { roastsFor } from "../../../src/lib/notify/roasts";

const mockStarted = jest.fn<Promise<Set<string>>, unknown[]>(async () => new Set());
jest.mock("../beta-games", () => ({ startedTeams: (...a: unknown[]) => mockStarted(...a) }));
let mockLive: LivePoints | null = null;
let mockSeason: unknown = null;
jest.mock("../beta-live", () => ({ getLive: async () => mockLive }));
jest.mock("../beta-profile", () => ({
  ...jest.requireActual("../beta-profile"),
  loadSeasonPoints: async () => mockSeason,
}));
const mockSent: { to: string; title: string; body?: string; sound?: string }[] = [];
jest.mock("../notify", () => ({
  ...jest.requireActual("../notify"),
  deliver: async (_: unknown, notes: { to: string; title: string; body?: string; sound?: string }[]) =>
    void mockSent.push(...notes),
}));
let mockSeeds: Record<string, number> | null = null;
/** ESPN's "clincher" mark by team: "e" is eliminated, the others have clinched something. */
let mockMarks: Record<string, string> = {};
/** ESPN's scoreboard for a playoff round: [away, home, kickoff] for each game. */
let mockBoard: [string, string, string][] | null = null;
jest.mock("../beta-news", () => ({
  ...jest.requireActual("../beta-news"),
  cached: async (_: string, load: () => Promise<unknown>) => load(),
  loadInjuries: async () => ({}),
  getJson: async (url: string) => {
    if (url.includes("/scoreboard")) {
      if (!mockBoard) throw new Error("ESPN is down");
      return {
        events: mockBoard.map(([away, home, date]) => ({
          date,
          competitions: [
            {
              date,
              competitors: [
                { homeAway: "home", team: { abbreviation: home } },
                { homeAway: "away", team: { abbreviation: away } },
              ],
            },
          ],
        })),
      };
    }
    if (!mockSeeds) throw new Error("ESPN is down");
    const entries = Object.entries(mockSeeds).map(([abbreviation, value]) => ({
      team: { abbreviation },
      stats: [
        { name: "playoffSeed", value },
        ...(mockMarks[abbreviation] ? [{ name: "clincher", value: 0, displayValue: mockMarks[abbreviation] }] : []),
      ],
    }));
    return { children: [{ standings: { entries } }] };
  },
}));

let store: AuthStore;
const cookies: Record<string, string> = {};

async function call(who: string | null, method: string, path: string, body?: unknown) {
  const res = await route(store, {
    rawPath: path,
    headers: { "content-type": "application/json", ...(who ? { cookie: cookies[who] } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    requestContext: { http: { method } },
  });
  return { status: res.statusCode, body: JSON.parse(res.body), cookies: res.cookies };
}
const ssState = async () => (await store.getSecond())!.state;
const OPEN = Date.UTC(2027, 0, 5, 20);

beforeAll(() => jest.spyOn(console, "error").mockImplementation(() => {}));
beforeEach(async () => {
  store = createMemoryStore();
  mockSent.length = 0;
  mockSeeds = null;
  mockMarks = {};
  mockBoard = null;
  mockLive = null;
  mockSeason = null;
  mockStarted.mockClear();
  await store.putBeta(newState(seed as unknown as BetaSeed, MANAGER_NAMES, 2027, Date.now()) as BetaState, 0);
  for (const manager of ["Isaiah", "Chris"]) {
    const r = await call(null, "POST", "/api/auth/signup", {
      email: `${manager.toLowerCase()}@example.com`,
      password: "a-long-test-pass",
      manager,
    });
    cookies[manager] = r.cookies![0].split(";")[0];
  }
});

test("needs a login, and only the commissioner can start it", async () => {
  expect((await call(null, "GET", "/api/ss/state")).status).toBe(401);
  expect((await call("Chris", "GET", "/api/ss/state")).body.state).toBeNull();
  expect((await call("Chris", "POST", "/api/ss/init", {})).status).toBe(403);
  const r = await call("Isaiah", "POST", "/api/ss/init", {});
  expect(r.status).toBe(200);
  expect(Object.keys(r.body.state.teams)).toHaveLength(12);
  expect((await call("Isaiah", "POST", "/api/ss/init", {})).status).toBe(400);
});

test("a claim and its bid are seen only by the manager who made it: not other managers, the commissioner, or anyone logged out", async () => {
  await call("Isaiah", "POST", "/api/ss/init", {});
  const te = (await ssState()).teams.Chris.roster.find((r) => r.slot === "TE")!;
  const want = { id: playerKey("Secret Target", "BUF"), name: "Secret Target", pos: "TE", team: "BUF" };
  const mine = await call("Chris", "POST", "/api/ss/add", { player: want, dropId: te.id, bid: 37 });
  expect(mine.status).toBe(200);
  expect(mine.body.state.claims).toEqual([expect.objectContaining({ manager: "Chris", bid: 37 })]);
  expect((await call("Chris", "GET", "/api/ss/state")).body.state.claims).toHaveLength(1);
  // Isaiah (the commissioner too): nothing about it anywhere in what he gets, from the page or from his own moves.
  for (const r of [
    await call("Isaiah", "GET", "/api/ss/state"),
    await call("Isaiah", "POST", "/api/ss/lineup", { slots: [] }),
  ]) {
    const text = JSON.stringify(r.body);
    expect(text).not.toContain("Secret Target");
    expect(text).not.toContain('"bid":37');
  }
  // Logged out: nothing at all.
  for (const path of ["/api/ss/state", "/api/beta/state"]) {
    const r = await call(null, "GET", path);
    expect(r.status).toBe(401);
    expect(JSON.stringify(r.body)).not.toContain("Secret Target");
  }
});

test("moves and chat stay out of the beta, and the first post pays $5", async () => {
  const beta = JSON.stringify(await store.getBeta());
  await call("Isaiah", "POST", "/api/ss/init", {});
  const mine = (await ssState()).teams.Chris.roster[0];
  const dropped = await call("Chris", "POST", "/api/ss/drop", { playerId: mine.id });
  expect(dropped.status).toBe(200);
  expect(dropped.body.state.teams.Chris.roster.some((r: { id: string }) => r.id === mine.id)).toBe(false);

  await call("Chris", "POST", "/api/ss/chat", { text: "only here" });
  await call("Chris", "POST", "/api/ss/chat", { text: "again" });
  expect((await call("Chris", "GET", "/api/ss/chat")).body.messages).toHaveLength(2);
  expect((await call("Chris", "GET", "/api/beta/chat")).body.messages).toHaveLength(0);
  await call("Chris", "POST", "/api/beta/chat", { text: "beta" });
  expect((await call("Chris", "GET", "/api/ss/chat")).body.messages).toHaveLength(2);
  expect((await ssState()).teams.Chris.faab).toBe(SS_FAAB_START + 5);
  expect(JSON.stringify(await store.getBeta())).toBe(beta);
  // Kickoffs come from the playoffs, not the regular season.
  expect(mockStarted.mock.calls.every((c) => c[1] === 1 && c[3] === 3)).toBe(true);
});

test("a suggestion works with Second Season off, and pays once it's on", async () => {
  expect((await call("Chris", "POST", "/api/suggestions", { text: "More roasts" })).status).toBeLessThan(300);
  await call("Isaiah", "POST", "/api/ss/init", {});
  await call("Chris", "POST", "/api/suggestions", { text: "Even more roasts" });
  expect((await ssState()).teams.Chris.faab).toBe(SS_FAAB_START + 10);
});

test("a league started without kickers and defenses gets everyone's back from Yahoo, once, and nothing else moves", async () => {
  await call("Isaiah", "POST", "/api/ss/init", {});
  const cur = (await store.getSecond())!;
  const old = structuredClone(cur.state);
  delete old.ss!.kickers;
  for (const t of Object.values(old.teams)) t.roster = t.roster.filter((r) => r.pos !== "K" && r.pos !== "DEF");
  old.teams.Chris.faab = 42;
  await store.putSecond(old, cur.version);
  await secondTick(store, Date.now());
  let s = await ssState();
  for (const [m, t] of Object.entries(s.teams)) {
    const yahoo = cur.state.teams[m].roster;
    // Each comes back where Yahoo has him, except that one on the bench with his slot open goes into it.
    const open = (pos: string) => !yahoo.some((r) => r.slot === pos);
    const where = (r: (typeof yahoo)[number]) =>
      (r.pos === "K" || r.pos === "DEF") && r.slot === "BN" && open(r.pos) && yahoo.find((y) => y.pos === r.pos) === r
        ? r.pos
        : r.slot;
    expect(new Set(t.roster.map((r) => `${r.id} ${r.slot}`))).toEqual(new Set(yahoo.map((r) => `${r.id} ${where(r)}`)));
    expect(t.roster.slice(0, old.teams[m].roster.length)).toEqual(old.teams[m].roster);
  }
  expect(s.teams.Chris.faab).toBe(42);
  expect([s.matchups, s.ss!.draw, s.ss!.keepUntil]).toEqual([old.matchups, old.ss!.draw, old.ss!.keepUntil]);

  // A kicker dropped after that stays dropped.
  const k = s.teams.Chris.roster.find((r) => r.slot === "K")!;
  expect((await call("Chris", "POST", "/api/ss/drop", { playerId: k.id })).status).toBe(200);
  await secondTick(store, Date.now());
  s = await ssState();
  expect(s.teams.Chris.roster.some((r) => r.id === k.id)).toBe(false);

  // After the cut to 7: just the one kicker and one defense, in their spots.
  const cut = structuredClone(old);
  cut.ss!.cut = true;
  for (const t of Object.values(cut.teams)) t.roster = t.roster.filter((r) => r.slot !== "BN");
  await store.putSecond(cut, (await store.getSecond())!.version);
  await secondTick(store, Date.now());
  s = await ssState();
  for (const t of Object.values(s.teams)) {
    expect(t.roster.map((r) => r.slot).sort()).toEqual(["DEF", "K", "QB", "RB", "TE", "W/R/T", "WR"]);
  }
});

test("nobody is cut before the NFL's regular season is over, even in a league started with an earlier deadline", async () => {
  const last = Date.UTC(2027, 0, 13, 6, 59); // 11:59 PM Mountain on Jan 12
  await call("Isaiah", "POST", "/api/ss/init", {});
  const cur = (await store.getSecond())!;
  expect(cur.state.ss!.keepUntil).toBe(last);

  const early = Date.UTC(2026, 11, 27, 6, 59); // 11:59 PM Mountain on Dec 26
  await store.putSecond({ ...cur.state, ss: { ...cur.state.ss!, keepUntil: early } }, cur.version);
  await secondTick(store, early + 60_000);
  const s = await ssState();
  expect(s.ss).toMatchObject({ cut: false, keepUntil: last });
  expect(s.teams).toEqual(cur.state.teams);
  expect(s.onWaivers).toEqual({});
});

test("projections are season averages, kickers and defenses included", async () => {
  await call("Isaiah", "POST", "/api/ss/init", {});
  const k = (pool as { name: string; pos: string; team: string; espn?: string }[]).find(
    (x) => x.pos === "K" && x.espn,
  )!;
  const game = (kicker: number, defense: number) => ({
    week: 1,
    players: { [nameKey(k.name)]: kicker },
    defenses: { [k.team]: defense },
  });
  mockSeason = { season: 2026, games: { a: game(8, 5), b: game(11, 10) }, weeksDone: [], updatedAt: "" };
  const { body } = await getSecondProjections(store);
  expect(body).toMatchObject({ players: { [k.espn!]: 9.5 }, defenses: { [k.team]: 7.5 } });
});

test("tools that don't fit it are refused", async () => {
  await call("Isaiah", "POST", "/api/ss/init", {});
  expect((await call("Isaiah", "POST", "/api/ss/next-season", {})).status).toBe(404);
  expect((await call("Chris", "POST", "/api/ss/set-faab", { manager: "Chris", faab: 900 })).status).toBe(403);
});

test("each player's playoff game shows as soon as ESPN lists the round, before the live file gets to it", async () => {
  await call("Isaiah", "POST", "/api/ss/init", {});
  const cur = (await store.getSecond())!;
  const teams = ["BUF", "DEN", "JAX", "PIT", "KC", "CIN", "NE", "SF", "PHI", "DET", "TB", "LAR", "GB", "SEA"];
  await store.putSecond(
    { ...cur.state, ss: { ...cur.state.ss!, field: { teams, byes: ["BUF", "SF"], final: true } } },
    cur.version,
  );
  // Before the matchups are set, ESPN lists the round as "TBD at TBD": nothing to show yet.
  mockBoard = [["TBD", "TBD", "2027-01-16T05:00Z"]];
  await call("Chris", "GET", "/api/ss/state");
  expect((await ssState()).ss!.games).toBeUndefined();
  mockBoard = [
    ["TBD", "TBD", "2027-01-16T05:00Z"],
    ["KC", "PIT", "2027-01-16T21:30Z"],
    ["WSH", "LAR", "2027-01-17T01:15Z"], // Not a playoff team: ESPN is wrong, or it's a stale page.
  ];
  const state = (await call("Chris", "GET", "/api/ss/state")).body.state as BetaState;
  expect(state.ss!.games).toEqual({
    "19": {
      PIT: { opp: "KC", home: true, start: "2027-01-16T21:30Z" },
      KC: { opp: "PIT", home: false, start: "2027-01-16T21:30Z" },
    },
  });
});

test("each manager hears about his own players' touchdowns during the round, once", async () => {
  // Notifications only go out once Week 17 is final.
  const file = { week: currentMatchups.week, status: currentMatchups.status };
  Object.assign(currentMatchups, { week: 17, status: "final" });
  try {
    await touchdownNotes();
  } finally {
    Object.assign(currentMatchups, file);
  }
});

async function touchdownNotes() {
  const now = Math.max(Date.now(), OPEN);
  await call("Isaiah", "POST", "/api/ss/init", {});
  mockLive = null;
  await secondTick(store, now); // Week 17 is final: everyone's final Yahoo roster comes in
  mockSent.length = 0;
  const s = await ssState();
  const p = s.teams.Chris.roster.find((r) => r.pos !== "DEF")!;
  const round = (players: LivePoints["players"]): LivePoints => ({
    source: "ESPN",
    season: s.season,
    seasonType: 3,
    week: roundOf(s.week)!.espn!,
    updatedAt: new Date(now).toISOString(),
    games: { [p.team]: { state: "in", detail: "Q1 9:00", start: new Date(now - 600_000).toISOString() } },
    players,
    defenses: {},
  });
  const td = { [playerKey(p.name, p.team)]: { name: p.name, team: p.team, points: 9.5, line: "1 Rush TD" } };
  const touchdowns = () => mockSent.filter((n) => n.title.startsWith("Touchdown!"));

  // The score against this round's opponent comes with it, and the same roasts as the league site.
  mockLive = round({});
  await secondTick(store, now + 120_000); // the first look only records what already happened
  mockLive = round(td);
  await secondTick(store, now + 180_000);
  await secondTick(store, now + 240_000);
  const after = await ssState();
  const game = after.matchups[String(after.week)].find((g) => g.includes("Chris"))!;
  const opp = game[0] === "Chris" ? game[1] : game[0];
  const mine = p.slot !== "BN" && p.slot !== "IR" ? 9.5 : 0;
  const score = mine ? `Up 9.50\u20130.00 on ${opp}.` : `Tied with ${opp} at 0.00.`;
  expect(touchdowns()).toHaveLength(1);
  const [note] = touchdowns();
  const body = note.body ?? "";
  expect(note).toEqual(
    expect.objectContaining({
      to: "Chris",
      title: `Touchdown! ${p.name}`,
      url: expect.stringMatching(/^\/ss\.html#matchups\/chris-vs-[a-z]+\/td\/.+\/1\/6$/),
    }),
  );
  expect(body.startsWith(`Rushing touchdown, 9.50 points. ${score}`)).toBe(true);
  if (mine) expect(roastsFor(opp, "them", mine, "Chris").some((r) => body.endsWith(r))).toBe(true);
  // The team it was scored on doesn't hear about it.
  expect(mockSent.filter((n) => n.title.includes("against you"))).toEqual([]);
}

test("nothing is sent before Week 17 is final", async () => {
  await call("Isaiah", "POST", "/api/ss/init", {});
  await call("Isaiah", "POST", "/api/ss/chat", { text: "@Chris you're done" });
  const s = await ssState();
  const p = s.teams.Chris.roster.find((r) => r.pos !== "DEF")!;
  const live = (players: LivePoints["players"]): LivePoints => ({
    source: "ESPN",
    season: s.season,
    seasonType: 3,
    week: roundOf(s.week)!.espn!,
    updatedAt: new Date().toISOString(),
    games: { [p.team]: { state: "in", detail: "Q1 9:00", start: new Date(Date.now() - 600_000).toISOString() } },
    players,
    defenses: {},
  });
  mockLive = live({});
  await secondTick(store, Date.now() + 60_000);
  mockLive = live({ [playerKey(p.name, p.team)]: { name: p.name, team: p.team, points: 9.5, line: "1 Rush TD" } });
  await secondTick(store, Date.now() + 120_000);
  expect(mockSent).toEqual([]);
});

describe("on its own", () => {
  const file = { week: currentMatchups.week, status: currentMatchups.status };
  afterEach(() => void Object.assign(currentMatchups, file));

  test("nothing starts before Week 17 is final", async () => {
    await secondTick(store, OPEN);
    Object.assign(currentMatchups, { week: 17, status: "final" });
    await secondTick(store, Date.UTC(2027, 0, 5, 1));
    expect(await store.getSecond()).toBeNull();
  });

  test("the league carries on with the final Yahoo rosters once, tells everyone, cuts teams and sends one nudge", async () => {
    await call("Isaiah", "POST", "/api/ss/init", {});
    const first = await ssState();
    expect(first.ss!.rolled).toBeUndefined();
    // Before Week 17 is final: Chris drops a player and swaps his pick, and earns FAAB in the chat.
    const [gone, up] = first.teams.Chris.roster.filter((r) => r.slot === "BN" && r.pos === "WR");
    const down = first.teams.Chris.roster.find((r) => r.slot === "WR")!;
    await call("Chris", "POST", "/api/ss/drop", { playerId: gone.id });
    const slots = (await ssState()).teams.Chris.roster.map((r) => ({
      id: r.id,
      slot: r.id === up.id ? "WR" : r.id === down.id ? "BN" : r.slot,
    }));
    expect((await call("Chris", "POST", "/api/ss/lineup", { slots })).status).toBe(200);
    await call("Chris", "POST", "/api/ss/chat", { text: "still here" });
    // Claims are open from the start (everyone is on waivers), and they stay when the rosters roll over.
    const te = first.teams.Chris.roster.find((r) => r.slot === "TE")!;
    const want = { id: playerKey("Nobody Had", "BUF"), name: "Nobody Had", pos: "TE", team: "BUF" };
    expect((await call("Chris", "POST", "/api/ss/add", { player: want, dropId: te.id, bid: 6 })).status).toBe(200);
    const before = await ssState();
    mockSent.length = 0;
    Object.assign(currentMatchups, { week: 17, status: "final" });
    await secondTick(store, OPEN);
    const rolled = await ssState();
    expect(rolled.ss).toMatchObject({ rolled: true, cut: false, draw: before.ss!.draw, earned: before.ss!.earned });
    expect(rolled.matchups).toEqual(before.matchups);
    expect(rolled.teams.Chris.faab).toBe(before.teams.Chris.faab);
    // Every Yahoo player is back, the dropped one on the bench, and his pick stands.
    for (const [m, t] of Object.entries(rolled.teams))
      expect(t.roster.map((r) => r.id).sort()).toEqual(first.teams[m].roster.map((r) => r.id).sort());
    const slot = (id: string) => rolled.teams.Chris.roster.find((r) => r.id === id)!.slot;
    expect([slot(up.id), slot(down.id), slot(gone.id)]).toEqual(["WR", "BN", "BN"]);
    expect(rolled.onWaivers).toEqual({});
    expect(rolled.claims).toEqual([expect.objectContaining({ manager: "Chris", player: want, dropId: te.id, bid: 6 })]);
    expect(mockSent).toHaveLength(12);
    expect(mockSent[0].body).toMatch(/by Tuesday, Jan 12 at 11:59 PM Mountain/);
    await secondTick(store, OPEN + 60_000);
    expect(mockSent).toHaveLength(12);

    // The field is set once the NFL's regular season is over, before anyone is cut.
    mockSeeds = Object.fromEntries(["BUF", "DEN", "JAX", "PIT", "KC", "CIN", "NE"].map((t, i) => [t, i + 1]));
    Object.assign(
      mockSeeds,
      Object.fromEntries(["SF", "PHI", "DET", "TB", "LAR", "GB", "SEA"].map((t, i) => [t, i + 1])),
    );
    await secondTick(store, Date.UTC(2027, 0, 10, 20));
    expect((await ssState()).ss!.field!.final).toBe(false);
    await secondTick(store, Date.UTC(2027, 0, 11, 9)); // 2 AM Mountain
    expect((await ssState()).ss!.field).toMatchObject({ final: true, byes: ["BUF", "SF"] });
    expect((await ssState()).ss!.cut).toBe(false);

    // Keep-7 picks lock at 11:59 PM Mountain on Tuesday, two days after the last game.
    await secondTick(store, Date.UTC(2027, 0, 13, 6)); // 11 PM Mountain
    expect((await ssState()).ss!.cut).toBe(false);
    await secondTick(store, Date.UTC(2027, 0, 13, 8));
    expect(Object.values((await ssState()).teams).every((t) => t.roster.length === 7)).toBe(true);

    // Everyone hears the waivers are open, and when they clear (Thursday night, not the usual Tuesday).
    expect(mockSent.slice(12).map((n) => n.title)).toEqual(Array(12).fill("Every NFL player is on waivers 📋"));
    expect(mockSent[12].body).toContain("Thursday, Jan 14 at 11:59 PM Mountain");
    expect((await ssState()).weekly).toMatchObject({ all: true });

    // Who has players that won't score: once, in the daytime.
    expect(mockSent).toHaveLength(24);
    await secondTick(store, Date.UTC(2027, 0, 13, 18));
    const nudged = mockSent.length;
    expect(nudged).toBeGreaterThan(24);
    await secondTick(store, Date.UTC(2027, 0, 13, 19));
    expect(mockSent).toHaveLength(nudged);
  });
});

test("teams ESPN marks as out are eliminated before the regular season ends", async () => {
  const afc = ["BUF", "DEN", "JAX", "PIT", "KC", "CIN", "NE", "CLE"];
  const nfc = ["SF", "CHI", "NYG", "CAR", "DET", "MIN", "GB", "DAL", "PHI", "WSH"];
  mockSeeds = Object.fromEntries([afc, nfc].flatMap((conf) => conf.map((t, i) => [t, i + 1])));
  mockMarks = { DAL: "e", PHI: "e", SF: "z" };
  await call("Isaiah", "POST", "/api/ss/init", {});
  const now = Date.UTC(2026, 11, 23, 23);
  await secondTick(store, now);
  let s = await ssState();
  expect(s.ss!.field).toMatchObject({ final: false, out: ["DAL", "PHI"] });
  // Out: marked. Clinched, or outside the top 7 but still alive: not.
  expect(["DAL", "PHI", "SF", "WAS", "CLE"].filter((team) => eliminated(s, { team }))).toEqual(["DAL", "PHI"]);

  // The next team to go is picked up by itself.
  mockMarks = { ...mockMarks, WSH: "e" };
  await secondTick(store, now + 60_000);
  s = await ssState();
  expect(eliminated(s, { team: "WAS" })).toBe(true);
  expect(eliminated(s, { team: "CLE" })).toBe(false);
});

describe("the waiver alert after the cut", () => {
  const CUT = nightAfter(Date.UTC(2027, 0, 12, 19), 0);
  const HOUR = 3_600_000;
  const rb = (n: string, team: string) => ({ id: playerKey(n, team), name: n, pos: "RB" as const, team, slot: "RB" });
  const cut = () =>
    advanceSecond(
      newSecondSeason(
        [
          { manager: "Al", wins: 1, roster: [rb("Al One", "KC"), { ...rb("Al Two", "KC"), slot: "BN" }] },
          { manager: "Bo", wins: 2, roster: [rb("Bo One", "SF")] },
        ],
        2026,
        Date.UTC(2027, 0, 5, 20),
        true,
      ),
      CUT + 1,
      null,
      undefined,
      null,
      { field: { teams: ["KC", "SF"], byes: [], final: true } },
    );

  test("tells everyone when the waivers open, then again on the day they clear, and not after", () => {
    let s = cut();
    const opened = waiverNotes(s, CUT + 1)!;
    expect(opened.notes.map((n) => n.to).sort()).toEqual(["Al", "Bo"]);
    expect(opened.notes[0].body).toContain("Thursday, Jan 14 at 11:59 PM Mountain");
    s = { ...s, ss: { ...s.ss!, waiverNotes: opened.sent } };
    // Wednesday: nothing new.
    expect(waiverNotes(s, CUT + 12 * HOUR)).toBeNull();
    // Thursday, 9 AM Mountain on: the reminder.
    const thursday9am = nightAfter(CUT, 2) - 15 * HOUR + 60_000;
    expect(waiverNotes(s, thursday9am - 2 * HOUR)).toBeNull();
    const reminder = waiverNotes(s, thursday9am)!;
    expect(reminder.notes[0].title).toMatch(/clear tonight/);
    s = { ...s, ss: { ...s.ss!, waiverNotes: reminder.sent } };
    expect(waiverNotes(s, thursday9am + HOUR)).toBeNull();
    // Once they've cleared, never.
    expect(waiverNotes({ ...s, ss: { ...s.ss!, waiverNotes: 0 } }, nightAfter(CUT, 2) + 1)).toBeNull();
  });
});
