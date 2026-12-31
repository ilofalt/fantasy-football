/**
 * @jest-environment node
 *
 * Three-way trades, through the real request handler (betaAction) with an in-memory store, the way
 * a logged-in manager's requests arrive. A trade is "legs": what one team sends another.
 */
import seed from "../../../public/beta/seed.json";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import { betaAction } from "../beta";
import { createMemoryStore } from "../memory";
import type { AuthStore } from "../core";

let startedNow = new Set<string>();
jest.mock("../beta-games", () => ({ startedTeams: async () => startedNow }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => ({}) }));

const A = "Isaiah"; // also the commissioner
const B = "Jonathan";
const C = "Chris";
const D = "Daniel";

let store: AuthStore;
const state = async (): Promise<BetaState> => (await store.getBeta())!.state;
const act = (manager: string, action: string, body: Record<string, unknown> = {}) =>
  betaAction(store, manager, action, body);
const ok = (r: { status: number; body: unknown }) => r.status === 200 && !(r.body as { error?: string }).error;
const errorOf = (r: { body: unknown }) => (r.body as { error?: string }).error ?? "";
const owner = (s: BetaState, id: string) =>
  Object.values(s.teams).find((t) => t.roster.some((r) => r.id === id))?.manager;
const leg = (from: string, to: string, a: { players?: string[]; picks?: string[]; faab?: number } = {}) => ({
  from,
  to,
  players: [],
  picks: [],
  faab: 0,
  ...a,
});

/** One player from each of A, B and C, going round in a circle: A → B → C → A. */
async function roundRobin() {
  const s = await state();
  const [pa, pb, pc] = [A, B, C].map((m) => s.teams[m].roster.find((r) => r.slot === "BN")!.id);
  return {
    pa,
    pb,
    pc,
    legs: [leg(A, B, { players: [pa] }), leg(B, C, { players: [pb] }), leg(C, A, { players: [pc] })],
  };
}
const openTrade = async () => (await state()).trades[0];

