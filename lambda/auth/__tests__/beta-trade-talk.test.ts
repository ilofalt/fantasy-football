/**
 * @jest-environment node
 *
 * A trade's private thread: the offer's note, comments on counters, a reason for turning it down, and
 * messages between the teams. Only the teams in the trade see it.
 */
import seed from "../../../public/beta/seed.json";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import { threadOf } from "../../../src/lib/beta/engine";
import { betaAction, getBeta } from "../beta";
import { createMemoryStore } from "../memory";
import type { AuthStore } from "../core";

jest.mock("../beta-games", () => ({ startedTeams: async () => new Set() }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => ({}) }));

const A = "Isaiah"; // also the commissioner
const B = "Jonathan";
const C = "Chris";

let store: AuthStore;
const act = (manager: string, action: string, body: Record<string, unknown> = {}) =>
  betaAction(store, manager, action, body);
const errorOf = (r: { body: unknown }) => (r.body as { error?: string }).error ?? "";
const viewOf = async (manager: string) => ((await getBeta(store, manager)).body as { state: BetaState }).state;
const leg = (from: string, to: string, players: string[]) => ({ from, to, players, picks: [], faab: 0 });

async function offer(note = "") {
  const s = (await store.getBeta())!.state;
  const [pa, pb] = [A, B].map((m) => s.teams[m].roster.find((r) => r.slot === "BN")!.id);
  expect(errorOf(await act(A, "trade", { legs: [leg(A, B, [pa]), leg(B, A, [pb])], note }))).toBe("");
  return { pa, pb, id: (await store.getBeta())!.state.trades[0].id };
}

beforeEach(async () => {
  store = createMemoryStore();
  await act(A, "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 });
  // Trades all season: these tests run on today's date, past this season's trade deadline.
  await act("Isaiah", "settings", { tradeDeadline: "none" });
});

test("the offer's note starts the thread, and both teams can write in it", async () => {
  const { id } = await offer("Allen for your bench guy?");
  expect(errorOf(await act(B, "trade-message", { tradeId: id, text: "  Add a pick and we talk  " }))).toBe("");
  expect(errorOf(await act(A, "trade-message", { tradeId: id, text: "No chance" }))).toBe("");
  const t = (await viewOf(B)).trades[0];
  expect(threadOf(t).map((m) => [m.manager, m.text])).toEqual([
    [A, "Allen for your bench guy?"],
    [B, "Add a pick and we talk"],
    [A, "No chance"],
  ]);
});

test("only the teams in the trade can write or read it", async () => {
  const { id } = await offer("secret");
  await act(B, "trade-message", { tradeId: id, text: "also secret" });
  expect(errorOf(await act(C, "trade-message", { tradeId: id, text: "hi" }))).toMatch(/Only the teams/);
  const seen = (await viewOf(C)).trades[0];
  expect(seen.note).toBe("");
  expect(threadOf(seen)).toEqual([]);
  expect(errorOf(await act(A, "trade-message", { tradeId: id, text: "   " }))).toMatch(/Write something/);
});

test("turning an offer down can say why", async () => {
  const { id } = await offer();
  expect(
    errorOf(await act(B, "trade-respond", { tradeId: id, action: "reject", reason: "I need a RB, not a WR" })),
  ).toBe("");
  const t = (await viewOf(A)).trades[0];
  expect(t.status).toBe("rejected");
  expect(threadOf(t).at(-1)).toMatchObject({ manager: B, kind: "reject", text: "I need a RB, not a WR" });
});

test("a counter carries the thread on, with its comment", async () => {
  const { id, pa, pb } = await offer("Opening offer");
  await act(B, "trade-message", { tradeId: id, text: "Close" });
  expect(
    errorOf(
      await act(B, "trade", {
        legs: [leg(B, A, [pb]), leg(A, B, [pa])],
        note: "Throw in $5 FAAB and it's done",
        counterOf: id,
      }),
    ),
  ).toBe("");
  const s = await viewOf(A);
  const counter = s.trades[0];
  expect(counter.counterOf).toBe(id);
  expect(threadOf(counter).map((m) => [m.manager, m.kind ?? "", m.text])).toEqual([
    [A, "", "Opening offer"],
    [B, "", "Close"],
    [B, "counter", "Throw in $5 FAAB and it's done"],
  ]);
  // The offer it replaced shows where the talk went.
  expect(threadOf(s.trades.find((t) => t.id === id)!).at(-1)).toMatchObject({ kind: "counter" });
});

test("a counter that brings in a new team starts a fresh thread", async () => {
  const { id, pa, pb } = await offer("Just between us");
  const pc = (await store.getBeta())!.state.teams[C].roster.find((r) => r.slot === "BN")!.id;
  expect(
    errorOf(
      await act(B, "trade", {
        legs: [leg(B, A, [pb]), leg(A, C, [pa]), leg(C, B, [pc])],
        note: "Let's get Chris in",
        counterOf: id,
      }),
    ),
  ).toBe("");
  const counter = (await viewOf(C)).trades[0];
  expect(threadOf(counter).map((m) => m.text)).toEqual(["Let's get Chris in"]);
});

test("the thread stays open a few days after the trade is settled, then closes", async () => {
  const { id } = await offer();
  await act(A, "trade-respond", { tradeId: id, action: "cancel" });
  expect(errorOf(await act(B, "trade-message", { tradeId: id, text: "Why'd you pull it?" }))).toBe("");
  const s = (await store.getBeta())!;
  s.state.trades[0].resolvedAt = Date.now() - 4 * 86_400_000;
  await store.putBeta(s.state, s.version);
  expect(errorOf(await act(B, "trade-message", { tradeId: id, text: "Hello?" }))).toMatch(/closed/);
});
