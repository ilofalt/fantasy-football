/**
 * @jest-environment node
 *
 * The league chat and reactions: a reaction to a trade, a pickup or a lineup posts its line to the chat,
 * built by the server from the league itself.
 */
import seed from "../../../public/beta/seed.json";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import { moveTarget } from "../../../src/lib/beta/chat";
import { betaAction } from "../beta";
import { deleteChat, getChat, postChat } from "../beta-chat";
import { setSender } from "../beta-push";
import type { AuthStore } from "../core";
import { createMemoryStore } from "../memory";

jest.mock("../beta-games", () => ({ startedTeams: async () => new Set() }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => ({}) }));

let store: AuthStore;
let sent: string[];
const league = async () => (await store.getBeta())!.state as BetaState;
const messages = async () => (await getChat(store)).body.messages as { text: string; manager: string; reaction?: string; target?: { label: string; key: string } }[];

beforeEach(async () => {
  store = createMemoryStore();
  sent = [];
  setSender(async (_to, data) => void sent.push(JSON.parse(data).type));
  await store.addSocket({ id: "c1", manager: "Daniel", at: Date.now() });
  await betaAction(store, "Isaiah", "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 });
  sent = [];
});
afterAll(() => setSender(null));

test("plain messages post, and open pages are told", async () => {
  const r = await postChat(store, "Daniel", { text: "  hello league  " });
  expect(r.status).toBe(200);
  expect(await messages()).toMatchObject([{ manager: "Daniel", text: "hello league" }]);
  expect(sent).toEqual(["chat"]);
  expect((await postChat(store, "Daniel", { text: "   " })).status).toBe(400);
});

test("a reaction to someone's lineup reads like 'Daniel laughed at Nicholas starting ...'", async () => {
  const s = await league();
  const starter = s.teams.Nicholas.roster.find((r) => r.slot !== "BN" && r.slot !== "IR")!;
  const r = await postChat(store, "Daniel", {
    reaction: "laugh",
    text: "lol",
    target: { kind: "lineup", week: s.week, manager: "Nicholas", playerId: starter.id, name: "Someone Else", slot: "BN" },
  });
  expect(r.status).toBe(200);
  const [m] = await messages();
  // The server uses the league's own name and slot, not what the page sent.
  expect(m.target?.label).toBe(`Nicholas starting ${starter.name}`);
  expect(m.reaction).toBe("laugh");
  expect(m.text).toBe("lol");
});

test("a reaction to a pickup from the log", async () => {
  const s = await league();
  const drop = s.teams.Raymond.roster.find((r) => r.slot === "BN")!;
  expect((await betaAction(store, "Raymond", "drop", { playerId: drop.id })).status).toBe(200);
  const entry = (await league()).log[0];
  const target = moveTarget(await league(), entry)!;
  expect(target).toMatchObject({ kind: "move" });
  await postChat(store, "Isaiah", { reaction: "clown", target });
  expect((await messages())[0].target?.label).toBe(`Raymond dropping ${drop.name}`);
});

test("reactions need something real to point at", async () => {
  expect((await postChat(store, "Daniel", { reaction: "laugh" })).status).toBe(400);
  expect((await postChat(store, "Daniel", { reaction: "laugh", target: { kind: "trade", id: "nope" } })).status).toBe(400);
  expect((await postChat(store, "Daniel", { reaction: "laugh", target: { kind: "move", at: 1, text: "Daniel added Nobody (QB · NE)." } })).status).toBe(400);
});

test("only the sender (or the commissioner) can delete a message", async () => {
  await postChat(store, "Daniel", { text: "first" });
  const [m] = (await getChat(store)).body.messages as { id: string }[];
  expect((await deleteChat(store, "Raymond", m.id, false)).status).toBe(400);
  expect((await deleteChat(store, "Isaiah", m.id, true)).status).toBe(200);
  expect(await messages()).toEqual([]);
});
