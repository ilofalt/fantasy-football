/**
 * @jest-environment node
 *
 * The action log, through the real request handler: every move is in it, a manager only ever gets his own,
 * and it's sealed before it's filed.
 */
import seed from "../../../public/beta/seed.json";
import type { ActionEntry } from "../../../src/lib/beta/actions";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import { getActions, sealActions } from "../actions";
import { betaAction, settle } from "../beta";
import { acceptBet, cancelBet, counterBet, placeBet } from "../bets";
import type { AuthStore } from "../core";
import { createMemoryStore } from "../memory";
import { secondStore } from "../second";

jest.mock("../beta-games", () => ({ startedTeams: async () => new Set() }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => ({}) }));
const mockPut = jest.fn();
jest.mock("../waiver-record", () => ({
  ...jest.requireActual("../waiver-record"),
  putOnce: (...args: unknown[]) => mockPut(...args),
}));

const [ME, OTHER] = ["Jonathan", "Chris"];
let store: AuthStore;
const act = async (manager: string, action: string, body: Record<string, unknown> = {}) =>
  betaAction(store, manager, action, body);
const good = async (...args: Parameters<typeof act>) => {
  const r = await act(...args);
  expect([r.status, r.status === 200 ? "" : r.body.error]).toEqual([200, ""]);
};
const state = async (): Promise<BetaState> => (await store.getBeta())!.state;
const logOf = async (m: string) => (await getActions(store, m)).body.entries as ActionEntry[];
const texts = async (m: string) => (await logOf(m)).map((e) => e.text);

beforeEach(async () => {
  store = createMemoryStore();
  mockPut.mockReset();
  delete process.env.WAIVER_RECORD_BUCKET;
  await good("Isaiah", "init", { seed: seed as unknown as BetaSeed });
});

test("starts from every team's lineup and FAAB", async () => {
  const [first] = (await logOf(ME)).filter((e) => e.text.startsWith("Starting point"));
  expect(first.text).toMatch(/^Starting point: \$\d+ FAAB, waiver priority \d+$/);
  expect(first.detail).toContain("QB ");
});

test("lineup moves, drops and claims, with who, when and the lineup after", async () => {
  const s = await state();
  const roster = s.teams[ME].roster;
  const wr = roster.find((r) => r.slot === "WR")!;
  await good(ME, "lineup", { slots: roster.map((r) => ({ id: r.id, slot: r.id === wr.id ? "BN" : r.slot })) });
  const [move] = await logOf(ME);
  expect(move).toMatchObject({ by: ME, kind: "lineup", text: `Lineup: ${wr.name} WR → BN` });
  expect(Math.abs(move.at - Date.now())).toBeLessThan(10_000);
  expect(move.detail).toContain(`BN ${wr.name}`);

  const gone = (await state()).teams[OTHER].roster.find((r) => r.slot === "BN")!;
  await good(OTHER, "drop", { playerId: gone.id });
  expect((await texts(OTHER))[0]).toBe(`Dropped ${gone.name} (${gone.pos}, ${gone.team})`);

  const mine = (await state()).teams[ME].roster.find((r) => r.slot === "BN" && r.id !== wr.id)!;
  const player = { id: gone.id, name: gone.name, pos: gone.pos, team: gone.team };
  await good(ME, "add", { player, bid: 3, dropId: mine.id });
  expect((await texts(ME))[0]).toBe(
    `Put in a waiver claim on ${gone.name} (${gone.pos}, ${gone.team}) for $3, dropping ${mine.name}`,
  );
  // Someone else's claim is his business until it settles.
  expect(JSON.stringify(await logOf(OTHER))).not.toContain("$3");
  await good(ME, "cancel-claim", { claimId: (await state()).claims[0].id });
  expect((await texts(ME))[0]).toMatch(/^Cancelled the waiver claim on /);
});

test("how each waiver claim settled: won, lost and failed, with why", async () => {
  // Only the pickup under test: plenty of FAAB, and open bench spots.
  const cur = (await store.getBeta())!;
  for (const m of [ME, OTHER, "Raymond"]) {
    const t = cur.state.teams[m];
    t.faab = 50;
    t.roster = t.roster.filter((r) => r.slot !== "IR");
    t.roster.splice(
      t.roster.findIndex((r) => r.slot === "BN"),
      2,
    );
  }
  await store.putBeta(cur.state, cur.version);
  const [first, second] = (await state()).teams.Noah.roster.filter((r) => r.slot === "BN");
  for (const p of [first, second]) await good("Noah", "drop", { playerId: p.id });
  const claim = (p: typeof first, bid: number) => ({
    player: { id: p.id, name: p.name, pos: p.pos, team: p.team },
    bid,
  });
  await good(ME, "add", claim(first, 12));
  await good(OTHER, "add", claim(first, 7));
  await good(ME, "add", claim(second, 45)); // more than he has left once he wins the first
  const clears = Math.max(...Object.values((await state()).onWaivers).map((w) => w.until)) + 1;
  await settle(store, clears);

  const waivers = async (m: string) => (await logOf(m)).filter((e) => e.at === clears && e.kind === "waivers");
  const who = (p: typeof first) => `${p.name} (${p.pos}, ${p.team})`;
  expect(await waivers(ME)).toMatchObject([
    {
      by: null,
      text: `Waiver claim failed: ${who(second)} for $45`,
      detail: expect.stringContaining("not enough FAAB"),
    },
    { by: null, text: `Waiver claim won: ${who(first)} for $12` },
  ]);
  expect((await logOf(ME))[0]).toMatchObject({ text: "FAAB went from $50 to $38", detail: `$12 on ${first.name}` });
  expect(await waivers(OTHER)).toMatchObject([
    { text: `Waiver claim lost: ${who(first)} for $7`, detail: `${ME} got him for $12` },
  ]);
  expect(await waivers("Raymond")).toEqual([]);
});

