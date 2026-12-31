/**
 * @jest-environment node
 *
 * The league site's notifications: who gets them, what they say, and that nothing is said twice.
 */
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from "node:crypto";
import type { LivePoints } from "../../../src/lib/live/types";
import type { WeekMatchups } from "../../../src/lib/matchups/types";
import { ROASTS, roastsFor, TD_ROASTS } from "../../../src/lib/notify/roasts";
import { VS } from "../../../src/lib/notify/rivalries";
import { resultAlert, touchdownAlerts } from "../../../src/lib/notify/alerts";
import { BLUNDER_ROASTS, blunderRoast } from "../../../src/lib/notify/blunder-roasts";
import type { AuthStore } from "../core";
import { leagueAlerts } from "../league";
import { createMemoryStore } from "../memory";
import { pushKey, subscribe } from "../notify";
import { MOMENT_ROASTS } from "../../../src/lib/notify/moment-roasts";

let live: LivePoints | null = null;
let mockRecapWeek = 14;
function mockTeams() {
  return Object.entries({ Isaiah: 118.04, Daniel: 113.74, Zachary: 100, lanny: 101, Matthew: 90 }).map(
    ([manager, points]) => ({ manager, points, projected: 0, players: [] }),
  );
}
jest.mock("../../../src/content/recaps", () => ({
  get RECAP_WEEK() {
    return mockRecapWeek;
  },
}));
jest.mock("../../../src/content/weekly", () => ({
  get weeklyData() {
    return [15, 14].map((week) => ({
      week,
      matchups: [
        ["Isaiah", "Daniel"],
        ["lanny", "Zachary"],
      ],
      teams: mockTeams(),
    }));
  },
}));
jest.mock("../beta-live", () => ({ getLive: async () => live }));
let mockInjuries: Record<string, { status: string; detail: string; comment: string }> = {};
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => mockInjuries }));
jest.mock("../beta-profile", () => ({ ...jest.requireActual("../beta-profile"), loadSeasonPoints: async () => null }));
jest.mock("../../../src/content/matchups", () => ({
  currentMatchups: jest.requireActual("../../../src/content/matchups/week-15.json"),
}));

const NOW = Date.parse("2026-12-20T21:00:00Z");
let store: AuthStore;
let sent: { to: string; title: string; body: string; url: string; sound?: string }[];
const phones: Record<string, { ecdh: ReturnType<typeof createECDH>; auth: Buffer }> = {};

/** Opens a message the way a phone does (RFC 8291). */
function open(to: string, body: Uint8Array) {
  const b = Buffer.from(body);
  const [salt, theirs, data] = [b.subarray(0, 16), b.subarray(21, 21 + b[20]), b.subarray(21 + b[20])];
  const { ecdh, auth } = phones[to];
  const hk = (s: Buffer, k: Buffer, info: Buffer, n: number) => Buffer.from(hkdfSync("sha256", k, s, info, n));
  const ikm = hk(
    auth,
    ecdh.computeSecret(theirs),
    Buffer.concat([Buffer.from("WebPush: info\0"), ecdh.getPublicKey(), theirs]),
    32,
  );
  const d = createDecipheriv(
    "aes-128-gcm",
    hk(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
    hk(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12),
  );
  d.setAuthTag(data.subarray(-16));
  const text = Buffer.concat([d.update(data.subarray(0, -16)), d.final()]);
  return JSON.parse(text.subarray(0, -1).toString());
}

async function join(manager: string) {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const auth = randomBytes(16);
  phones[manager] = { ecdh, auth };
  await pushKey(store);
  return subscribe(store, manager, {
    endpoint: `https://push.example.com/${manager}`,
    p256dh: ecdh.getPublicKey().toString("base64url"),
    auth: auth.toString("base64url"),
  });
}

const entry = (name: string, team: string, line: string, points = 10): LivePoints["players"][string] => ({
  name,
  team,
  points,
  line,
});
function game(
  players: Record<string, ReturnType<typeof entry>>,
  defenses: LivePoints["defenses"] = {},
  start = "2026-12-20T18:00:00Z",
): LivePoints {
  const g = { state: "in" as const, detail: "Q2 4:12", start };
  return {
    source: "ESPN",
    season: 2026,
    seasonType: 2,
    week: 15,
    updatedAt: "",
    games: { SF: g, LAC: g, GB: g, CAR: g, NYJ: g },
    players,
    defenses,
  };
}

beforeEach(async () => {
  live = null;
  mockRecapWeek = 14;
  sent = [];
  store = createMemoryStore();
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const to = String(url).split("/").at(-1)!;
    // Signed the way push services check it (RFC 8292).
    const [, head, claims, signature, k] = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(
      (init.headers as Record<string, string>).authorization,
    )!;
    const raw = Buffer.from(k, "base64url");
    const key = createPublicKey({
      key: {
        kty: "EC",
        crv: "P-256",
        x: raw.subarray(1, 33).toString("base64url"),
        y: raw.subarray(33).toString("base64url"),
      },
      format: "jwk",
    });
    expect(
      verify(
        "sha256",
        Buffer.from(`${head}.${claims}`),
        { key, dsaEncoding: "ieee-p1363" },
        Buffer.from(signature, "base64url"),
      ),
    ).toBe(true);
    expect(JSON.parse(Buffer.from(claims, "base64url").toString()).aud).toBe("https://push.example.com");
    sent.push({ to, ...open(to, init.body as Uint8Array) });
    return { status: 201 };
  }) as unknown as typeof fetch;
  for (const m of ["Isaiah", "Daniel", "Andrew"]) expect((await join(m)).body).toEqual({ on: true, sent: 201 });
  // Each phone gets a test as soon as it's turned on.
  expect(sent.map((s) => [s.to, s.title, s.sound])).toEqual(
    ["Isaiah", "Daniel", "Andrew"].map((m) => [m, "Notifications are on 🏈", "touchdown"]),
  );
  sent = [];
});

