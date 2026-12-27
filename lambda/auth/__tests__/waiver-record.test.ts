/**
 * @jest-environment node
 *
 * The waiver record: the moment waivers close, before anything is settled, every manager's claims (in his
 * own order), the rolling list and each team's FAAB are written to storage nobody can change. If that
 * can't be done, the waivers wait.
 */
import { createHash } from "node:crypto";
import seed from "../../../public/beta/seed.json";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import type { WaiverRecord } from "../../../src/lib/beta/engine";
import { betaAction, settle } from "../beta";
import { createMemoryStore } from "../memory";
import { setWaiverSealer } from "../waiver-record";
import type { AuthStore } from "../core";

jest.mock("../beta-games", () => ({ startedTeams: async () => new Set() }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
// Everyone in an IR spot in the seed is on IR, as on Yahoo, so the claims here aren't blocked by IR.
jest.mock("../beta-news", () => {
  const actual = jest.requireActual("../beta-news");
  const rosters = Object.values(jest.requireActual("../../../public/beta/seed.json").teams) as {
    roster: { name: string; slot: string }[];
  }[];
  const injuries = Object.fromEntries(
    rosters
      .flatMap((t) => t.roster)
      .filter((r) => r.slot === "IR")
      .map((r) => [actual.nameKey(r.name), { status: "Injured Reserve", detail: "", comment: "" }]),
  );
  return { ...actual, loadInjuries: async () => injuries };
});

let store: AuthStore;
const state = async (): Promise<BetaState> => (await store.getBeta())!.state;
const act = (manager: string, action: string, body: Record<string, unknown> = {}) =>
  betaAction(store, manager, action, body);
const errorOf = (r: { body: unknown }) => (r.body as { error?: string }).error ?? "";

/** What was written, by key, in the order it was written. */
let written: { key: string; body: string }[];
beforeEach(async () => {
  written = [];
  setWaiverSealer(async (key, body) => {
    written.push({ key, body });
    return { key, sha256: createHash("sha256").update(body).digest("hex") };
  });
  store = createMemoryStore();
  await act("Isaiah", "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 });
});
afterAll(() => setWaiverSealer(undefined));

async function dropBench(n: number) {
  const bench = (await state()).teams.Isaiah.roster.filter((r) => r.slot === "BN").slice(0, n);
  for (const r of bench) expect(errorOf(await act("Isaiah", "drop", { playerId: r.id }))).toBe("");
  return bench;
}
async function claim(manager: string, player: { id: string }, bid: number, drop: number) {
  await act("Isaiah", "set-faab", { manager, faab: 100 });
  const t = (await state()).teams[manager];
  const dropId = t.roster.filter((r) => r.slot === "BN")[drop].id;
  expect(errorOf(await act(manager, "add", { player, bid, dropId }))).toBe("");
}
/** The waivers on these players close now. */
async function close(...players: { id: string }[]) {
  const s = (await store.getBeta())!;
  const at = Date.now() - 1;
  for (const p of players) s.state.onWaivers[p.id].until = at;
  await store.putBeta(s.state, s.version);
  return at;
}

test("when waivers close, everyone's claims, the rolling list and FAAB are written before anything is settled", async () => {
  const [a, b] = await dropBench(2);
  await claim("Jonathan", a, 1, 0);
  await claim("Jonathan", b, 50, 1);
  await claim("Chris", b, 10, 0);
  // Before they close, nothing is written.
  await settle(store, Date.now());
  expect(written).toEqual([]);

  const before = await state();
  const closedAt = await close(a, b);
  await settle(store, Date.now());

  expect(written).toHaveLength(1);
  const record = JSON.parse(written[0].body) as WaiverRecord;
  expect(written[0].key).toBe(
    `beta/${before.season}/week-${before.week}/${new Date(closedAt).toISOString().replace(/[:.]/g, "-")}.json`,
  );
  expect(record.closed).toBe(new Date(closedAt).toISOString());
  // Every manager is in it, with his claims in his own order.
  expect(Object.keys(record.claims).sort()).toEqual(Object.keys(before.teams).sort());
  expect(record.claims.Jonathan.map((c) => [c.order, c.player.id, c.bid])).toEqual([
    [1, a.id, 1],
    [2, b.id, 50],
  ]);
  expect(record.claims.Chris.map((c) => [c.order, c.player.id, c.bid])).toEqual([[1, b.id, 10]]);
  expect(record.claims.Chris[0].drop?.name).toBe(before.teams.Chris.roster.filter((r) => r.slot === "BN")[0].name);
  expect(record.claims.Isaiah).toEqual([]);
  // The rolling list and the FAAB as they were before the run: Jonathan hasn't paid yet.
  expect(record.waiverOrder).toEqual(before.waiverPriority);
  expect(record.faab.Jonathan).toBe(100);

  // Then the run: Jonathan won both, and paid.
  const after = await state();
  expect(after.claims).toEqual([]);
  expect(after.teams.Jonathan.faab).toBe(49);
  // The league's log has the file's SHA-256, so anyone can check a copy against it.
  const sha = createHash("sha256").update(written[0].body).digest("hex");
  expect(after.log.some((l) => l.text.includes(`SHA-256 ${sha}`))).toBe(true);
  // The record didn't change and isn't written again.
  await settle(store, Date.now());
  expect(written).toHaveLength(1);
});

test("if the record can't be written, the waivers wait, and run once it can be", async () => {
  const [a] = await dropBench(1);
  await claim("Jonathan", a, 5, 0);
  await close(a);

  setWaiverSealer(async () => null);
  await settle(store, Date.now());
  // Nothing happened: the claim is still there and nobody paid.
  expect((await state()).claims).toHaveLength(1);
  expect((await state()).teams.Jonathan.faab).toBe(100);

  setWaiverSealer(async (key, body) => {
    written.push({ key, body });
    return { key, sha256: "x" };
  });
  await settle(store, Date.now());
  expect(written).toHaveLength(1);
  expect((await state()).claims).toEqual([]);
  expect((await state()).teams.Jonathan.roster.some((r) => r.id === a.id)).toBe(true);
});

test("a manager can't add a claim to a run that has closed", async () => {
  const [a, b] = await dropBench(2);
  await claim("Jonathan", a, 5, 0);
  await close(a);
  // His next request settles the run first (and writes the record), so a late claim isn't in it.
  await claim("Chris", b, 3, 0);
  expect(written).toHaveLength(1);
  const record = JSON.parse(written[0].body) as WaiverRecord;
  expect(record.claims.Chris).toEqual([]);
  expect((await state()).claims.map((c) => c.manager)).toEqual(["Chris"]);
});