test("trade offers, answers and refusals are in both logs, without the messages", async () => {
  const s = await state();
  const [a, b] = [ME, OTHER].map((m) => s.teams[m].roster.find((r) => r.slot === "BN")!);
  const offer = {
    to: OTHER,
    give: { players: [a.id], picks: [], faab: 2 },
    get: { players: [b.id], picks: [], faab: 0 },
  };
  await good(ME, "trade", { ...offer, note: "secret words" });
  expect((await logOf(ME))[0]).toMatchObject({
    text: `Sent a trade offer to ${OTHER}`,
    detail: `Sends ${a.name}, $2 FAAB. Gets ${b.name}.`,
  });
  expect((await logOf(OTHER))[0]).toMatchObject({ by: ME, text: `Got a trade offer from ${ME}` });
  const id = (await state()).trades[0].id;
  await good(OTHER, "trade-message", { tradeId: id, text: "secret words" });
  await good(OTHER, "trade-respond", { tradeId: id, action: "accept" });
  expect(await texts(OTHER)).toContain(`Accepted ${ME}'s trade offer`);
  expect(await texts(ME)).toContain(`${OTHER} accepted your trade offer`);
  expect(JSON.stringify([await logOf(ME), await logOf(OTHER)])).not.toContain("secret words");
  expect((await texts("Raymond")).length).toBe(1); // only his starting point

  await act(OTHER, "trade-respond", { tradeId: id, action: "reject" });
  expect((await logOf(OTHER))[0]).toMatchObject({ refused: true, detail: "That trade isn't open anymore." });
});

test("the commissioner's changes are in his log and the team's", async () => {
  await good("Isaiah", "set-faab", { manager: ME, faab: 77 });
  expect((await logOf(ME))[0]).toMatchObject({
    by: "Isaiah",
    text: expect.stringMatching(/^FAAB went from \$\d+ to \$77$/),
    detail: "the commissioner's change",
  });
  expect((await logOf("Isaiah"))[0].text).toBe("Commissioner: Set a team's FAAB");
});

test("side bets are in both sides' logs, in the beta and Second Season", async () => {
  await placeBet(store, ME, { week: 17, kind: "top", pick: "Isaiah", side: "yes", amount: 5 });
  const bet = (await store.listBets())[0];
  expect(bet).toBeDefined();
  expect((await texts(ME))[0]).toBe("Put up a $5 side bet");
  await counterBet(store, OTHER, bet.id, { amount: 8, seen: 5 });
  await acceptBet(store, ME, bet.id, 8);
  expect((await texts(OTHER)).slice(0, 2)).toEqual([`${ME} took the $8 bet`, "Countered at $8 (it was $5)"]);
  expect(((await getActions(secondStore(store), ME)).body.entries as ActionEntry[])[0].text).toBe("Took the $8 bet");
  expect((await cancelBet(store, ME, bet.id)).status).toBe(403);
});

test("seals entries before filing them, and holds them if it can't", async () => {
  process.env.WAIVER_RECORD_BUCKET = "bucket";
  mockPut.mockResolvedValue(null);
  const before = (await store.newActions("BETA")).length;
  await sealActions(store);
  // The day it starts, each team's starting point goes in once.
  const waiting = (await store.newActions("BETA")).length;
  expect(waiting).toBeGreaterThanOrEqual(before);
  await sealActions(store);
  expect((await store.newActions("BETA")).length).toBe(waiting);

  mockPut.mockImplementation(async (_bucket: string, _key: string, body: string) => body);
  const all = await texts(ME);
  await sealActions(store);
  expect(await store.newActions("BETA")).toEqual([]);
  expect(await texts(ME)).toEqual(all);
  expect(mockPut.mock.lastCall![1]).toMatch(/^actions\/beta\/\d{4}-\d{2}\/.+\.json$/);
  delete process.env.WAIVER_RECORD_BUCKET;
});
