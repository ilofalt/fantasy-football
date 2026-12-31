/**
 * @jest-environment node
 *
 * The beta's hard rules, tested through the real request handler (betaAction) with an in-memory
 * store, the way a logged-in manager's requests arrive. None of these may ever break:
 *
 *  1. A league member can never change another member's team.
 *  2. A team can never add a player who is already on a roster (anyone's).
 *  3. Once a starter's game starts, nothing moves him: no benching, swapping, dropping, trading,
 *     or waiver drop, until the next week. (A bench player can still be dropped after he plays.)
 */
import seed from "../../../public/beta/seed.json";
import pool from "../../../public/beta/players.json";
import { ACTIVE_SIZE } from "../../../src/lib/beta/types";
import type { BetaSeed, BetaState, RosterEntry } from "../../../src/lib/beta/types";
import { betaAction, settle } from "../beta";
import { nameKey } from "../beta-news";
import { createMemoryStore } from "../memory";
import type { AuthStore } from "../core";

// Kickoffs are controlled by the test: no ESPN or live-points calls.
let startedNow = new Set<string>();
jest.mock("../beta-games", () => ({ startedTeams: async () => startedNow }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
// The injury report is controlled by the test too: keyed by nameKey(name), or null when ESPN is down.
let mockInjuries: Record<string, { status: string; detail: string; comment: string }> | null = {};
jest.mock("../beta-news", () => ({
  ...jest.requireActual("../beta-news"),
  loadInjuries: async () => {
    if (!mockInjuries) throw new Error("ESPN is down");
    return mockInjuries;
  },
}));
const listAs = (name: string, status: string) => {
  mockInjuries![nameKey(name)] = { status, detail: "Knee", comment: "" };
};

const COMMISH = "Isaiah";
const ME = "Isaiah";
const OTHER = "Jonathan";
const THIRD = "Chris";

let store: AuthStore;

const state = async (): Promise<BetaState> => (await store.getBeta())!.state;
const team = async (m: string) => (await state()).teams[m];
const act = (manager: string, action: string, body: Record<string, unknown> = {}) =>
  betaAction(store, manager, action, body);
const ok = (r: { status: number; body: unknown }) => r.status === 200 && !(r.body as { error?: string }).error;

/** Every roster, frozen as JSON, for "nothing changed" checks. */
const snapshotOf = async (m: string) => JSON.stringify((await team(m)) ?? null);

/** A lineup request moving the given players, everyone else where they are. */
const lineup = (roster: RosterEntry[], moves: Record<string, string>) =>
  roster.map((r) => ({ id: r.id, slot: moves[r.id] ?? r.slot }));

/** No player id appears on two rosters. */
async function expectNoDuplicates() {
  const s = await state();
  const seen = new Map<string, string>();
  for (const t of Object.values(s.teams))
    for (const r of t.roster) {
      expect(seen.get(r.id) ?? null).toBeNull();
      seen.set(r.id, t.manager);
    }
}

function freeAgent(s: BetaState, pos: string) {
  const owned = new Set(Object.values(s.teams).flatMap((t) => t.roster.map((r) => r.id)));
  const p = (pool as { id: string; name: string; pos: string; team: string }[]).find(
    (x) => x.pos === pos && !owned.has(x.id) && !startedNow.has(x.team),
  );
  if (!p) throw new Error("no free agent");
  return { id: p.id, name: p.name, pos: p.pos, team: p.team };
}

beforeEach(async () => {
  startedNow = new Set();
  mockInjuries = {};
  store = createMemoryStore();
  const r = await act(COMMISH, "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 });
  expect(ok(r)).toBe(true);
  // Trades all season (these run on today's date, past this season's deadline), and right away (no review
  // window), so trade paths are easy to test.
  expect(ok(await act(COMMISH, "settings", { tradeDeadline: "none", tradeReviewHours: 0 }))).toBe(true);
});

// ---------------------------------------------------------------------------------------------
describe("rule 1: a member can never change another member's team", () => {
  it("can't drop another team's player", async () => {
    const theirs = (await team(OTHER)).roster[0];
    const before = await snapshotOf(OTHER);
    expect(ok(await act(ME, "drop", { playerId: theirs.id, manager: OTHER }))).toBe(false);
    expect(await snapshotOf(OTHER)).toBe(before);
  });

  it("can't set another team's lineup, even naming that team", async () => {
    const theirs = (await team(OTHER)).roster;
    const before = await snapshotOf(OTHER);
    const starter = theirs.find((r) => r.slot !== "BN" && r.slot !== "IR")!;
    expect(ok(await act(ME, "lineup", { manager: OTHER, slots: lineup(theirs, { [starter.id]: "BN" }) }))).toBe(false);
    expect(await snapshotOf(OTHER)).toBe(before);
  });

  it("a lineup change only ever touches the sender's own team", async () => {
    const mine = (await team(ME)).roster;
    const others = await Promise.all([OTHER, THIRD].map(snapshotOf));
    const starter = mine.find((r) => r.slot !== "BN" && r.slot !== "IR")!;
    await act(ME, "lineup", { manager: OTHER, slots: lineup(mine, { [starter.id]: "BN" }) });
    expect(await Promise.all([OTHER, THIRD].map(snapshotOf))).toEqual(others);
  });

  it("can't use another team's players as drops in an add or a trade", async () => {
    const s = await state();
    const theirs = s.teams[OTHER].roster[0];
    const before = await snapshotOf(OTHER);
    expect(ok(await act(ME, "add", { player: freeAgent(s, "WR"), dropId: theirs.id }))).toBe(false);
    expect(
      ok(
        await act(ME, "trade", {
          to: THIRD,
          give: {},
          get: { players: [s.teams[THIRD].roster[0].id] },
          fromDrops: [theirs.id],
        }),
      ),
    ).toBe(false);
    expect(await snapshotOf(OTHER)).toBe(before);
  });

  it("can't offer another team's players or picks as their own", async () => {
    const s = await state();
    const theirs = s.teams[OTHER].roster[0];
    expect(ok(await act(ME, "trade", { to: THIRD, give: { players: [theirs.id] }, get: {} }))).toBe(false);
    expect(ok(await act(ME, "trade", { to: THIRD, give: { picks: [s.teams[OTHER].picks[0]] }, get: {} }))).toBe(false);
    expect(ok(await act(ME, "trade", { to: THIRD, give: { faab: s.teams[ME].faab + 1 }, get: {} }))).toBe(false);
  });

  it("can't accept, reject or withdraw a trade between two other managers", async () => {
    const s = await state();
    expect(
      ok(
        await act(OTHER, "trade", {
          to: THIRD,
          give: { players: [s.teams[OTHER].roster[0].id] },
          get: { players: [s.teams[THIRD].roster[0].id] },
        }),
      ),
    ).toBe(true);
    const tradeId = (await state()).trades[0].id;
    const before = await Promise.all([OTHER, THIRD].map(snapshotOf));
    for (const action of ["accept", "reject", "cancel"])
      expect(ok(await act(ME, "trade-respond", { tradeId, action }))).toBe(false);
    expect((await state()).trades[0].status).toBe("proposed");
    expect(await Promise.all([OTHER, THIRD].map(snapshotOf))).toEqual(before);
  });

  it("can't touch another manager's waiver claims or trade block", async () => {
    const s = await state();
    const mine = s.teams[ME].roster[0];
    expect(ok(await act(ME, "drop", { playerId: mine.id }))).toBe(true);
    const full = (await team(OTHER)).roster.filter((r) => r.slot !== "IR").length >= ACTIVE_SIZE;
    expect(
      ok(
        await act(OTHER, "add", {
          player: mine,
          bid: 0,
          dropId: full ? (await team(OTHER)).roster.find((r) => r.slot === "BN")!.id : null,
        }),
      ),
    ).toBe(true);
    const claim = (await state()).claims.find((c) => c.manager === OTHER)!;
    expect(ok(await act(ME, "cancel-claim", { claimId: claim.id }))).toBe(false);
    expect(ok(await act(ME, "reorder-claims", { ids: [claim.id] }))).toBe(false);
    expect((await state()).claims.some((c) => c.id === claim.id)).toBe(true);
    expect(ok(await act(ME, "trade-block", { ids: [(await team(OTHER)).roster[0].id] }))).toBe(false);
  });

  it("only the commissioner can use commissioner tools", async () => {
    const s = await state();
    const member = OTHER;
    const calls: [string, Record<string, unknown>][] = [
      ["init", { seed, confirmReset: true }],
      ["settings", { tradeReviewHours: 1 }],
      ["set-faab", { manager: ME, faab: 0 }],
      ["adjust-points", { week: s.week, manager: ME, delta: -50, note: "" }],
      ["finalize-week", { week: s.week, scores: {} }],
      ["set-matchups", { week: s.week + 1, games: [] }],
      ["trade-review", { tradeId: "x", action: "approve" }],
    ];
    const before = JSON.stringify(await state());
    for (const [action, body] of calls) {
      const r = await act(member, action, body);
      expect(r.status).toBe(403);
    }
    expect(JSON.stringify(await state())).toBe(before);
  });
});

// ---------------------------------------------------------------------------------------------
describe("rule 2: a team can never add a player who is already rostered", () => {
  it("can't add a player from another roster or its own", async () => {
    const s = await state();
    for (const owner of [OTHER, ME]) {
      const p = s.teams[owner].roster[0];
      expect(ok(await act(ME, "add", { player: p, dropId: s.teams[ME].roster.find((r) => r.slot === "BN")?.id }))).toBe(
        false,
      );
    }
    await expectNoDuplicates();
  });

  it("can't sneak a rostered player in with a look-alike id or name", async () => {
    const s = await state();
    const p = s.teams[OTHER].roster[0];
    const drop = s.teams[ME].roster.find((r) => r.slot === "BN")?.id;
    const fakes = [
      { ...p, id: p.id.toUpperCase() },
      { ...p, id: `${p.id} ` },
      { ...p, name: `${p.name} Jr.`, id: p.id },
      { ...p, name: p.name.toUpperCase() },
      { ...p, id: `${p.id.split("|")[0]}|XXX` },
    ];
    for (const f of fakes) await act(ME, "add", { player: f, dropId: drop });
    await expectNoDuplicates();
    expect((await team(OTHER)).roster.some((r) => r.id === p.id)).toBe(true);
  });

  it("can't claim a rostered player off waivers", async () => {
    const s = await state();
    const p = s.teams[OTHER].roster[0];
    expect(
      ok(await act(ME, "add", { player: p, bid: 1, dropId: s.teams[ME].roster.find((r) => r.slot === "BN")?.id })),
    ).toBe(false);
    expect((await state()).claims).toHaveLength(0);
  });

  it("a free agent goes to whoever adds him first, and nobody else", async () => {
    const s = await state();
    const fa = freeAgent(s, "RB");
    const bench = async (m: string) => (await team(m)).roster.find((r) => r.slot === "BN")!.id;
    expect(ok(await act(ME, "add", { player: fa, dropId: await bench(ME) }))).toBe(true);
    expect(ok(await act(OTHER, "add", { player: fa, dropId: await bench(OTHER) }))).toBe(false);
    await expectNoDuplicates();
  });

  it("two waiver claims on one player: one winner, never two rosters", async () => {
    const s = await state();
    const p = s.teams[THIRD].roster.find((r) => r.slot === "BN")!;
    expect(ok(await act(THIRD, "drop", { playerId: p.id }))).toBe(true);
    for (const m of [ME, OTHER]) {
      const drop = (await team(m)).roster.find((r) => r.slot === "BN")!.id;
      expect(ok(await act(m, "add", { player: p, bid: 0, dropId: drop }))).toBe(true);
    }
    // Waivers settle on their own once their time is up.
    await settle(store, Date.now() + 4 * 86_400_000);
    const holders = Object.values((await state()).teams).filter((t) => t.roster.some((r) => r.id === p.id));
    expect(holders).toHaveLength(1);
    await expectNoDuplicates();
  });

  it("a trade can't pull in a player from a third team", async () => {
    const s = await state();
    const third = s.teams[THIRD].roster[0];
    expect(ok(await act(ME, "trade", { to: OTHER, give: {}, get: { players: [third.id] } }))).toBe(false);
    await expectNoDuplicates();
  });
});

// ---------------------------------------------------------------------------------------------
describe("rule 3: once his game starts, a starter can't be moved at all", () => {
  // Lock one of my starters by starting his team's game.
  async function lockStarter() {
    const mine = (await team(ME)).roster;
    const starter = mine.find((r) => ["RB", "WR"].includes(r.slot))!;
    const bench = mine.find((r) => r.slot === "BN" && r.pos === starter.pos && r.team !== starter.team);
    startedNow = new Set([starter.team]);
    return { mine, starter, bench };
  }

  it("can't bench him, even with a replacement ready", async () => {
    const { mine, starter, bench } = await lockStarter();
    const before = await snapshotOf(ME);
    expect(
      ok(
        await act(ME, "lineup", {
          slots: lineup(mine, { [starter.id]: "BN", ...(bench ? { [bench.id]: starter.slot } : {}) }),
        }),
      ),
    ).toBe(false);
    expect(await snapshotOf(ME)).toBe(before);
  });

  it("can't move him to IR or another starting spot", async () => {
    const { mine, starter } = await lockStarter();
    listAs(starter.name, "Out"); // IR-eligible, so only the lock can stop the move
    for (const slot of ["IR", "W/R/T", starter.pos === "RB" ? "WR" : "RB"]) {
      await act(ME, "lineup", { slots: lineup(mine, { [starter.id]: slot }) });
    }
    expect((await team(ME)).roster.find((r) => r.id === starter.id)!.slot).toBe(starter.slot);
  });

  it("can't bench a locked bench player into the lineup either", async () => {
    const mine = (await team(ME)).roster;
    const benched = mine.find((r) => r.slot === "BN")!;
    startedNow = new Set([benched.team]);
    const target = mine.find((r) => r.slot === benched.pos && r.team !== benched.team);
    if (!target) return; // nothing to swap with in this seed
    await act(ME, "lineup", { slots: lineup(mine, { [benched.id]: target.slot, [target.id]: "BN" }) });
    expect((await team(ME)).roster.find((r) => r.id === benched.id)!.slot).toBe("BN");
  });

  it("can't drop him, directly or to make room for an add", async () => {
    const { starter } = await lockStarter();
    expect(ok(await act(ME, "drop", { playerId: starter.id }))).toBe(false);
    expect(ok(await act(ME, "add", { player: freeAgent(await state(), "WR"), dropId: starter.id }))).toBe(false);
    expect((await team(ME)).roster.some((r) => r.id === starter.id)).toBe(true);
  });

  it("a waiver claim that would drop him fails when waivers run", async () => {
    const s = await state();
    const p = s.teams[THIRD].roster.find((r) => r.slot === "BN")!;
    expect(ok(await act(THIRD, "drop", { playerId: p.id }))).toBe(true);
    const mine = (await team(ME)).roster;
    const starter = mine.find((r) => r.slot === "RB" && r.team !== p.team)!;
    expect(ok(await act(ME, "add", { player: p, bid: 0, dropId: starter.id }))).toBe(true);
    startedNow = new Set([starter.team]);
    // Waivers settle on their own once their time is up.
    await settle(store, Date.now() + 4 * 86_400_000);
    const after = await team(ME);
    expect(after.roster.find((r) => r.id === starter.id)?.slot).toBe(starter.slot);
    expect(after.roster.some((r) => r.id === p.id)).toBe(false);
  });

  it("can't trade him: an accepted trade is refused while his game is on", async () => {
    const { starter } = await lockStarter();
    const theirs = (await team(OTHER)).roster.find((r) => r.pos === starter.pos && !startedNow.has(r.team))!;
    expect(
      ok(await act(ME, "trade", { to: OTHER, give: { players: [starter.id] }, get: { players: [theirs.id] } })),
    ).toBe(true);
    const tradeId = (await state()).trades[0].id;
    expect(ok(await act(OTHER, "trade-respond", { tradeId, action: "accept" }))).toBe(false);
    expect((await team(ME)).roster.some((r) => r.id === starter.id)).toBe(true);
  });

  it("a trade in review waits while his game is on, then goes through", async () => {
    expect(ok(await act(COMMISH, "settings", { tradeReviewHours: 1 }))).toBe(true);
    const { starter } = await lockStarter();
    const theirs = (await team(OTHER)).roster.find((r) => r.pos === starter.pos && !startedNow.has(r.team))!;
    expect(
      ok(await act(ME, "trade", { to: OTHER, give: { players: [starter.id] }, get: { players: [theirs.id] } })),
    ).toBe(true);
    const tradeId = (await state()).trades[0].id;
    expect(ok(await act(OTHER, "trade-respond", { tradeId, action: "accept" }))).toBe(true);

    // Review window over, game still on: the commissioner can't push it through, and it doesn't run on its own.
    const realNow = Date.now;
    Date.now = () => realNow() + 2 * 3_600_000;
    try {
      expect(ok(await act(COMMISH, "trade-review", { tradeId, action: "approve" }))).toBe(false);
      await act(ME, "trade-block", { ids: [] }); // any request runs the clock forward
      expect((await state()).trades[0].status).toBe("review");
      expect((await team(ME)).roster.some((r) => r.id === starter.id)).toBe(true);

      // Next week (no games started): it completes.
      startedNow = new Set();
      await act(ME, "trade-block", { ids: [] });
      expect((await state()).trades[0].status).toBe("completed");
      expect((await team(OTHER)).roster.some((r) => r.id === starter.id)).toBe(true);
    } finally {
      Date.now = realNow;
    }
    await expectNoDuplicates();
  });

  it("a free agent whose game has started can't be added right away (he's on waivers)", async () => {
    const s = await state();
    const fa = freeAgent(s, "TE");
    startedNow = new Set([fa.team]);
    await act(ME, "add", { player: fa, dropId: s.teams[ME].roster.find((r) => r.slot === "BN")!.id });
    expect((await team(ME)).roster.some((r) => r.id === fa.id)).toBe(false);
  });

  it("other players still move freely around a locked one", async () => {
    const mine = (await team(ME)).roster;
    const locked = mine.find((r) => r.slot === "QB")!;
    startedNow = new Set([locked.team]);
    const free = mine.find((r) => ["RB", "WR"].includes(r.slot) && r.team !== locked.team)!;
    expect(ok(await act(ME, "lineup", { slots: lineup(mine, { [free.id]: "BN" }) }))).toBe(true);
    expect((await team(ME)).roster.find((r) => r.id === locked.id)!.slot).toBe("QB");
  });
});

// ---------------------------------------------------------------------------------------------
describe("rule 4: only players listed as Out or on injured reserve can go on IR", () => {
  /** Empties my IR spot (its player goes to the bench) and returns my roster. */
  async function clearIr() {
    const mine = (await team(ME)).roster;
    const inIr = mine.find((r) => r.slot === "IR");
    if (inIr) {
      listAs(inIr.name, "Out");
      expect(ok(await act(ME, "lineup", { slots: lineup(mine, { [inIr.id]: "BN" }) }))).toBe(true);
    }
    return (await team(ME)).roster;
  }
  const benchOf = (roster: RosterEntry[]) => roster.filter((r) => r.slot === "BN" && r.pos !== "DEF");

  it("won't move a healthy, questionable or doubtful player to IR", async () => {
    const mine = await clearIr();
    const [a, b] = benchOf(mine);
    listAs(b.name, "Questionable");
    for (const p of [a, b]) {
      const before = await snapshotOf(ME);
      const r = await act(ME, "lineup", { slots: lineup(mine, { [p.id]: "IR" }) });
      expect(ok(r)).toBe(false);
      expect((r.body as { error: string }).error).toMatch(/listed as Out/);
      expect(await snapshotOf(ME)).toBe(before);
    }
  });

  it("won't take Doubtful, Suspension or Day-To-Day as Out", async () => {
    const mine = await clearIr();
    const p = benchOf(mine)[0];
    for (const status of ["Doubtful", "Suspension", "Day-To-Day"]) {
      listAs(p.name, status);
      expect(ok(await act(ME, "lineup", { slots: lineup(mine, { [p.id]: "IR" }) }))).toBe(false);
    }
  });

  it("moves a player on injured reserve to IR", async () => {
    const mine = await clearIr();
    const p = benchOf(mine)[0];
    listAs(p.name, "Injured Reserve");
    expect(ok(await act(ME, "lineup", { slots: lineup(mine, { [p.id]: "IR" }) }))).toBe(true);
    expect((await team(ME)).roster.find((r) => r.id === p.id)!.slot).toBe("IR");
  });

  it("moves a player listed as Out to IR", async () => {
    const mine = await clearIr();
    const p = benchOf(mine)[0];
    listAs(p.name, "Out");
    expect(ok(await act(ME, "lineup", { slots: lineup(mine, { [p.id]: "IR" }) }))).toBe(true);
    expect((await team(ME)).roster.find((r) => r.id === p.id)!.slot).toBe("IR");
  });

  it("lets a player already on IR stay there after he's no longer Out", async () => {
    const mine = await clearIr();
    const p = benchOf(mine)[0];
    listAs(p.name, "Out");
    expect(ok(await act(ME, "lineup", { slots: lineup(mine, { [p.id]: "IR" }) }))).toBe(true);
    mockInjuries = {}; // he's healthy now
    const now = (await team(ME)).roster;
    const starter = now.find((r) => r.slot !== "BN" && r.slot !== "IR")!;
    expect(ok(await act(ME, "lineup", { slots: lineup(now, { [starter.id]: "BN" }) }))).toBe(true);
    expect((await team(ME)).roster.find((r) => r.id === p.id)!.slot).toBe("IR");
  });

  it("won't add a free agent straight to IR unless he's Out", async () => {
    const mine = await clearIr();
    const fa = freeAgent(await state(), "WR");
    const drop = benchOf(mine)[0].id;
    const before = await snapshotOf(ME);
    expect(ok(await act(ME, "add", { player: fa, toIr: true, dropId: drop }))).toBe(false);
    expect(await snapshotOf(ME)).toBe(before);
    listAs(fa.name, "Out");
    expect(ok(await act(ME, "add", { player: fa, toIr: true, dropId: drop }))).toBe(true);
    expect((await team(ME)).roster.find((r) => r.id === fa.id)!.slot).toBe("IR");
  });

  it("won't put in a waiver claim to IR unless he's Out", async () => {
    await clearIr();
    const mine = (await team(ME)).roster;
    const victim = benchOf((await team(OTHER)).roster)[0];
    expect(ok(await act(OTHER, "drop", { playerId: victim.id }))).toBe(true);
    const drop = benchOf(mine)[0].id;
    expect(ok(await act(ME, "add", { player: victim, toIr: true, bid: 0, dropId: drop }))).toBe(false);
    expect((await state()).claims).toHaveLength(0);
    listAs(victim.name, "Out");
    expect(ok(await act(ME, "add", { player: victim, toIr: true, bid: 0, dropId: drop }))).toBe(true);
    expect((await state()).claims[0]?.toIr).toBe(true);
  });

  it("says to try again, and moves nobody, when the injury report can't be reached", async () => {
    const mine = await clearIr();
    const p = benchOf(mine)[0];
    mockInjuries = null;
    const r = await act(ME, "lineup", { slots: lineup(mine, { [p.id]: "IR" }) });
    expect(ok(r)).toBe(false);
    expect((r.body as { error: string }).error).toMatch(/try again/i);
    // Lineup changes that don't touch IR still work while ESPN is down.
    const starter = mine.find((r) => r.slot !== "BN" && r.slot !== "IR")!;
    expect(ok(await act(ME, "lineup", { slots: lineup(mine, { [starter.id]: "BN" }) }))).toBe(true);
  });
});
