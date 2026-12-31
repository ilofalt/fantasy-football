/**
 * @jest-environment node
 *
 * The chat as it happens: open pages get each change itself (with the chat's version, so a page that
 * missed one can tell), a message keeps the id the page gave it, and anyone @-named, or whose lineup, move
 * or trade gets a reaction, gets a notification.
 */
import { MANAGERS_BY_TEAM } from "../../../src/content/managers";
import seed from "../../../public/beta/seed.json";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import {
  mentionParts,
  mentionsIn,
  mergeChat,
  ownersOf,
  type ChatMessage,
  type ChatPush,
} from "../../../src/lib/beta/chat";
import { betaAction } from "../beta";
import { chatNotes, deleteChat, editChat, postChat, reactChat } from "../beta-chat";
import { setSender } from "../beta-push";
import type { AuthStore } from "../core";
import { createMemoryStore } from "../memory";

jest.mock("../beta-games", () => ({ startedTeams: async () => new Set() }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => ({}) }));
const mockNotes: { to: string; title: string; body: string; url: string }[] = [];
jest.mock("../notify", () => ({
  ...jest.requireActual("../notify"),
  deliver: async (_: unknown, notes: typeof mockNotes) => void mockNotes.push(...notes),
}));

let store: AuthStore;
let pushed: { to: string; msg: ChatPush }[];
const league = async () => (await store.getBeta())!.state as BetaState;

