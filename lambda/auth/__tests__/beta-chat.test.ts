/**
 * @jest-environment node
 *
 * The league chat and reactions: a reaction to a trade, a pickup or a lineup posts its line to the chat,
 * built by the server from the league itself.
 */
import seed from "../../../public/beta/seed.json";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import { describeTarget, moveTarget, reactionLine } from "../../../src/lib/beta/chat";
import { betaAction } from "../beta";
import {
  chatNotes,
  closePoll,
  deleteChat,
  editChat,
  getChat,
  getChatArchive,
  postChat,
  postReleaseReaction,
  votePoll,
} from "../beta-chat";
import { leagueReleases } from "../../../src/content/releaseNotes";
import { ARCHIVE_BATCH, MAX_CHAT, type ChatMessage } from "../../../src/lib/beta/chat";
import { setSender } from "../beta-push";
import type { AuthStore } from "../core";
import { createMemoryStore } from "../memory";

jest.mock("../beta-games", () => ({ startedTeams: async () => new Set() }));
jest.mock("../beta-live", () => ({ getLive: async () => null }));
jest.mock("../beta-news", () => ({ ...jest.requireActual("../beta-news"), loadInjuries: async () => ({}) }));

let store: AuthStore;
let sent: string[];
const league = async () => (await store.getBeta())!.state as BetaState;
const messages = async () =>
  (await getChat(store)).body.messages as {
    text: string;
    manager: string;
    reaction?: string;
    target?: { label: string; key: string };
  }[];