beforeEach(async () => {
  startedNow = new Set();
  store = createMemoryStore();
  expect(ok(await act(A, "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 }))).toBe(true);
  // Trades all season: these tests run on today's date, past this season's trade deadline.
  expect(ok(await act("Isaiah", "settings", { tradeDeadline: "none" }))).toBe(true);
  expect(ok(await act(A, "settings", { tradeReviewHours: 0 }))).toBe(true);
});

describe("three-way trades", () => {
  it("goes through only once both other teams accept, and every player lands on the right team", async () => {
    const { pa, pb, pc, legs } = await roundRobin();
    expect(ok(await act(A, "trade", { legs }))).toBe(true);
    const t = await openTrade();
    expect(t.parties).toEqual([A, B, C]);

    expect(ok(await act(B, "trade-respond", { tradeId: t.id, action: "accept" }))).toBe(true);
    let s = await state();
    expect(s.trades[0].status).toBe("proposed");
    expect(owner(s, pa)).toBe(A); // nothing moves yet

    expect(ok(await act(C, "trade-respond", { tradeId: t.id, action: "accept" }))).toBe(true);
    s = await state();
    expect(s.trades[0].status).toBe("completed");
    expect([owner(s, pa), owner(s, pb), owner(s, pc)]).toEqual([B, C, A]);
    expect(s.log[0].text).toMatch(
      /^Trade done between Isaiah, Jonathan and Chris: Isaiah sent .+ to Jonathan; Jonathan sent .+ to Chris; Chris sent .+ to Isaiah\.$/,
    );
  });

  it("moves draft picks and FAAB along each leg", async () => {
    const s0 = await state();
    const pick = s0.teams[B].picks[0];
    const rich = [A, B, C].find((m) => s0.teams[m].faab > 0);
    const legs = [
      leg(B, C, { picks: [pick] }),
      leg(C, A, { players: [s0.teams[C].roster.find((r) => r.slot === "BN")!.id] }),
      leg(A, B, { players: [s0.teams[A].roster.find((r) => r.slot === "BN")!.id] }),
    ];
    if (rich) legs.push(leg(rich, rich === A ? C : A, { faab: 1 }));
    expect(ok(await act(A, "trade", { legs }))).toBe(true);
    const t = await openTrade();
    // B sends only a pick and gets a player, so B has to make room.
    const drops = [s0.teams[B].roster.find((r) => r.slot === "BN")!.id];
    for (const m of [B, C])
      expect(
        ok(await act(m, "trade-respond", { tradeId: t.id, action: "accept", ...(m === B ? { drops } : {}) })),
      ).toBe(true);
    const s = await state();
    expect(s.teams[C].picks).toContain(pick);
    expect(s.teams[B].picks).not.toContain(pick);
    if (rich) {
      const to = rich === A ? C : A;
      expect(s.teams[rich].faab).toBe(s0.teams[rich].faab - 1);
      expect(s.teams[to].faab).toBe(s0.teams[to].faab + 1);
    }
  });

  it("any one team turning it down ends it, and nothing moves", async () => {
    const { pa, legs } = await roundRobin();
    await act(A, "trade", { legs });
    const t = await openTrade();
    await act(B, "trade-respond", { tradeId: t.id, action: "accept" });
    expect(ok(await act(C, "trade-respond", { tradeId: t.id, action: "reject" }))).toBe(true);
    const s = await state();
    expect(s.trades[0].status).toBe("rejected");
    expect(owner(s, pa)).toBe(A);
  });

  it("only the teams in it can answer, each only once, and only the proposer can withdraw", async () => {
    const { legs } = await roundRobin();
    await act(A, "trade", { legs });
    const t = await openTrade();
    expect(ok(await act(D, "trade-respond", { tradeId: t.id, action: "accept" }))).toBe(false);
    expect(ok(await act(A, "trade-respond", { tradeId: t.id, action: "accept" }))).toBe(false);
    expect(ok(await act(B, "trade-respond", { tradeId: t.id, action: "cancel" }))).toBe(false);
    expect(ok(await act(B, "trade-respond", { tradeId: t.id, action: "accept" }))).toBe(true);
    expect(errorOf(await act(B, "trade-respond", { tradeId: t.id, action: "accept" }))).toMatch(/already accepted/);
    expect(ok(await act(A, "trade-respond", { tradeId: t.id, action: "cancel" }))).toBe(true);
    expect((await openTrade()).status).toBe("cancelled");
  });

  it("refuses a fourth team, a trade you're not in, and anything a team doesn't own", async () => {
    const s = await state();
    const bn = (m: string) => s.teams[m].roster.find((r) => r.slot === "BN")!.id;
    expect(
      errorOf(await act(A, "trade", { legs: [leg(A, B, { players: [bn(A)] }), leg(C, D, { players: [bn(C)] })] })),
    ).toMatch(/at most three/);
    expect(errorOf(await act(A, "trade", { legs: [leg(B, C, { players: [bn(B)] })] }))).toMatch(/one of the teams/);
    // B sending C's player.
    expect(
      ok(await act(A, "trade", { legs: [leg(A, B, { players: [bn(A)] }), leg(B, C, { players: [bn(C)] })] })),
    ).toBe(false);
    // The same player to two teams.
    expect(
      errorOf(await act(A, "trade", { legs: [leg(A, B, { players: [bn(A)] }), leg(A, C, { players: [bn(A)] })] })),
    ).toMatch(/only go to one team/);
    expect((await state()).trades).toHaveLength(0);
  });

  it("the commissioner's review window starts once the last team accepts", async () => {
    expect(ok(await act(A, "settings", { tradeReviewHours: 24 }))).toBe(true);
    const { pa, legs } = await roundRobin();
    await act(A, "trade", { legs });
    const t = await openTrade();
    await act(B, "trade-respond", { tradeId: t.id, action: "accept" });
    expect((await openTrade()).status).toBe("proposed");
    await act(C, "trade-respond", { tradeId: t.id, action: "accept" });
    expect((await openTrade()).status).toBe("review");
    expect(ok(await act(A, "trade-review", { tradeId: t.id, action: "approve" }))).toBe(true);
    const s = await state();
    expect(s.trades[0].status).toBe("completed");
    expect(owner(s, pa)).toBe(B);
  });

  it("won't go through while a player in it has a game on", async () => {
    const { legs, pb } = await roundRobin();
    await act(A, "trade", { legs });
    const t = await openTrade();
    await act(B, "trade-respond", { tradeId: t.id, action: "accept" });
    startedNow = new Set([(await state()).teams[B].roster.find((r) => r.id === pb)!.team]);
    expect(ok(await act(C, "trade-respond", { tradeId: t.id, action: "accept" }))).toBe(false);
    const s = await state();
    expect(s.trades[0].status).toBe("proposed");
    expect(owner(s, pb)).toBe(B);
  });

  it("a team getting more players than it sends has to drop someone to make room", async () => {
    const s0 = await state();
    // B (14 active players, the limit) gets two and sends a pick: 16, two over.
    expect(s0.teams[B].roster.length).toBe(14);
    const [pa, pc] = [A, C].map((m) => s0.teams[m].roster.find((r) => r.slot === "BN")!.id);
    const legs = [
      leg(A, B, { players: [pa] }),
      leg(C, B, { players: [pc] }),
      leg(B, A, { picks: [s0.teams[B].picks[0]] }),
    ];
    expect(ok(await act(A, "trade", { legs }))).toBe(true);
    const t = await openTrade();
    expect(ok(await act(C, "trade-respond", { tradeId: t.id, action: "accept" }))).toBe(true);
    expect(errorOf(await act(B, "trade-respond", { tradeId: t.id, action: "accept" }))).toMatch(/Drop 2 to make room/);
    const drops = s0.teams[B].roster
      .filter((r) => r.slot === "BN")
      .slice(0, 2)
      .map((r) => r.id);
    expect(ok(await act(B, "trade-respond", { tradeId: t.id, action: "accept", drops }))).toBe(true);
    const s = await state();
    expect(s.trades[0].status).toBe("completed");
    expect(s.teams[B].roster).toHaveLength(14);
    for (const d of drops) expect(s.onWaivers[d]).toBeTruthy();
    expect([owner(s, pa), owner(s, pc)]).toEqual([B, B]);
  });

  it("a counter turns the original down and becomes a new offer, in one step", async () => {
    const { legs, pa, pb } = await roundRobin();
    await act(A, "trade", { legs });
    const original = await openTrade();
    // B counters with a two-team trade straight back to A.
    const counter = [leg(B, A, { players: [pb] }), leg(A, B, { players: [pa] })];
    expect(ok(await act(B, "trade", { legs: counter, counterOf: original.id }))).toBe(true);
    const s = await state();
    const [fresh, old] = s.trades;
    expect(fresh.counterOf).toBe(original.id);
    expect(fresh.parties).toEqual([B, A]);
    expect(old.status).toBe("rejected");
    expect(old.reason).toBe("Countered by Jonathan.");
    expect(s.log[0].text).toBe("Jonathan countered Isaiah's offer with a trade to Isaiah.");
    // The original proposer now answers it.
    expect(ok(await act(A, "trade-respond", { tradeId: fresh.id, action: "accept" }))).toBe(true);
    expect(owner(await state(), pa)).toBe(B);
  });

  it("only a team an open offer is waiting on can counter it", async () => {
    const { legs } = await roundRobin();
    await act(A, "trade", { legs });
    const original = await openTrade();
    const s = await state();
    const mine = leg(D, A, { players: [s.teams[D].roster.find((r) => r.slot === "BN")!.id] });
    expect(ok(await act(D, "trade", { legs: [mine], counterOf: original.id }))).toBe(false); // not in it
    expect(
      ok(await act(A, "trade", { legs: [leg(A, B, { players: [legs[0].players[0]] })], counterOf: original.id })),
    ).toBe(false); // the proposer
    expect((await openTrade()).status).toBe("proposed");
    expect((await state()).trades).toHaveLength(1);
  });

  it("two-team trades still work in the older shape", async () => {
    const s0 = await state();
    const [pa, pb] = [A, B].map((m) => s0.teams[m].roster.find((r) => r.slot === "BN")!.id);
    expect(ok(await act(A, "trade", { to: B, give: { players: [pa] }, get: { players: [pb] } }))).toBe(true);
    const t = await openTrade();
    expect(t.parties).toEqual([A, B]);
    expect(ok(await act(B, "trade-respond", { tradeId: t.id, action: "accept" }))).toBe(true);
    const s = await state();
    expect([owner(s, pa), owner(s, pb)]).toEqual([B, A]);
    expect(s.log[0].text).toMatch(/^Trade done: Isaiah sent .+ to Jonathan for .+\.$/);
  });
});
