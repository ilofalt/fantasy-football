/**
 * @jest-environment node
 *
 * What happens to trades on their own, through the real request handler (betaAction) and the every-minute settle:
 * an offer whose player has moved falls through, a team that ran out of room gets a day to drop someone, the trade
 * deadline (Yahoo's: the Saturday after Thanksgiving) closes open offers, and the saved league stays small (each
 * trade keeps only the names it needs, and offers that didn't go through leave after 30 days).
 */
import seed from "../../../public/beta/seed.json";
import pool from "../../../public/beta/players.json";
import { processTrades } from "../../../src/lib/beta/engine";
import { tradeDeadline } from "../../../src/lib/beta/rules";
import {
  TRADE_KEEP_MS,
  TRADE_ROOM_MS,
  type BetaSeed,
  type BetaState,
  type BetaTrade,
} from "../../../src/lib/beta/types";
import { betaAction, settle } from "../beta";
import { createMemoryStore } from "../memory";
import type { AuthStore } from "../core";

let startedNow = new Set<string>();
jest.mock("../beta-games", () => ({ startedTeams: async () => startedNow }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => ({}) }));

const A = "Isaiah"; // also the commissioner
const B = "Jonathan";
const HOUR = 3_600_000;

// Always the middle of the day: near midnight, the league's own overnight changes land inside the waits below.
const clock = Date.now.bind(Date);
const toNoon = new Date().setUTCHours(19, 0, 0, 0) - clock();
beforeAll(() => {
  Date.now = () => clock() + toNoon;
});
afterAll(() => {
  Date.now = clock;
});

let store: AuthStore;
const state = async (): Promise<BetaState> => (await store.getBeta())!.state;
const act = (manager: string, action: string, body: Record<string, unknown> = {}) =>
  betaAction(store, manager, action, body);
const ok = (r: { status: number; body: unknown }) => r.status === 200 && !(r.body as { error?: string }).error;
const errorOf = (r: { body: unknown }) => (r.body as { error?: string }).error ?? "";
const owner = (s: BetaState, id: string) =>
  Object.values(s.teams).find((t) => t.roster.some((r) => r.id === id))?.manager;
const bench = (s: BetaState, m: string) => s.teams[m].roster.filter((r) => r.slot === "BN");
const leg = (from: string, to: string, players: string[]) => ({ from, to, players, picks: [], faab: 0 });
const trade = async (id: string) => (await state()).trades.find((t) => t.id === id)!;

/** Changes the saved league directly, for what a test sets up rather than does. */
async function edit(change: (s: BetaState) => void) {
  const cur = (await store.getBeta())!;
  const next = JSON.parse(JSON.stringify(cur.state)) as BetaState;
  change(next);
  await store.putBeta(next, cur.version);
}

function freeAgent(s: BetaState, pos: string) {
  const owned = new Set(Object.values(s.teams).flatMap((t) => t.roster.map((r) => r.id)));
  const onWaivers = new Set(Object.keys(s.onWaivers));
  const p = (pool as { id: string; name: string; pos: string; team: string }[]).find(
    (x) => x.pos === pos && !owned.has(x.id) && !onWaivers.has(x.id),
  )!;
  return { id: p.id, name: p.name, pos: p.pos, team: p.team };
}