describe("touchdown and recap alerts", () => {
  it("tells a manager about his own players' touchdowns once, the bench too", async () => {
    live = game({ "george kittle|SF": entry("George Kittle", "SF", "20 Rec Yds, 1 Rec TD") });
    await leagueAlerts(store, NOW);
    expect(sent).toEqual([]); // the first look only records what already happened

    live = game(
      {
        // His second went 64 yards (LiveEntry.long).
        "george kittle|SF": { ...entry("George Kittle", "SF", "90 Rec Yds, 2 Rec TD", 21.5), long: { td: [64] } },
        "braelon allen|NYJ": entry("Braelon Allen", "NYJ", "50 Rush Yds, 1 Rush TD", 12),
        "nobody special|SF": entry("Nobody Special", "SF", "1 Rec TD"),
      },
      { LAC: entry("LAC", "LAC", "2 Sack, 1 TD, 14 Pts Allow, 200 Yds Allow", 14) },
    );
    await leagueAlerts(store, NOW);
    // The clip is for starters: Allen's on the bench, so his has the plain sound. A 50+ yard one has its own.
    // Daniel doesn't hear about Isaiah's scoring on him: only his mistakes.
    expect(sent.map((s) => [s.to, s.title, s.url, s.sound]).sort()).toEqual([
      [
        "Isaiah",
        "64-yard touchdown! George Kittle",
        "/#matchups/isaiah-vs-daniel/td/george%20kittle%7CSF/2/6",
        "bigTd",
      ],
      ["Isaiah", "Touchdown! Braelon Allen", "/#matchups/isaiah-vs-daniel/td/braelon%20allen%7CNYJ/1/6", undefined],
      ["Isaiah", "Touchdown! Chargers", "/#matchups/isaiah-vs-daniel/td/DEF%7CLAC/1/6", "touchdown"],
    ]);
    const says = (name: string) => sent.find((s) => s.to === "Isaiah" && s.title.endsWith(name))!.body;
    expect(says("Kittle")).toMatch(
      /^Touchdown catch, 21\.50 points\. (Up|Down) \d+\.\d\d\u2013\d+\.\d\d (on|to) Daniel\. ./,
    );
    expect(says("Allen")).toMatch(/^Rushing touchdown \(on your bench\), 12\.00 points\. /);
    sent = [];
    await leagueAlerts(store, NOW);
    expect(sent).toEqual([]);
  });

  it("tells his manager a record's close, then everyone when it falls, once each", async () => {
    // As it was before Week 15 was final, when the live points still counted.
    const week = jest.requireMock("../../../src/content/matchups") as { currentMatchups: WeekMatchups };
    const final = week.currentMatchups;
    week.currentMatchups = {
      ...final,
      status: "upcoming",
      matchups: final.matchups.map((m) => ({
        ...m,
        teams: m.teams.map((t) => ({
          ...t,
          players: t.players.map((p) => ({ ...p, points: undefined, line: undefined })),
        })) as typeof m.teams,
      })),
    };
    try {
      const kittle = (points: number) =>
        game({ "george kittle|SF": entry("George Kittle", "SF", "150 Rec Yds", points) });
      const records = () => sent.filter((s) => /record/.test(s.title));
      live = kittle(20);
      await leagueAlerts(store, NOW);
      live = kittle(36);
      await leagueAlerts(store, NOW);
      await leagueAlerts(store, NOW);
      expect(records().map((s) => [s.to, s.title, s.url])).toEqual([
        ["Isaiah", "Close to a record: George Kittle", "/#history"],
      ]);
      sent = [];
      live = kittle(39.4);
      await leagueAlerts(store, NOW);
      await leagueAlerts(store, NOW);
      expect(
        records()
          .map((s) => [s.to, s.title])
          .sort(),
      ).toEqual(["Andrew", "Daniel", "Isaiah"].map((m) => [m, "New league record! George Kittle"]));
      expect(records()[0].body).toBe(
        "Isaiah's George Kittle has 39.40, the best week by a TE in league history. It was 39.35, Kyle Pitts Sr. (Jonathan), 2025.",
      );
    } finally {
      week.currentMatchups = final;
    }
  });

  it("tells both managers about a starter's mistake, with the right sound and a roast each", async () => {
    live = game({ "george kittle|SF": entry("George Kittle", "SF", "20 Rec Yds") });
    live.games.SEA = live.games.SF;
    await leagueAlerts(store, NOW);
    expect(sent).toEqual([]); // the first look only records what already happened

    live = game({
      "george kittle|SF": entry("George Kittle", "SF", "20 Rec Yds, 1 Fum Lost", 0),
      "sam darnold|SEA": entry("Sam Darnold", "SEA", "180 Pass Yds, 1 Int", 6.2),
      // A defense's interception is a good thing for it.
      "nobody|GB": entry("Nobody", "GB", "1 Fum Lost"),
    });
    live.games.SEA = live.games.SF;
    await leagueAlerts(store, NOW);
    expect(sent.map((s) => [s.to, s.title, s.url, s.sound]).sort()).toEqual([
      [
        "Daniel",
        "Fumble! Isaiah's George Kittle",
        "/#matchups/daniel-vs-isaiah/bad/george%20kittle%7CSF/fumble/1",
        "fumble",
      ],
      ["Daniel", "Interception! Sam Darnold", "/#matchups/daniel-vs-isaiah/bad/sam%20darnold%7CSEA/int/1", "int"],
      ["Isaiah", "Fumble! George Kittle", "/#matchups/isaiah-vs-daniel/bad/george%20kittle%7CSF/fumble/1", "fumble"],
      [
        "Isaiah",
        "Interception! Daniel's Sam Darnold",
        "/#matchups/isaiah-vs-daniel/bad/sam%20darnold%7CSEA/int/1",
        "int",
      ],
    ]);
    const body = (to: string, title: string) => sent.find((s) => s.to === to && s.title === title)!.body;
    expect(body("Isaiah", "Fumble! George Kittle")).toMatch(
      /^Lost a fumble, \u22122 points\. (Up|Down) [\d.]+\u2013[\d.]+ (on|to) Daniel\. ./,
    );
    expect(body("Isaiah", "Interception! Daniel's Sam Darnold")).toMatch(
      /^Threw an interception, \u22121 point for Daniel\. You're (up|down) [\d.]+\u2013[\d.]+\. ./,
    );
    sent = [];
    await leagueAlerts(store, NOW);
    expect(sent).toEqual([]);
  });

  it("has mistake roasts for every manager, both sides and every margin", () => {
    for (const side of ["them", "you"] as const)
      for (const tier of ["close", "behind", "blowout"] as const)
        for (const m of [
          "Matthew",
          "Ethan",
          "Andrew",
          "Nicholas",
          "Isaiah",
          "Raymond",
          "Noah",
          "Zachary",
          "Daniel",
          "Chris",
          "Jonathan",
          "lanny",
        ])
          expect(BLUNDER_ROASTS[side][tier][m]?.length).toBeGreaterThanOrEqual(4);
    // Harsher the further behind: the same moment gets a blowout line in a blowout.
    expect(BLUNDER_ROASTS.them.blowout.Andrew).toContain(blunderRoast("Andrew", "them", "Daniel", 45, "x"));
    expect(BLUNDER_ROASTS.you.close.Andrew).toContain(blunderRoast("Andrew", "you", "Daniel", -20, "x"));
  });

  it("says nothing about a scoring change long after the game", async () => {
    live = game({});
    await leagueAlerts(store, NOW);
    live = game({ "george kittle|SF": entry("George Kittle", "SF", "1 Rec TD") });
    live.games.SF.state = "post";
    await leagueAlerts(store, NOW + 2 * 24 * 3600_000);
    expect(sent).toEqual([]);
  });

  it("tells everyone about his own players: playoff teams too, and a team with a bye without a score", async () => {
    await join("Zachary");
    sent = [];
    live = game({});
    live.games.BUF = live.games.SF;
    await leagueAlerts(store, NOW);
    live = game({
      // Zachary's (in the playoffs, against lanny), and Andrew's (on a bye in Week 15).
      "james cook|BUF": entry("James Cook III", "BUF", "1 Rush TD"),
      "breece hall|NYJ": entry("Breece Hall", "NYJ", "1 Rush TD", 8),
    });
    live.games.BUF = live.games.SF;
    await leagueAlerts(store, NOW);
    expect(sent.map((s) => [s.to, s.title]).sort()).toEqual([
      ["Andrew", "Touchdown! Breece Hall"],
      ["Zachary", "Touchdown! James Cook III"],
    ]);
    expect(sent.find((s) => s.to === "Andrew")!.body).toBe("Rushing touchdown, 8.00 points.");
    expect(sent.find((s) => s.to === "Zachary")!.body).toMatch(/(Up|Down) [\d.]+\u2013[\d.]+ (on|to) lanny\. /);
  });

  it("tells a manager when one of his starters is ruled Out before his game, once", async () => {
    const week = jest.requireMock("../../../src/content/matchups").currentMatchups;
    week.status = "live";
    try {
      mockInjuries = {};
      await leagueAlerts(store, NOW); // the first look only records who's already out
      mockInjuries = { "geno smith": { status: "Out", detail: "Knee", comment: "" } };
      await leagueAlerts(store, NOW);
      expect(sent.map((s) => [s.to, s.title, s.url, s.sound])).toEqual([
        ["Isaiah", "Geno Smith is out", "/?fx=out#matchups/isaiah-vs-daniel", "out"],
      ]);
      expect(sent[0].body).toMatch(/^He's in your starting lineup\. ./);
      sent = [];
      await leagueAlerts(store, NOW);
      expect(sent).toEqual([]);
    } finally {
      week.status = "final";
      mockInjuries = {};
    }
  });

  it("tells a manager when a Questionable starter is cleared, and when a player comes off IR, once each", async () => {
    const week = jest.requireMock("../../../src/content/matchups").currentMatchups;
    week.status = "live";
    const report = (geno: string, rj: string, sam: string) => ({
      "geno smith": { status: geno, detail: "Knee", comment: "" },
      "rj harvey": { status: rj, detail: "Ankle", comment: "" },
      "sam darnold": { status: sam, detail: "Back", comment: "" },
    });
    try {
      mockInjuries = report("Questionable", "Injured Reserve", "Doubtful");
      await leagueAlerts(store, NOW); // the first look only records where everyone stands
      expect(sent).toEqual([]);
      // Geno's cleared (Active), RJ Harvey's off IR on Isaiah's bench (listed Questionable), and Darnold's off the
      // report entirely.
      mockInjuries = report("Active", "Questionable", "Active");
      delete mockInjuries["sam darnold"];
      await leagueAlerts(store, NOW);
      expect(sent.map((s) => [s.to, s.title, s.url, s.sound])).toEqual([
        ["Isaiah", "Geno Smith is good to go", "/#matchups/isaiah-vs-daniel", "cleared"],
        ["Daniel", "Sam Darnold is good to go", "/#matchups/daniel-vs-isaiah", "cleared"],
        ["Isaiah", "RJ Harvey is off IR", "/#matchups/isaiah-vs-daniel", "activated"],
      ]);
      expect(sent[0].body).toMatch(/^He's cleared to play, and he's in your starting lineup\. ./);
      expect(MOMENT_ROASTS.moments.cleared.Isaiah.some((r) => sent[0].body.endsWith(r))).toBe(true);
      expect(sent[2].body).toMatch(/^He's back\. ./);
      expect(MOMENT_ROASTS.moments.activated.Isaiah.some((r) => sent[2].body.endsWith(r))).toBe(true);
      sent = [];
      await leagueAlerts(store, NOW);
      expect(sent).toEqual([]);
      // Questionable to Out is the Out alert, not a cleared one.
      mockInjuries = report("Questionable", "Active", "Active");
      await leagueAlerts(store, NOW);
      mockInjuries = report("Out", "Active", "Active");
      await leagueAlerts(store, NOW);
      expect(sent.map((s) => [s.to, s.title, s.sound])).toEqual([["Isaiah", "Geno Smith is out", "out"]]);
    } finally {
      week.status = "final";
      mockInjuries = {};
    }
  });

  it("says nothing about a cleared starter once his game has started", async () => {
    const week = jest.requireMock("../../../src/content/matchups").currentMatchups;
    week.status = "live";
    try {
      mockInjuries = { "geno smith": { status: "Questionable", detail: "Knee", comment: "" } };
      await leagueAlerts(store, NOW);
      live = game({});
      mockInjuries = {};
      await leagueAlerts(store, NOW);
      expect(sent.filter((s) => s.sound === "cleared")).toEqual([]);
    } finally {
      week.status = "final";
      mockInjuries = {};
    }
  });

  it("sends everyone's result once, when a new recap goes live, and opens the recap (the top score: the matchup)", async () => {
    for (const m of ["Zachary", "Matthew"]) await join(m);
    sent = [];
    await leagueAlerts(store, NOW); // Week 14's was already up when this was turned on
    expect(sent).toEqual([]);
    mockRecapWeek = 15;
    await leagueAlerts(store, NOW);
    await leagueAlerts(store, NOW);
    const by = Object.fromEntries(sent.map((s) => [s.to, s]));
    expect(sent.map((s) => s.to).sort()).toEqual(["Daniel", "Isaiah", "Matthew", "Zachary"]);
    // The best score opens that week's matchup, where it takes over his starters (MatchupTakeover.tsx); the worst
    // was a bye (Matthew), so his opens the recap like the rest.
    expect(Object.fromEntries(sent.map((s) => [s.to, s.url]))).toEqual({
      Isaiah: "/?fx=high#matchups/isaiah-vs-daniel/w15",
      Daniel: "/?recap=15",
      Zachary: "/?recap=15",
      Matthew: "/?recap=15",
    });
    expect(by.Daniel.title).toBe("Week 15 final: 113.74 to 118.04");
    expect(by.Daniel.body).toMatch(
      /^Uh Oh, time to work on that 40 time, the toilet bowl awaits, you lost to Isaiah by 4\.30\. ./,
    );
    expect(ROASTS.Daniel.you.some((r) => by.Daniel.body.endsWith(r))).toBe(true);
    // The week's top score says so, with its own roast (moment-roasts.ts) in place of the result's.
    expect(by.Isaiah.body).toMatch(/^Phew! Close one! You beat Daniel by 4\.30\. (Top score|Best of the week)\. ./);
    expect(MOMENT_ROASTS.moments.high.Isaiah.some((r) => by.Isaiah.body.endsWith(r))).toBe(true);
    // A playoff loser isn't headed for the Toilet Bowl.
    expect(by.Zachary.body).toMatch(/^Uh Oh, time to work on that 40 time, you lost to lanny by 1\.00\. ./);
    // While the site is open, a win and a loss each have their own sound, and so do the week's best and
    // worst scores (a bye's own is the plain one).
    expect([by.Isaiah.sound, by.Daniel.sound, by.Zachary.sound, by.Matthew.sound]).toEqual([
      "high",
      "loss",
      "loss",
      "low",
    ]);
    expect(by.Matthew.title).toBe("Week 15: you scored 90.00");
    expect(by.Matthew.body).toMatch(
      /^Bye week, and the 5th-best score of the week\. Good week to have off\. Your recap is up\. ./,
    );
    expect(MOMENT_ROASTS.moments.bye.Matthew.some((r) => by.Matthew.body.endsWith(r))).toBe(true);
  });

  it("roasts whoever's behind: the opponent if you're winning, you if you're losing", () => {
    const team = (manager: string, points: number) => ({
      manager,
      points,
      record: "",
      rank: 1,
      logoUrl: null,
      projected: 0,
      players: [
        { slot: "TE", name: "George Kittle", position: "TE", nflTeam: "SF", projected: 0, game: "", imageUrl: null },
      ],
    });
    const now = game({ "george kittle|SF": entry("George Kittle", "SF", "1 Rec TD") });
    const say = (mine: number, theirs: number) =>
      touchdownAlerts(
        team("Isaiah", mine),
        team("Daniel", theirs),
        {},
        { "george kittle|SF": [0, 0, 1, 0, 0] },
        now,
        NOW,
      )[0].body;
    expect(TD_ROASTS.behind.Daniel.them.some((r) => say(90, 80).endsWith(r))).toBe(true);
    expect(TD_ROASTS.behind.Isaiah.you.some((r) => say(80, 90).endsWith(r))).toBe(true);
    expect(say(80, 80)).toBe("Touchdown catch, 10.00 points. Tied with Daniel at 80.00.");

    // Harsher the further behind: a jab under 10 points, no mercy at 30 or more.
    expect(TD_ROASTS.close.Daniel.them.some((r) => say(85, 80).endsWith(r))).toBe(true);
    expect(TD_ROASTS.close.Isaiah.you.some((r) => say(80, 89.99).endsWith(r))).toBe(true);
    expect(TD_ROASTS.behind.Isaiah.you.some((r) => say(80, 109.99).endsWith(r))).toBe(true);
    expect(TD_ROASTS.blowout.Isaiah.you.some((r) => say(80, 110).endsWith(r))).toBe(true);
    expect(TD_ROASTS.blowout.Daniel.them.some((r) => say(140, 80).endsWith(r))).toBe(true);

    // A whole rotation's worth of touchdowns, all with the same score: every line once, this matchup's included.
    const nth = (n: number) =>
      touchdownAlerts(
        team("Isaiah", 80),
        team("Daniel", 100),
        { "george kittle|SF": [0, 0, n, 0, 0] },
        { "george kittle|SF": [0, 0, n + 1, 0, 0] },
        now,
        NOW,
      )[0].body;
    const all = roastsFor("Isaiah", "you", 20, "Daniel");
    expect(all).toHaveLength(17);
    const seen = all.map((_, n) => all.find((r) => nth(n).endsWith(r)));
    expect(seen.every(Boolean)).toBe(true);
    expect(new Set(seen).size).toBe(17);
    for (const line of VS.Isaiah.Daniel.you) expect(seen).toContain(line);
  });

  it("has at least fifteen touchdown roasts for every manager, side and margin, plus some for every matchup", () => {
    const managers = Object.keys(ROASTS).sort();
    const sets = Object.values(TD_ROASTS);
    for (const set of sets) expect(Object.keys(set).sort()).toEqual(managers);
    // As many at every margin, so taking them in turn lines up the same way whatever the score.
    for (const m of managers)
      for (const about of ["them", "you"] as const) {
        const [close, behind, blowout] = sets.map((set) => set[m][about].length);
        expect(close).toBeGreaterThanOrEqual(15);
        expect([behind, blowout]).toEqual([close, close]);
      }
    expect(Object.keys(VS).sort()).toEqual(managers);
    for (const behind of managers) {
      expect(Object.keys(VS[behind]).sort()).toEqual(managers.filter((m) => m !== behind));
      for (const ahead of Object.keys(VS[behind]))
        for (const about of ["them", "you"] as const) {
          // The brothers get extra.
          const brothers = [behind, ahead].sort().join() === "Noah,Zachary";
          expect(VS[behind][ahead][about].length).toBeGreaterThanOrEqual(brothers ? 4 : 2);
          // Nothing twice in anyone's rotation, at any margin.
          const all = sets.flatMap((set) => set[behind][about]).concat(VS[behind][ahead][about]);
          expect(new Set(all).size).toBe(all.length);
          // Written for a game that's still going.
          for (const line of all) expect(line).not.toMatch(/\blost\b/i);
        }
    }
  });

  it("changes the wording with the margin", () => {
    const say = (a: number, b: number) =>
      resultAlert({ manager: "Isaiah", points: a }, { manager: "Daniel", points: b }, 15).body.replace(
        new RegExp(
          `\\. (${Object.values(ROASTS)
            .flatMap((r) => [...r.them, ...r.you])
            .map((r) => r.replace(/[.?]/g, "\\$&"))
            .join("|")})$`,
        ),
        "",
      );
    expect(say(120, 100)).toBe("Damn! Somebody better call Zach cause you beat Daniel's ass! 120.00 to 100.00");
    expect(say(100, 120)).toBe("You pulled an Abiy! Get training for the combine! You lost to Daniel by 20.00");
    expect(say(110, 100)).toBe("You beat Daniel by 10.00");
    expect(say(100, 119.99)).toBe("You lost to Daniel by 19.99");
    expect(say(109.99, 100)).toMatch(/^Phew!/);
  });
});
