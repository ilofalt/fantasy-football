import { randomBytes } from "node:crypto";
import {
  ARCHIVE_BATCH,
  describeTarget,
  MAX_CHAT,
  MAX_CHAT_TEXT,
  reactionOf,
  type ChatMessage,
  type NewsStory,
} from "../../src/lib/beta/chat";
import { seasonOf } from "../../src/lib/season/config";
import pool from "../../public/beta/players.json";
import { getPlayerNews } from "./beta-news";
import { broadcast } from "./beta-push";
import type { AuthResult, AuthStore } from "./core";

// The beta's league chat. Messages live in their own item (BETA#CHAT), apart from the league state,
// so a busy chat never makes a trade or a claim retry. Reactions to trades, pickups and lineups are
// chat messages too: the server writes their "Isaiah laughed at ..." line from the league itself.
// The chat keeps its newest messages; older ones move to their season's archive in batches, and the page
// can load a season's archive (GET .../chat/archive/<season>).

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });

export async function getChat(store: AuthStore): Promise<AuthResult> {
  const { messages, archived } = await store.getChat();
  return { status: 200, body: { messages, archived: archived ?? {} } };
}

/** One season's archived messages, oldest first. */
export async function getChatArchive(store: AuthStore, season: string): Promise<AuthResult> {
  const year = Number(season);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return fail(404, "No such season.");
  return { status: 200, body: { season: year, messages: await store.getChatArchive(year) } };
}

/** Saves one change to the chat, retrying if someone else posted at the same moment, and tells open pages. */
async function save(
  store: AuthStore,
  change: (messages: ChatMessage[]) => ChatMessage[] | string,
  now: number,
): Promise<AuthResult> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { messages, version, archived } = await store.getChat();
    const next = change(messages);
    if (typeof next === "string") return fail(400, next);
    // Once the chat is a batch over its size, the oldest messages move to the archive together.
    const moving = next.length > MAX_CHAT + ARCHIVE_BATCH ? next.slice(0, next.length - MAX_CHAT) : [];
    const kept = moving.length ? next.slice(moving.length) : next;
    if (await store.putChat(kept, version, moving)) {
      await broadcast(store, { type: store.site ? "ss-chat" : "chat" }, now);
      const counts = { ...archived };
      for (const m of moving) counts[String(seasonOf(m.at))] = (counts[String(seasonOf(m.at))] ?? 0) + 1;
      return { status: 200, body: { messages: kept, archived: counts } };
    }
  }
  return fail(409, "Lots of messages at once. Try again.");
}

/**
 * The story a news reaction points at, looked up again in the player's news, with his name from the player
 * list, so what's posted is never the page's own wording. An error to show if it can't be found.
 */
async function realStory(sent: Record<string, unknown>): Promise<Record<string, unknown> | string> {
  const espn = String(sent.espn ?? "");
  const player = (pool as { name: string; espn?: string }[]).find((p) => p.espn && p.espn === espn);
  if (!player) return "Couldn't find that player.";
  const { news, unavailable } = (await getPlayerNews(espn)).body as { news?: NewsStory[]; unavailable?: boolean };
  if (unavailable) return "The news isn't loading right now. Try again in a minute.";
  const want = (sent.story ?? {}) as Partial<NewsStory>;
  const story = news?.find((n) => n.headline === want.headline && n.published === want.published);
  return story ? { kind: "news", espn, name: player.name, story } : "That story isn't in his news anymore.";
}

export async function postChat(
  store: AuthStore,
  manager: string,
  body: Record<string, unknown>,
  now = Date.now(),
): Promise<AuthResult> {
  const text = typeof body.text === "string" ? body.text.trim().slice(0, MAX_CHAT_TEXT) : "";
  const reaction = reactionOf(typeof body.reaction === "string" ? body.reaction : undefined)?.id;
  let target: ChatMessage["target"];
  if (body.target !== undefined && body.target !== null) {
    const league = await store.getBeta();
    if (!league) return fail(400, "The beta hasn't been started yet.");
    let about = body.target as Record<string, unknown>;
    if (about.kind === "news") {
      const found = await realStory(about);
      if (typeof found === "string") return fail(400, found);
      about = found;
    }
    target = describeTarget(league.state, about) ?? undefined;
    if (!target) return fail(400, "Couldn't find that in the league anymore.");
  }
  if (reaction && !target) return fail(400, "Pick something to react to.");
  if (!text && !reaction) return fail(400, target ? "Pick a reaction or write a comment." : "Write a message.");
  const message: ChatMessage = {
    id: randomBytes(6).toString("hex"),
    at: now,
    manager,
    text,
    ...(reaction ? { reaction } : {}),
    ...(target ? { target } : {}),
  };
  return save(store, (messages) => [...messages, message], now);
}

/** A quick reaction to a message (the emoji under it). The same one again takes it back; another swaps it. */
export async function reactChat(
  store: AuthStore,
  manager: string,
  id: unknown,
  reaction: unknown,
  now = Date.now(),
): Promise<AuthResult> {
  const r = reactionOf(typeof reaction === "string" ? reaction : undefined)?.id;
  if (!r) return fail(400, "Pick a reaction.");
  return save(
    store,
    (messages) => {
      const m = messages.find((x) => x.id === id);
      if (!m) return "That message is gone.";
      const reactions = { ...m.reactions };
      if (reactions[manager] === r) delete reactions[manager];
      else reactions[manager] = r;
      const next: ChatMessage = { ...m, reactions };
      if (!Object.keys(reactions).length) delete next.reactions;
      return messages.map((x) => (x === m ? next : x));
    },
    now,
  );
}

/** Managers can take back their own messages (the commissioner can remove anyone's). */
export async function deleteChat(
  store: AuthStore,
  manager: string,
  id: unknown,
  commissioner: boolean,
  now = Date.now(),
): Promise<AuthResult> {
  return save(
    store,
    (messages) => {
      const m = messages.find((x) => x.id === id);
      if (!m) return "That message is already gone.";
      if (m.manager !== manager && !commissioner) return "You can only delete your own messages.";
      return messages.filter((x) => x !== m);
    },
    now,
  );
}
