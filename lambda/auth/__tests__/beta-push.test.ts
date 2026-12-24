/**
 * @jest-environment node
 *
 * Live updates: open beta pages get a short "this changed" note when something happens, and only then.
 */
import seed from "../../../public/beta/seed.json";
import type { BetaSeed } from "../../../src/lib/beta/types";
import { betaAction, getBeta, tick } from "../beta";
import { broadcast, MAX_GUESTS, setSender } from "../beta-push";
import type { AuthStore } from "../core";
import { route, socket } from "../handler";
import { createMemoryStore } from "../memory";

let injuries: Record<string, { status: string }> = {};
jest.mock("../beta-games", () => ({ startedTeams: async () => new Set() }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => injuries }));

const ME = "Isaiah"; // also the commissioner
let store: AuthStore;
let sent: { to: string; msg: { type: string; version?: number } }[];
let gone: Set<string>;
const act = (action: string, body: Record<string, unknown> = {}) => betaAction(store, ME, action, body);

beforeEach(async () => {
  injuries = {};
  store = createMemoryStore();
  sent = [];
  gone = new Set();
  setSender(async (to, data) => {
    if (gone.has(to)) throw Object.assign(new Error("gone"), { name: "GoneException" });
    sent.push({ to, msg: JSON.parse(data) });
  });
  await act("init", { seed: seed as unknown as BetaSeed, draftYear: 2027 });
  // The first check fills in the scores from before the beta.
  await tick(store);
  sent = [];
});
afterAll(() => setSender(null));

const connect = (id: string, cookie?: string) =>
  socket(store, {
    headers: cookie ? { Cookie: cookie } : {},
    requestContext: { eventType: "CONNECT", connectionId: id },
  });

describe("beta live updates", () => {
  it("lets pages nobody is logged in on connect, up to a limit, and forgets a page when it disconnects", async () => {
    expect((await connect("guest0")).statusCode).toBe(200);
    expect((await store.getSockets()).sockets).toEqual([expect.objectContaining({ id: "guest0", manager: "" })]);
    for (let i = 1; i < MAX_GUESTS; i++) await connect(`guest${i}`);
    expect((await connect("one-too-many")).statusCode).toBe(429);
    for (let i = 0; i < MAX_GUESTS; i++)
      await socket(store, { requestContext: { eventType: "DISCONNECT", connectionId: `guest${i}` } });
    expect((await store.getSockets()).sockets).toEqual([]);

    const signup = await route(store, {
      rawPath: "/api/auth/signup",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "me@example.com", password: "pw12", manager: ME }),
      requestContext: { http: { method: "POST" } },
    });
    const cookie = signup.cookies![0].split(";")[0];
    expect((await connect("page1", cookie)).statusCode).toBe(200);
    expect((await store.getSockets()).sockets).toEqual([expect.objectContaining({ id: "page1", manager: ME })]);

    await socket(store, { requestContext: { eventType: "DISCONNECT", connectionId: "page1" } });
    expect((await store.getSockets()).sockets).toEqual([]);
  });

  it("tells every open page the new version when a change is saved", async () => {
    await store.addSocket({ id: "a", manager: ME, at: Date.now() });
    await store.addSocket({ id: "b", manager: "Chris", at: Date.now() });
    const version = (await store.getBeta())!.version;

    const mine = (await store.getBeta())!.state.teams[ME].roster.find((r) => r.slot === "BN")!;
    await act("drop", { playerId: mine.id });

    expect(sent).toEqual([
      { to: "a", msg: { type: "beta", version: version + 1 } },
      { to: "b", msg: { type: "beta", version: version + 1 } },
    ]);
  });

  it("sends live scores to every page, and league changes only to logged-in ones", async () => {
    await store.addSocket({ id: "a", manager: ME, at: Date.now() });
    await store.addSocket({ id: "guest", manager: "", at: Date.now() });
    await broadcast(store, { type: "live" });
    const mine = (await store.getBeta())!.state.teams[ME].roster.find((r) => r.slot === "BN")!;
    await act("drop", { playerId: mine.id });
    expect(sent.map((s) => [s.to, s.msg.type])).toEqual([
      ["a", "live"],
      ["guest", "live"],
      ["a", "beta"],
    ]);
  });

  it("sends nothing when a change is refused or nothing changed", async () => {
    await store.addSocket({ id: "a", manager: ME, at: Date.now() });
    await act("drop", { playerId: "not-a-player" });
    await getBeta(store, ME);
    await tick(store);
    expect(sent).toEqual([]);
  });

  it("forgets pages that have gone", async () => {
    await store.addSocket({ id: "a", manager: ME, at: Date.now() });
    await store.addSocket({ id: "old", manager: ME, at: Date.now() });
    gone.add("old");
    const mine = (await store.getBeta())!.state.teams[ME].roster.find((r) => r.slot === "BN")!;
    await act("drop", { playerId: mine.id });
    expect((await store.getSockets()).sockets.map((s) => s.id)).toEqual(["a"]);
  });

  it("the minute check settles what came due (a waiver clearing) and tells open pages", async () => {
    await store.addSocket({ id: "a", manager: ME, at: Date.now() });
    const mine = (await store.getBeta())!.state.teams[ME].roster.find((r) => r.slot === "BN")!;
    await act("drop", { playerId: mine.id });
    expect(Object.keys((await store.getBeta())!.state.onWaivers)).toContain(mine.id);
    sent = [];

    // Pages connect again every couple of hours; this one is fresh at the time of the check.
    const later = Date.now() + 4 * 24 * 3_600_000;
    await store.addSocket({ id: "a", manager: ME, at: later });
    await tick(store, later);
    const after = await store.getBeta();
    expect(Object.keys(after!.state.onWaivers)).not.toContain(mine.id);
    expect(sent).toEqual([{ to: "a", msg: { type: "beta", version: after!.version } }]);
  });

  it("tells open pages when the injury report changes, and not before", async () => {
    await store.addSocket({ id: "a", manager: ME, at: Date.now() });
    injuries = { "joe burrow": { status: "Questionable" } };
    await tick(store); // first look: just remembers it
    await tick(store); // same report: nothing to say
    expect(sent).toEqual([]);

    injuries = { "joe burrow": { status: "Out" } };
    await tick(store);
    expect(sent).toEqual([{ to: "a", msg: { type: "injuries" } }]);
  });

  it("settles waivers with no page open, and has nobody to tell", async () => {
    const mine = (await store.getBeta())!.state.teams[ME].roster.find((r) => r.slot === "BN")!;
    await act("drop", { playerId: mine.id });
    injuries = { "joe burrow": { status: "Out" } };
    await tick(store, Date.now() + 4 * 24 * 3_600_000);
    expect(Object.keys((await store.getBeta())!.state.onWaivers)).not.toContain(mine.id);
    expect((await store.getSockets()).seen).toEqual({});
    expect(sent).toEqual([]);
  });
});