beforeEach(async () => {
  startedNow = new Set();
  store = createMemoryStore();
  expect(ok(await act(A, "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 }))).toBe(true);
  // Trades all season (these run on today's date, past this season's deadline), with the usual 48-hour review.
  expect(ok(await act(A, "settings", { tradeDeadline: "none", tradeReviewHours: 48 }))).toBe(true);
});

describe("an offer that can't go through anymore", () => {
  it("falls through on its own once a player in it has left his team, saying who", async () => {
    const s = await state();
    const [pa, pb] = [bench(s, A)[0], bench(s, B)[0]];
    expect(ok(await act(A, "trade", { legs: [leg(A, B, [pa.id]), leg(B, A, [pb.id])] }))).toBe(true);
    const id = (await state()).trades[0].id;
    expect(ok(await act(B, "drop", { playerId: pb.id }))).toBe(true);
    await settle(store, Date.now());
    const t = await trade(id);
    expect([t.status, t.reason]).toEqual(["failed", `${pb.name} isn't on ${B}'s team anymore.`]);
    // Nothing moved.
    expect(owner(await state(), pa.id)).toBe(A);
  });

  it("lets go of a drop that's no longer on the team, and keeps the offer", async () => {
    const s = await state();
    const [pa, pb] = [bench(s, A)[0], bench(s, B)[0]];
    expect(ok(await act(A, "trade", { legs: [leg(A, B, [pa.id]), leg(B, A, [pb.id])] }))).toBe(true);
    const id = (await state()).trades[0].id;
    await edit((x) => {
      x.trades[0].drops = { [A]: ["somebody|XX"], [B]: [] };
      x.trades[0].fromDrops = ["somebody|XX"];
    });
    await settle(store, Date.now());
    const t = await trade(id);
    expect([t.status, t.drops?.[A], t.fromDrops]).toEqual(["proposed", [], []]);
  });
});

describe("a team that runs out of room while its trade is in review", () => {
  /** B has an open spot, takes 2 for 1, then fills the spot with a free agent before the review is over. */
  async function shortTrade() {
    let s = await state();
    const [b1, b2] = bench(s, B);
    expect(ok(await act(B, "drop", { playerId: b1.id }))).toBe(true);
    s = await state();
    const [a1, a2] = bench(s, A);
    expect(ok(await act(A, "trade", { legs: [leg(A, B, [a1.id, a2.id]), leg(B, A, [b2.id])], fromDrops: [] }))).toBe(
      true,
    );
    const id = (await state()).trades[0].id;
    expect(ok(await act(B, "trade-respond", { tradeId: id, action: "accept" }))).toBe(true);
    expect((await trade(id)).status).toBe("review");
    const fa = freeAgent(await state(), "WR");
    expect(ok(await act(B, "add", { player: fa }))).toBe(true);
    return { id, a1, a2, b2 };
  }

  it("waits a day for it to drop someone, then goes through", async () => {
    const { id, a1, a2, b2 } = await shortTrade();
    const end = (await trade(id)).reviewUntil!;
    await settle(store, end + 1000);
    let t = await trade(id);
    expect([t.status, t.room?.managers, t.room?.until]).toEqual(["review", [B], end + 1000 + TRADE_ROOM_MS]);
    // Nothing more to save while it waits.
    const before = await store.getBeta();
    await settle(store, end + 2 * HOUR);
    expect((await store.getBeta())!.version).toBe(before!.version);
    // Only a team in it, only its own players, and enough of them.
    const drop = bench(await state(), B).find((r) => r.id !== b2.id)!;
    expect(errorOf(await act("Chris", "trade-room", { tradeId: id, drops: [drop.id] }))).toMatch(/teams in a trade/);
    expect(errorOf(await act(B, "trade-room", { tradeId: id, drops: [a1.id] }))).toMatch(/your own team/);
    expect(ok(await act(B, "trade-room", { tradeId: id, drops: [drop.id] }))).toBe(true);
    const s = await state();
    t = s.trades.find((x) => x.id === id)!;
    expect(t.status).toBe("completed");
    expect([owner(s, a1.id), owner(s, a2.id), owner(s, b2.id), owner(s, drop.id)]).toEqual([B, B, A, undefined]);
    expect(t.names[drop.id]).toBe(drop.name);
  });

  it("falls through if it doesn't make room in time", async () => {
    const { id } = await shortTrade();
    const end = (await trade(id)).reviewUntil!;
    await settle(store, end + 1000);
    await settle(store, end + 1000 + TRADE_ROOM_MS);
    const t = await trade(id);
    expect([t.status, t.reason]).toEqual(["failed", `${B} didn't make room in time.`]);
  });

  it("the commissioner approving it early waits for room the same way", async () => {
    const { id } = await shortTrade();
    expect(ok(await act(A, "trade-review", { tradeId: id, action: "approve" }))).toBe(true);
    expect((await trade(id)).room?.managers).toEqual([B]);
  });
});

describe("the trade deadline", () => {
  it("is Yahoo's: 11:59 PM Mountain on the Saturday after Thanksgiving, or the commissioner's day, and none in Second Season", () => {
    const of = (season: number, tradeDeadlineSet: string | null, ss = false) =>
      tradeDeadline({
        season,
        settings: { tradeDeadline: tradeDeadlineSet } as BetaState["settings"],
        ss: ss ? ({} as BetaState["ss"]) : undefined,
      });
    expect(of(2026, null)).toBe(Date.parse("2026-11-29T06:59:00Z")); // Sat, Nov 28, 2026
    expect(of(2025, null)).toBe(Date.parse("2025-11-30T06:59:00Z")); // Sat, Nov 29, 2025
    expect(of(2027, null)).toBe(Date.parse("2027-11-28T06:59:00Z")); // Sat, Nov 27, 2027
    expect(of(2026, "2026-11-21")).toBe(Date.parse("2026-11-22T06:59:00Z"));
    expect(of(2026, "none")).toBeNull();
    expect(of(2026, null, true)).toBeNull();
  });

  it("after it, no offers or yeses; open offers close, and one already accepted still goes through", async () => {
    const s = await state();
    const [a1, a2, a3] = bench(s, A);
    const [b1, b2, b3] = bench(s, B);
    expect(ok(await act(A, "trade", { legs: [leg(A, B, [a1.id]), leg(B, A, [b1.id])] }))).toBe(true);
    expect(ok(await act(A, "trade", { legs: [leg(A, B, [a2.id]), leg(B, A, [b2.id])] }))).toBe(true);
    const [open, accepted] = (await state()).trades.map((t) => t.id);
    expect(ok(await act(B, "trade-respond", { tradeId: accepted, action: "accept" }))).toBe(true);
    // The usual deadline: this season's has passed (these tests run after Nov 28, 2026).
    await edit((x) => {
      x.settings.tradeDeadline = null;
      x.season = 2026;
    });
    expect(errorOf(await act(A, "trade", { legs: [leg(A, B, [a3.id]), leg(B, A, [b3.id])] }))).toBe(
      "The trade deadline was Sat, Nov 28. Trades open again next season.",
    );
    // The open offer was closed at the deadline before anyone could say yes.
    expect(errorOf(await act(B, "trade-respond", { tradeId: open, action: "accept" }))).toBe(
      "That trade isn't open anymore.",
    );
    const end = (await trade(accepted)).reviewUntil!;
    await settle(store, end + 1000);
    expect([(await trade(open)).status, (await trade(open)).reason]).toEqual([
      "cancelled",
      "The trade deadline passed.",
    ]);
    expect((await trade(accepted)).status).toBe("completed");
  });
});

describe("keeping the saved league small", () => {
  it("a trade keeps only the names of the players it moves and drops", async () => {
    const s = await state();
    const [pa, pb] = [bench(s, A)[0], bench(s, B)[0]];
    expect(ok(await act(A, "trade", { legs: [leg(A, B, [pa.id]), leg(B, A, [pb.id])] }))).toBe(true);
    expect((await state()).trades[0].names).toEqual({ [pa.id]: pa.name, [pb.id]: pb.name });
  });

  it("older trades lose the names they don't need, and offers that didn't happen leave after 30 days", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    const base = {
      from: A,
      to: B,
      give: { players: ["x|A"], picks: [], faab: 0 },
      get: { players: [], picks: [], faab: 0 },
      fromDrops: [],
      toDrops: [],
      note: "",
      createdAt: now - 60 * 86_400_000,
      names: { "x|A": "X", "y|B": "Y", "z|C": "Z" },
    };
    const trades = [
      { ...base, id: "done", status: "completed", resolvedAt: now - 40 * 86_400_000 },
      { ...base, id: "old-no", status: "rejected", resolvedAt: now - TRADE_KEEP_MS - 1 },
      { ...base, id: "new-no", status: "rejected", resolvedAt: now - 86_400_000 },
    ] as BetaTrade[];
    const s = { trades, teams: {}, settings: { tradeDeadline: "none" }, season: 2026, log: [] } as unknown as BetaState;
    const next = processTrades(s, now);
    expect(next.trades.map((t) => [t.id, t.names])).toEqual([
      ["done", { "x|A": "X" }],
      ["new-no", { "x|A": "X" }],
    ]);
    // Nothing left to do: the same league back, so nothing is saved.
    expect(processTrades(next, now)).toBe(next);
  });
});
