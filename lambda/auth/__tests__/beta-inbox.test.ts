/**
 * @jest-environment node
 *
 * What the inbox reads from the league: a waiver win names the managers whose claims lost to it.
 */
import seed from "../../../public/beta/seed.json";
import { ACTIVE_SIZE, type BetaSeed, type BetaState } from "../../../src/lib/beta/types";
import { inboxFor } from "../../../src/lib/inbox";
import { viewFor } from "../../../src/lib/beta/engine";
import { betaAction, settle } from "../beta";
import { createMemoryStore } from "../memory";
import type { AuthStore } from "../core";

jest.mock("../beta-games", () => ({ startedTeams: async () => new Set() }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
// Everyone in an IR spot in the seed (Yahoo's rosters) is on IR, as on Yahoo: a healthy player there would
// block the claims this test makes.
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

beforeEach(async () => {
  store = createMemoryStore();
  await act("Isaiah", "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 });
});

test("a waiver win names whose claims it beat, and their inboxes say so", async () => {
  const dropped = (await state()).teams.Isaiah.roster.find((r) => r.slot === "BN")!;
  expect(errorOf(await act("Isaiah", "drop", { playerId: dropped.id }))).toBe("");
  for (const [manager, bid] of [
    ["Jonathan", 7],
    ["Chris", 3],
  ] as const) {
    await act("Isaiah", "set-faab", { manager, faab: 100 });
    const t = (await state()).teams[manager];
    const full = t.roster.filter((r) => r.slot !== "IR").length >= ACTIVE_SIZE;
    expect(
      errorOf(
        await act(manager, "add", {
          player: dropped,
          bid,
          dropId: full ? t.roster.find((r) => r.slot === "BN")!.id : null,
        }),
      ),
    ).toBe("");
  }
  // Waivers settle on their own once their time is up.
  const s = (await store.getBeta())!;
  s.state.onWaivers[dropped.id].until = Date.now() - 1;
  await store.putBeta(s.state, s.version);
  await settle(store, Date.now());

  const won = (await state()).log.find((l) => l.kind === "waiver" && l.text.startsWith("Jonathan won"))!;
  expect(won.losers).toEqual(["Chris"]);
  // Everyone's bid shows on the win.
  expect(won.bids).toEqual([
    { manager: "Jonathan", bid: 7 },
    { manager: "Chris", bid: 3 },
  ]);
  const now = Date.now();
  // One item for the run, with how each claim went.
  const chris = inboxFor("Chris", { state: await state(), now }).find((i) => i.key.startsWith("waiver-run-"))!;
  expect(chris.text).toBe("Your waiver claim didn't go through.");
  expect(chris.lines).toEqual([
    {
      outcome: "lost",
      text: `${dropped.name} (${dropped.pos} · ${dropped.team}): Jonathan got him for $7. You bid $3.`,
    },
  ]);
  const jonathan = inboxFor("Jonathan", { state: await state(), now })[0];
  expect(jonathan.text).toBe(`Waivers cleared: you got ${dropped.name}.`);
  expect(jonathan.lines?.[0]).toMatchObject({ outcome: "won" });
  // Nobody else sees your report.
  expect(Object.keys(viewFor(await state(), "Chris").waiverRuns ?? {})).toEqual(["Chris"]);
});

/** Isaiah drops bench players onto waivers, and the claims on them are run at once. */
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
async function runWaivers(...players: { id: string }[]) {
  const s = (await store.getBeta())!;
  for (const p of players) s.state.onWaivers[p.id].until = Date.now() - 1;
  await store.putBeta(s.state, s.version);
  await settle(store, Date.now());
}

test("in the beta too, the highest bid wins a player even when it isn't the bidder's first claim", async () => {
  const [a, b] = await dropBench(2);
  await claim("Jonathan", a, 1, 0);
  await claim("Jonathan", b, 50, 1);
  await claim("Chris", b, 10, 0);
  await runWaivers(a, b);
  const teams = (await state()).teams;
  const has = (m: string, id: string) => teams[m].roster.some((r) => r.id === id);
  expect(has("Jonathan", b.id)).toBe(true);
  expect(has("Jonathan", a.id)).toBe(true);
  expect(has("Chris", b.id)).toBe(false);
});

test("the rolling list only moves when it breaks a tie", async () => {
  const [a] = await dropBench(1);
  const before = (await state()).waiverPriority;
  // No tie: the winner keeps his spot.
  await claim("Jonathan", a, 5, 0);
  await claim("Chris", a, 2, 0);
  await runWaivers(a);
  expect((await state()).waiverPriority).toEqual(before);
  // A tie: whoever is higher on the list wins, and goes to the back.
  const [b] = await dropBench(1);
  await claim("Jonathan", b, 3, 0);
  await claim("Chris", b, 3, 0);
  await runWaivers(b);
  const first = before.indexOf("Jonathan") < before.indexOf("Chris") ? "Jonathan" : "Chris";
  expect((await state()).teams[first].roster.some((r) => r.id === b.id)).toBe(true);
  const after = (await state()).waiverPriority;
  expect(after[after.length - 1]).toBe(first);
  expect(after.filter((m) => m !== first)).toEqual(before.filter((m) => m !== first));
});