beforeEach(async () => {
  store = createMemoryStore();
  pushed = [];
  mockNotes.length = 0;
  setSender(async (to, data) => void pushed.push({ to, msg: JSON.parse(data) }));
  await store.addSocket({ id: "daniel", manager: "Daniel", at: Date.now() });
  await store.addSocket({ id: "guest", manager: "", at: Date.now() });
  await betaAction(store, "Isaiah", "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 });
  // Trades all season: these tests run on today's date, past this season's trade deadline.
  await betaAction(store, "Isaiah", "settings", { tradeDeadline: "none" });
  pushed = [];
});
afterAll(() => setSender(null));

describe("open pages", () => {
  it("get each message itself with the chat's version, a deleted one by id, and a reaction as the changed message", async () => {
    await postChat(store, "Daniel", { text: "first" });
    await postChat(store, "Chris", { text: "second" });
    expect(pushed.map((p) => [p.to, p.msg.version, p.msg.prev, p.msg.upsert?.map((m) => m.text)])).toEqual([
      ["daniel", 1, 0, ["first"]],
      ["daniel", 2, 1, ["second"]],
    ]);
    const second = pushed[1].msg.upsert![0];
    pushed = [];
    await reactChat(store, "Daniel", second.id, "fire");
    expect(pushed[0].msg).toMatchObject({ version: 3, prev: 2, remove: [] });
    expect(pushed[0].msg.upsert).toEqual([{ ...second, reactions: { Daniel: "fire" } }]);
    pushed = [];
    await deleteChat(store, "Chris", second.id, false);
    expect(pushed[0].msg).toMatchObject({ type: "chat", version: 4, prev: 3, upsert: [], remove: [second.id] });
  });

  it("nobody logged in gets none of it", async () => {
    await postChat(store, "Daniel", { text: "hello" });
    expect(pushed.some((p) => p.to === "guest")).toBe(false);
  });

  it("can put a change over what they have and end up with the same chat", async () => {
    const shown: ChatMessage[] = [];
    let page = shown;
    for (const text of ["a", "b", "c"]) await postChat(store, "Daniel", { text });
    await deleteChat(store, "Daniel", pushed[1].msg.upsert![0].id, false);
    for (const { msg } of pushed) page = mergeChat(page, msg.upsert ?? [], msg.remove ?? []);
    expect(page.map((m) => m.text)).toEqual(["a", "c"]);
  });
});

describe("editing a message", () => {
  const post = async (manager: string, text: string) =>
    ((await postChat(store, manager, { text }, 1000)).body.messages as ChatMessage[]).at(-1)!;

  it("changes its text, keeps every earlier version, and tells open pages", async () => {
    const m = await post("Daniel", "Ray is going 8-6");
    pushed = [];
    await editChat(store, "Daniel", m.id, "  Ray is going 9-5  ", 2000);
    await editChat(store, "Daniel", m.id, "Ray is going 11-3", 3000);
    const [after] = pushed.at(-1)!.msg.upsert!;
    expect(after).toMatchObject({
      id: m.id,
      at: 1000,
      text: "Ray is going 11-3",
      editedAt: 3000,
      edits: [
        { text: "Ray is going 8-6", at: 1000 },
        { text: "Ray is going 9-5", at: 2000 },
      ],
    });
    // The same text again changes nothing.
    pushed = [];
    expect((await editChat(store, "Daniel", m.id, "Ray is going 11-3", 4000)).status).toBe(200);
    expect(pushed).toHaveLength(0);
  });

  it("is only for your own message, and needs something to say", async () => {
    const m = await post("Daniel", "mine");
    expect((await editChat(store, "Chris", m.id, "not yours")).status).toBe(400);
    expect((await editChat(store, "Isaiah", m.id, "not even the commissioner's")).status).toBe(400);
    expect((await editChat(store, "Daniel", m.id, "   ")).status).toBe(400);
    expect((await editChat(store, "Daniel", "nope00000000", "gone")).status).toBe(400);
  });

  it("tells only who is newly @-named", async () => {
    const m = await post("Daniel", "@Chris look at this");
    mockNotes.length = 0;
    await editChat(store, "Daniel", m.id, "@Chris and @Raymond look at this");
    expect(mockNotes.map((n) => [n.to, n.title])).toEqual([["Raymond", "Daniel mentioned you"]]);
  });
});

describe("a message's id", () => {
  it("is the one the page made, and sending the same message again doesn't post it twice", async () => {
    const body = { id: "0123456789ab", text: "once" };
    const first = await postChat(store, "Daniel", body);
    expect((first.body.messages as ChatMessage[])[0].id).toBe("0123456789ab");
    const again = await postChat(store, "Daniel", body);
    expect(again.status).toBe(200);
    expect(again.body.messages).toHaveLength(1);
    expect(pushed).toHaveLength(1);
    // Someone else's id, or one that isn't an id, doesn't take over a message.
    expect((await postChat(store, "Chris", body)).status).toBe(400);
    const other = await postChat(store, "Chris", { id: "not an id", text: "mine" });
    expect((other.body.messages as ChatMessage[])[1].id).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe("notifications", () => {
  it("tell whoever's @-named, once each, in any case, but not the sender", async () => {
    await postChat(store, "Daniel", { text: "@chris you and @CHRIS and @Daniel and @nobody and @lanny" });
    expect(mockNotes).toEqual([
      expect.objectContaining({ to: "Chris", title: "Daniel mentioned you", url: "/#chat", sound: "mention" }),
      expect.objectContaining({ to: "lanny", title: "Daniel mentioned you" }),
    ]);
    expect(mockNotes[0].body).toBe("@chris you and @CHRIS and @Daniel and @nobody and @lanny");
  });

  it("tell the manager whose lineup gets a reaction, but not when it's your own", async () => {
    const s = await league();
    const starter = s.teams.Nicholas.roster.find((r) => r.slot !== "BN" && r.slot !== "IR")!;
    const target = { kind: "lineup", week: s.week, manager: "Nicholas", playerId: starter.id };
    await postChat(store, "Daniel", { reaction: "laugh", text: "lol", target });
    expect(mockNotes).toEqual([
      {
        to: "Nicholas",
        title: `😂 Daniel laughed at Nicholas starting ${starter.name}`,
        body: "lol",
        url: "/#chat",
        sound: "chat",
      },
    ]);
    mockNotes.length = 0;
    await postChat(store, "Nicholas", { reaction: "fire", target });
    expect(mockNotes).toEqual([]);
  });

  it("tell everyone in a trade that gets a reaction, and whoever made a move", async () => {
    const s = await league();
    const mine = s.teams.Nicholas.roster.find((r) => r.slot === "BN")!;
    const theirs = s.teams.Raymond.roster.find((r) => r.slot === "BN")!;
    await betaAction(store, "Nicholas", "trade", {
      legs: [
        { from: "Nicholas", to: "Raymond", players: [mine.id], picks: [], faab: 0 },
        { from: "Raymond", to: "Nicholas", players: [theirs.id], picks: [], faab: 0 },
      ],
    });
    const trade = (await league()).trades.at(-1)!;
    await postChat(store, "Daniel", { reaction: "trash", target: { kind: "trade", id: trade.id } });
    expect(mockNotes.map((n) => n.to).sort()).toEqual(["Nicholas", "Raymond"]);

    mockNotes.length = 0;
    const drop = (await league()).teams.Chris.roster.find((r) => r.slot === "BN")!;
    await betaAction(store, "Chris", "drop", { playerId: drop.id });
    const entry = (await league()).log[0];
    await postChat(store, "Daniel", { reaction: "clown", target: { kind: "move", at: entry.at, text: entry.text } });
    expect(mockNotes).toEqual([
      expect.objectContaining({ to: "Chris", title: `🤡 Daniel clowned Chris dropping ${drop.name}` }),
    ]);
  });

  it("open Second Season's own chat from there, and say nothing for a news story", () => {
    const m: ChatMessage = { id: "x", at: 0, manager: "Daniel", text: "hey @Isaiah" };
    expect(chatNotes(m, null, "ss")).toEqual([expect.objectContaining({ to: "Isaiah", url: "/ss.html#chat" })]);
    const news: ChatMessage = {
      ...m,
      text: "",
      reaction: "eyes",
      target: { kind: "news", key: "news:1:a", label: "the news on Josh Allen" },
    };
    expect(chatNotes(news, null)).toEqual([]);
  });

  it("finds names and owners the way the chat shows them", () => {
    expect(mentionsIn("@Daniel, @daniel's email@x.com @Dan (@x)", ["Daniel", "x"])).toEqual(["Daniel", "x"]);
    expect(mentionParts("hi @daniel's pick, email@x.com", ["Daniel", "x"])).toEqual([
      "hi ",
      { who: "Daniel" },
      "'s pick, email@x.com",
    ]);
    expect(
      ownersOf(null, { kind: "recap", key: "recap:3:Ethan", label: "Ethan's Week 3 recap", manager: "Ethan" }),
    ).toEqual(["Ethan"]);
  });
});

describe("@everyone", () => {
  const by = (manager: string, text: string) => chatNotes({ id: "abc", at: 1, manager, text }, null);

  it("from the commissioner, reaches every other manager once", () => {
    const notes = by("Isaiah", "@everyone reopen the app, @Daniel too");
    expect(notes.map((n) => n.to).sort()).toEqual(
      Object.values(MANAGERS_BY_TEAM)
        .filter((m) => m !== "Isaiah")
        .sort(),
    );
    expect(notes[0]).toMatchObject({
      title: "📣 Isaiah to the whole league",
      body: "reopen the app, @Daniel too",
      url: "/#chat/msg-abc",
    });
  });

  it("from anyone else, is just words", () => {
    expect(by("Daniel", "@everyone trade me")).toEqual([]);
    expect(by("Daniel", "@Everyone and @Chris").map((n) => [n.to, n.title])).toEqual([
      ["Chris", "Daniel mentioned you"],
    ]);
  });
});