beforeEach(async () => {
  store = createMemoryStore();
  sent = [];
  setSender(async (_to, data) => void sent.push(JSON.parse(data).type));
  await store.addSocket({ id: "c1", manager: "Daniel", at: Date.now() });
  await betaAction(store, "Isaiah", "init", { seed: seed as unknown as BetaSeed, draftYear: 2027 });
  // Trades all season: these tests run on today's date, past this season's trade deadline.
  await betaAction(store, "Isaiah", "settings", { tradeDeadline: "none" });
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
    target: {
      kind: "lineup",
      week: s.week,
      manager: "Nicholas",
      playerId: starter.id,
      name: "Someone Else",
      slot: "BN",
    },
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

test("a reaction to someone's weekly recap", async () => {
  const { week } = await league();
  await postChat(store, "Isaiah", { reaction: "laugh", target: { kind: "recap", week, manager: "Daniel" } });
  const [m] = await messages();
  expect(m.target).toMatchObject({ label: `Daniel's Week ${week} recap`, key: `recap:${week}:Daniel` });
  expect(reactionLine("Isaiah", m.reaction, m.target!.label)).toBe(`Isaiah laughed at Daniel's Week ${week} recap`);
  expect(reactionLine("Daniel", m.reaction, m.target!.label)).toBe(`Daniel laughed at their own Week ${week} recap`);
  expect(
    (
      await postChat(store, "Isaiah", {
        reaction: "laugh",
        target: { kind: "recap", week: week + 1, manager: "Daniel" },
      })
    ).status,
  ).toBe(400);
  expect(
    (await postChat(store, "Isaiah", { reaction: "laugh", target: { kind: "recap", week, manager: "Nobody" } })).status,
  ).toBe(400);
});

test("a reaction to a schedule swap carries the season's record, not the page's", async () => {
  await postChat(store, "Isaiah", {
    reaction: "laugh",
    target: { kind: "swap", manager: "Raymond", schedule: "Nicholas", record: "14-0" },
  });
  const [m] = await messages();
  expect(m.target).toMatchObject({
    kind: "swap",
    key: "swap:Raymond:Nicholas",
    label: "Raymond going 8-6 with Nicholas's schedule",
    manager: "Raymond",
    schedule: "Nicholas",
  });
  expect(reactionLine("Isaiah", m.reaction, m.target!.label)).toBe(
    "Isaiah laughed at Raymond going 8-6 with Nicholas's schedule",
  );
  await postChat(store, "Isaiah", {
    reaction: "fire",
    target: { kind: "swap", manager: "Matthew", schedule: "Matthew" },
  });
  expect((await messages()).find((x) => x.target?.key === "swap:Matthew:Matthew")?.target?.label).toBe(
    "Matthew's real 12-2 record",
  );
  expect(
    (
      await postChat(store, "Isaiah", {
        reaction: "laugh",
        target: { kind: "swap", manager: "Nobody", schedule: "Nicholas" },
      })
    ).status,
  ).toBe(400);
});

test("a reaction to a release note goes in the chat, one message per manager and note", async () => {
  const r = leagueReleases[0];
  const n = [...r.features, ...r.changes, ...r.fixes][0];
  const note = `${r.version}/${n.title}`;
  const fromRelease = async () => (await messages()).filter((m) => m.target?.key === `release:${note}`);
  await postReleaseReaction(store, "Isaiah", note, "fire");
  expect(await fromRelease()).toMatchObject([{ manager: "Isaiah", reaction: "fire", text: "" }]);
  const [m] = await fromRelease();
  expect(reactionLine("Isaiah", m.reaction, m.target!.label)).toBe(`Isaiah loves the ${n.title} release note`);
  // Another one swaps it; taking it back removes it. Someone else's stays.
  await postReleaseReaction(store, "Isaiah", note, "laugh");
  await postReleaseReaction(store, "Daniel", note, "clown");
  expect((await fromRelease()).map((x) => `${x.manager} ${x.reaction}`)).toEqual(["Isaiah laugh", "Daniel clown"]);
  await postReleaseReaction(store, "Isaiah", note, null);
  expect((await fromRelease()).map((x) => `${x.manager} ${x.reaction}`)).toEqual(["Daniel clown"]);
  // A note that isn't on the list posts nothing.
  await postReleaseReaction(store, "Isaiah", "9.9.9/Nothing", "fire");
  expect(await messages()).toHaveLength(1);
});

test("reactions need something real to point at", async () => {
  expect((await postChat(store, "Daniel", { reaction: "laugh" })).status).toBe(400);
  expect((await postChat(store, "Daniel", { reaction: "laugh", target: { kind: "trade", id: "nope" } })).status).toBe(
    400,
  );
  expect(
    (
      await postChat(store, "Daniel", {
        reaction: "laugh",
        target: { kind: "move", at: 1, text: "Daniel added Nobody (QB · NE)." },
      })
    ).status,
  ).toBe(400);
});

test("a crying reaction to a game's weather posts the saved forecast, not the page's", async () => {
  const start = "2026-12-27T18:00:00.000Z";
  const forecast = {
    start,
    venue: "Soldier Field",
    hours: [{ at: start, word: "Heavy Snow", temp: 24, pop: 90, dir: "NW", wind: 20, gust: 32, day: true }],
    snow: 2,
  };
  await store.putWeather({ season: 2026, type: 2, week: 16, at: 0, games: { GB: forecast, CHI: forecast } });
  const fake = { ...forecast, hours: [{ ...forecast.hours[0], word: "Sunny", temp: 99 }] };
  const target = { kind: "weather", team: "CHI", player: "Caleb Williams", title: "GB @ CHI", start, forecast: fake };
  expect((await postChat(store, "Daniel", { reaction: "cry", text: "my kicker", target })).status).toBe(200);
  const [m] = (await getChat(store)).body.messages as {
    reaction: string;
    target: { label: string; weather: { forecast: typeof forecast } };
  }[];
  expect(m.reaction).toBe("cry");
  // The saved forecast says snow, whatever the page sent.
  expect(m.target.label).toBe("Caleb Williams playing in the snow");
  expect(m.target.weather.forecast.hours[0]).toMatchObject({ word: "Heavy Snow", temp: 24 });
  expect(reactionLine("Daniel", "cry", m.target.label)).toBe(
    "Daniel is crying over Caleb Williams playing in the snow",
  );
  // Without a player it's the game's weather; a name keeps only its letters.
  const state = await league();
  expect(describeTarget(state, { ...target, player: undefined })?.label).toBe("the weather for GB @ CHI");
  expect(describeTarget(state, { ...target, player: "D'Andre <b>Swift</b>" })?.label).toBe(
    "D'Andre bSwiftb playing in high winds",
  );
  const rain = { ...forecast, hours: [{ ...forecast.hours[0], word: "Rain Showers", pop: 70 }] };
  expect(describeTarget(state, { ...target, forecast: rain })?.label).toBe("Caleb Williams playing in rainy weather");
  // A game that isn't in the forecast, or the wrong kickoff, can't be reacted to.
  for (const bad of [
    { ...target, title: "GB @ DET" },
    { ...target, start: "2026-12-28T18:00:00.000Z" },
    { ...target, team: "KC", title: "KC @ CHI" },
  ])
    expect((await postChat(store, "Daniel", { reaction: "cry", target: bad })).status).toBe(400);
});

test("only the sender (or the commissioner) can delete a message", async () => {
  await postChat(store, "Daniel", { text: "first" });
  const [m] = (await getChat(store)).body.messages as { id: string }[];
  expect((await deleteChat(store, "Raymond", m.id, false)).status).toBe(400);
  expect((await deleteChat(store, "Isaiah", m.id, true)).status).toBe(200);
  expect(await messages()).toEqual([]);
});

describe("quick reactions to a message", () => {
  it("adds, swaps and takes back one reaction per manager, without posting a new line", async () => {
    await postChat(store, "Daniel", { text: "Who's starting Tucker?" });
    const [m] = await messages();
    const id = (m as unknown as { id: string }).id;
    const { reactChat } = await import("../beta-chat");
    await reactChat(store, "Raymond", id, "laugh");
    await reactChat(store, "Isaiah", id, "laugh");
    let all = (await getChat(store)).body.messages as { reactions?: Record<string, string> }[];
    expect(all).toHaveLength(1);
    expect(all[0].reactions).toEqual({ Raymond: "laugh", Isaiah: "laugh" });
    await reactChat(store, "Raymond", id, "fire");
    await reactChat(store, "Isaiah", id, "laugh");
    all = (await getChat(store)).body.messages as { reactions?: Record<string, string> }[];
    expect(all[0].reactions).toEqual({ Raymond: "fire" });
    expect((await reactChat(store, "Raymond", id, "nope")).status).toBe(400);
    expect((await reactChat(store, "Raymond", "missing", "fire")).status).toBe(400);
  });

  it("lets anyone react to a trade offer while it's still open", async () => {
    const s = await league();
    const nickBench = s.teams.Nicholas.roster.find((r) => r.slot === "BN")!;
    const allen = s.teams.Raymond.roster.find((r) => r.name === "Josh Allen")!;
    const res = await betaAction(store, "Nicholas", "trade", {
      legs: [
        { from: "Nicholas", to: "Raymond", players: [nickBench.id], picks: [], faab: 0 },
        { from: "Raymond", to: "Nicholas", players: [allen.id], picks: [], faab: 0 },
      ],
    });
    expect(res.status).toBe(200);
    const trade = (await league()).trades.at(-1)!;
    expect(trade.status).toBe("proposed");
    await postChat(store, "Raymond", { reaction: "trash", target: { kind: "trade", id: trade.id } });
    const [m] = (await messages()).slice(-1);
    expect(m.reaction).toBe("trash");
    expect(m.target?.label).toBe("Nicholas's trade offer to Raymond");
  });
});

test("once the chat is a batch over its size, the oldest messages move to their season's archive", async () => {
  // A full chat from last season, then this season's messages on top.
  const last = Date.UTC(2026, 11, 20);
  const filler = Array.from({ length: MAX_CHAT + ARCHIVE_BATCH }, (_, i) => ({
    id: `old${i}`,
    at: last + i,
    manager: "Isaiah",
    text: `old ${i}`,
  }));
  expect(await store.putChat(filler, 0)).toBe(true);
  const r = await postChat(store, "Daniel", { text: "new season" }, Date.UTC(2027, 8, 1));
  expect(r.status).toBe(200);
  const chat = await getChat(store);
  const kept = chat.body.messages as { text: string }[];
  expect(kept).toHaveLength(MAX_CHAT);
  expect(kept.at(-1)!.text).toBe("new season");
  expect(chat.body.archived).toEqual({ "2026": ARCHIVE_BATCH + 1 });
  const archive = await getChatArchive(store, "2026");
  expect((archive.body.messages as { text: string }[]).map((m) => m.text)).toEqual(
    filler.slice(0, ARCHIVE_BATCH + 1).map((m) => m.text),
  );
  expect((await getChatArchive(store, "2027")).body.messages).toEqual([]);
  expect((await getChatArchive(store, "nope")).status).toBe(404);
});

describe("polls", () => {
  const poll = async () => {
    const r = await postChat(store, "Isaiah", {
      text: "Who wins it all?",
      poll: { options: [" Bills ", "Ravens", "Lions"] },
    });
    expect(r.status).toBe(200);
    return (r.body.messages as ChatMessage[]).at(-1)!;
  };
  const pollOf = async (id: string) =>
    ((await getChat(store)).body.messages as ChatMessage[]).find((m) => m.id === id)!.poll!;
  const errorOf = (r: { body: unknown }) => (r.body as { error?: string }).error;

  it("only the commissioner starts one, with a question and 2 to 6 different choices, and it isn't a reaction", async () => {
    expect(errorOf(await postChat(store, "Daniel", { text: "Q?", poll: { options: ["a", "b"] } }))).toBe(
      "Only the commissioner can start a poll.",
    );
    const bad = (body: Record<string, unknown>) => postChat(store, "Isaiah", body).then(errorOf);
    expect(await bad({ text: "", poll: { options: ["a", "b"] } })).toBe("Ask a question.");
    expect(await bad({ text: "Q?", poll: { options: ["a", " "] } })).toBe("Add at least two choices.");
    expect(await bad({ text: "Q?", poll: { options: ["a", "A"] } })).toBe("Each choice has to be different.");
    expect(await bad({ text: "Q?", poll: { options: ["1", "2", "3", "4", "5", "6", "7"] } })).toBe(
      "A poll can have at most 6 choices.",
    );
    expect(await bad({ text: "Q?", reaction: "laugh", poll: { options: ["a", "b"] } })).toMatch(/react/i);
    const m = await poll();
    expect([m.manager, m.text, m.poll]).toEqual([
      "Isaiah",
      "Who wins it all?",
      { options: ["Bills", "Ravens", "Lions"], votes: {} },
    ]);
  });

  it("goes to everyone but the commissioner, to vote", () => {
    const m: ChatMessage = {
      id: "p1",
      at: 1,
      manager: "Isaiah",
      text: "Who wins it all?",
      poll: { options: ["a", "b"], votes: {} },
    };
    const notes = chatNotes(m, null);
    expect(notes).toHaveLength(11);
    expect(notes.some((n) => n.to === "Isaiah")).toBe(false);
    expect(notes[0]).toMatchObject({
      title: "📊 Isaiah started a poll",
      body: "Who wins it all?",
      url: "/#chat/msg-p1",
    });
  });

  it("anyone can vote, change it, or take it back, and open pages see it", async () => {
    const { id } = await poll();
    sent = [];
    expect((await votePoll(store, "Chris", id, 1)).status).toBe(200);
    expect((await votePoll(store, "Isaiah", id, 1)).status).toBe(200);
    expect((await votePoll(store, "Chris", id, 2)).status).toBe(200);
    expect((await pollOf(id)).votes).toEqual({ Chris: 2, Isaiah: 1 });
    expect((await votePoll(store, "Chris", id, null)).status).toBe(200);
    expect((await pollOf(id)).votes).toEqual({ Isaiah: 1 });
    expect(sent.length).toBeGreaterThanOrEqual(3);
    expect(errorOf(await votePoll(store, "Chris", id, 3))).toBe("Pick one of the choices.");
    expect(errorOf(await votePoll(store, "Chris", "nope", 0))).toBe("That poll is gone.");
  });

  it("only the commissioner closes it; then nobody can vote, and it can't be edited", async () => {
    const { id } = await poll();
    expect(errorOf(await editChat(store, "Isaiah", id, "Changed?"))).toMatch(/can't be edited/);
    expect(errorOf(await closePoll(store, "Chris", id, false))).toBe("Only the commissioner can close a poll.");
    expect((await closePoll(store, "Isaiah", id, true)).status).toBe(200);
    expect((await pollOf(id)).closedAt).toEqual(expect.any(Number));
    expect(errorOf(await votePoll(store, "Chris", id, 0))).toBe("That poll is closed.");
  });
});
