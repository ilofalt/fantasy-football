import { createHash, randomBytes } from "node:crypto";
import {
  ARCHIVE_BATCH,
  CHAT_ID,
  announcementText,
  describeTarget,
  MAX_CHAT,
  MAX_CHAT_TEXT,
  MAX_EDITS,
  isAnnouncement,
  mentionsIn,
  ownersOf,
  pollOptions,
  reactionOf,
  toggleReaction,
  votePollMessage,
  type ChatMessage,
  type ChatPush,
  type NewsStory,
} from "../../src/lib/beta/chat";
import type { Bet } from "../../src/lib/bets/types";
import type { BetaState } from "../../src/lib/beta/types";
import { COMMISSIONER, MANAGERS_BY_TEAM } from "../../src/content/managers";
import { LEAGUE_ALERTS } from "../../src/lib/notify/config";
import { ssNotifying } from "./ss-gate";
import { REGULAR_SEASON_WEEKS, SEASON, seasonOf } from "../../src/lib/season/config";
import { recordText, swapRecord, swapSeason } from "../../src/lib/history/scheduleSwap";
import type { History } from "../../src/lib/history/types";
import historyJson from "../../src/content/history/history.json";
import pool from "../../public/beta/players.json";
import { getPlayerNews } from "./beta-news";
import { broadcast, fits } from "./beta-push";
import type { AuthResult, AuthStore } from "./core";
import { deliver, type Note } from "./notify";

// The beta's league chat. Messages live in their own item (BETA#CHAT), apart from the league state,
// so a busy chat never makes a trade or a claim retry. Reactions to trades, pickups and lineups are
// chat messages too: the server writes their "Isaiah laughed at ..." line from the league itself.
// The chat keeps its newest messages; older ones move to their season's archive in batches, and the page
// can load a season's archive (GET .../chat/archive/<season>). Every change goes to open pages whole (see
// beta-push.ts), with the chat's version, so a page that missed one loads the chat instead.
// Someone named with an @, or whose lineup, move or trade gets a reaction, gets a notification, and a new poll
// goes to everyone. Only the commissioner can start a poll; anyone can vote (and change or take back the vote)
// until he closes it.

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });

export async function getChat(store: AuthStore): Promise<AuthResult> {
  const { messages, archived, version } = await store.getChat();
  return { status: 200, body: { messages, archived: archived ?? {}, version } };
}

/** One season's archived messages, oldest first. */
export async function getChatArchive(store: AuthStore, season: string): Promise<AuthResult> {
  const year = Number(season);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return fail(404, "No such season.");
  return { status: 200, body: { season: year, messages: await store.getChatArchive(year) } };
}

/**
 * Saves one change to the chat, retrying if someone else posted at the same moment, and sends open pages
 * what changed. A change that returns the messages as they were saves nothing.
 */
async function save(
  store: AuthStore,
  change: (messages: ChatMessage[]) => ChatMessage[] | string,
  now: number,
): Promise<AuthResult> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { messages, version, archived } = await store.getChat();
    const next = change(messages);
    if (typeof next === "string") return fail(400, next);
    if (next === messages) return { status: 200, body: { messages, archived: archived ?? {}, version } };
    // Once the chat is a batch over its size, the oldest messages move to the archive together.
    const moving = next.length > MAX_CHAT + ARCHIVE_BATCH ? next.slice(0, next.length - MAX_CHAT) : [];
    const kept = moving.length ? next.slice(moving.length) : next;
    if (await store.putChat(kept, version, moving)) {
      const counts = { ...archived };
      for (const m of moving) counts[String(seasonOf(m.at))] = (counts[String(seasonOf(m.at))] ?? 0) + 1;
      const type = store.site ? "ss-chat" : "chat";
      const was = new Map(messages.map((m) => [m.id, JSON.stringify(m)]));
      const still = new Set(kept.map((m) => m.id));
      const push: ChatPush = {
        type,
        version: version + 1,
        prev: version,
        upsert: kept.filter((m) => was.get(m.id) !== JSON.stringify(m)),
        remove: messages.filter((m) => !still.has(m.id)).map((m) => m.id),
        archived: counts,
      };
      await broadcast(store, fits(push) ? push : { type }, now);
      return { status: 200, body: { messages: kept, archived: counts, version: version + 1 } };
    }
  }
  return fail(409, "Lots of messages at once. Try again.");
}

const MANAGERS = Object.values(MANAGERS_BY_TEAM);

/**
 * Who hears about a new message: anyone it @-names, and whoever's lineup, move or trade it reacts to. The
 * commissioner's "@everyone" is everyone; who wrote it comes from his login, so nobody else can send one. A new
 * poll goes to everyone, to vote.
 */
export function chatNotes(message: ChatMessage, state: BetaState | null, site?: "ss"): Note[] {
  const url = site === "ss" ? "/ss.html#chat" : "/#chat";
  const from = message.manager;
  const told = new Set([from]);
  const notes: Note[] = [];
  const clip = (t: string) => (t.length > 160 ? `${t.slice(0, 160).replace(/\s+\S*$/, "")}…` : t);
  const text = clip(message.text);
  const reaction = reactionOf(message.reaction);
  if (reaction && message.target)
    for (const to of ownersOf(state, message.target)) {
      if (told.has(to)) continue;
      told.add(to);
      notes.push({
        to,
        title: `${reaction.emoji} ${from} ${reaction.line(message.target.label)}`,
        body: text,
        url,
        sound: "chat",
      });
    }
  if (message.poll)
    for (const to of MANAGERS) {
      if (told.has(to)) continue;
      told.add(to);
      notes.push({
        to,
        title: `📊 ${from} started a poll`,
        body: text,
        url: `${url}/msg-${message.id}`,
        sound: "chat",
      });
    }
  const all = isAnnouncement(message);
  for (const to of all ? MANAGERS : mentionsIn(message.text, MANAGERS)) {
    if (told.has(to)) continue;
    told.add(to);
    notes.push(
      all
        ? {
            to,
            title: `📣 ${from} to the whole league`,
            body: clip(announcementText(message)),
            url: `${url}/msg-${message.id}`,
            sound: "mention",
          }
        : { to, title: `${from} mentioned you`, body: text, url, sound: "mention" },
    );
  }
  return notes;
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

/**
 * The forecast a weather reaction points at, from the saved forecasts (lambda/auth/weather.ts), so what's posted is
 * never the page's own wording. An error to show if that game's forecast isn't there anymore.
 */
async function realWeather(store: AuthStore, sent: Record<string, unknown>): Promise<Record<string, unknown> | string> {
  const file = await store.getWeather();
  const team = String(sent.team ?? "");
  const title = String(sent.title ?? "");
  const start = String(sent.start ?? "");
  const w = file?.games[team];
  const teams = title.split(" @ ");
  // Both teams in the title are in this game: the forecast saved under each is the same kickoff.
  if (!w || w.start !== start || !teams.includes(team) || teams.some((t) => file?.games[t]?.start !== start))
    return "That game's forecast isn't here anymore.";
  return { kind: "weather", team, title, start, forecast: w, player: sent.player };
}

/**
 * A new side bet in the league chat, posted as its bettor's message, so anyone can take it from there. It
 * names nobody, so nobody gets a notification for it.
 */
export async function postBet(store: AuthStore, bet: Bet, now = Date.now()): Promise<void> {
  const message: ChatMessage = { id: `bet-${bet.id}`, at: now, manager: bet.bettor, text: "", bet: bet.id };
  await save(store, (messages) => (messages.some((m) => m.id === message.id) ? messages : [...messages, message]), now);
}

/** `manager`'s record with `schedule`'s schedule this season ("8-6"), or nothing if either isn't in it. */
function swapRecordText(manager: unknown, schedule: unknown): string | undefined {
  const season = swapSeason((historyJson as History).games, SEASON, REGULAR_SEASON_WEEKS);
  if (typeof manager !== "string" || typeof schedule !== "string") return undefined;
  if (!season.managers.includes(manager) || !season.managers.includes(schedule)) return undefined;
  return recordText(swapRecord(season, manager, schedule));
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
  let state: BetaState | null = null;
  if (body.target !== undefined && body.target !== null) {
    const league = await store.getBeta();
    if (!league) return fail(400, "The beta hasn't been started yet.");
    state = league.state;
    let about = body.target as Record<string, unknown>;
    if (about.kind === "news") {
      const found = await realStory(about);
      if (typeof found === "string") return fail(400, found);
      about = found;
    }
    if (about.kind === "weather") {
      const found = await realWeather(store, about);
      if (typeof found === "string") return fail(400, found);
      about = found;
    }
    // A schedule swap's record is the season's, not whatever the page said.
    if (about.kind === "swap") about = { ...about, record: swapRecordText(about.manager, about.schedule) };
    target = describeTarget(league.state, about) ?? undefined;
    if (!target) return fail(400, "Couldn't find that in the league anymore.");
  }
  if (reaction && !target) return fail(400, "Pick something to react to.");
  // A poll: the text is its question.
  let poll: ChatMessage["poll"];
  if (body.poll !== undefined && body.poll !== null) {
    if (manager !== COMMISSIONER) return fail(403, "Only the commissioner can start a poll.");
    if (target || reaction) return fail(400, "A poll can't be a reaction.");
    if (!text) return fail(400, "Ask a question.");
    const options = pollOptions((body.poll as { options?: unknown }).options);
    if (typeof options === "string") return fail(400, options);
    poll = { options, votes: {} };
  }
  if (!text && !reaction) return fail(400, target ? "Pick a reaction or write a comment." : "Write a message.");
  // The page names its message, so the copy it shows while sending is replaced by this one, and a send it
  // tries again doesn't post twice.
  const id = typeof body.id === "string" && CHAT_ID.test(body.id) ? body.id : randomBytes(6).toString("hex");
  const message: ChatMessage = {
    id,
    at: now,
    manager,
    text,
    ...(reaction ? { reaction } : {}),
    ...(target ? { target } : {}),
    ...(poll ? { poll } : {}),
  };
  let posted = false;
  const res = await save(
    store,
    (messages) => {
      const same = messages.find((m) => m.id === id);
      if (same) return same.manager === manager ? messages : "Try sending that again.";
      posted = true;
      return [...messages, message];
    },
    now,
  );
  if (posted && res.status === 200 && (store.site === "ss" ? ssNotifying() : LEAGUE_ALERTS))
    await deliver(store, chatNotes(message, state, store.site));
  return res;
}

/**
 * A reaction to a release note, in the chat: "Isaiah loves the Schedule Swap release note". One message per manager
 * and note, so changing the reaction moves it to the bottom with the new one, and taking it back removes it.
 * `reaction` null is taken back.
 */
export async function postReleaseReaction(
  store: AuthStore,
  manager: string,
  note: string,
  reaction: string | null,
  now = Date.now(),
): Promise<void> {
  const league = await store.getBeta();
  const target = league ? describeTarget(league.state, { kind: "release", note }) : null;
  const r = reactionOf(reaction ?? undefined)?.id;
  if (!target) return;
  const id = createHash("sha1").update(`release|${manager}|${note}`).digest("hex").slice(0, 12);
  await save(
    store,
    (messages) => {
      const rest = messages.filter((m) => m.id !== id);
      if (!r) return rest.length === messages.length ? messages : rest;
      return [...rest, { id, at: now, manager, text: "", reaction: r, target }];
    },
    now,
  );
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
      const next = toggleReaction(m, manager, r);
      return messages.map((x) => (x === m ? next : x));
    },
    now,
  );
}

/**
 * A manager edits their own message. What it said before is kept on the message, so the "edited" mark can show
 * every earlier version. Anyone newly @-named in the edit is told, like a new message.
 */
export async function editChat(
  store: AuthStore,
  manager: string,
  id: unknown,
  body: unknown,
  now = Date.now(),
): Promise<AuthResult> {
  const text = typeof body === "string" ? body.trim().slice(0, MAX_CHAT_TEXT) : "";
  // What the edit changed, once it's saved.
  const change: { before?: ChatMessage; after?: ChatMessage } = {};
  const res = await save(
    store,
    (messages) => {
      const m = messages.find((x) => x.id === id);
      if (!m) return "That message is gone.";
      if (m.manager !== manager) return "You can only edit your own messages.";
      if (m.bet) return "A side bet can't be edited.";
      if (m.poll) return "A poll can't be edited. Delete it and start another.";
      if (!text && !m.target) return "Write something, or delete the message.";
      if (text === m.text) return messages;
      const history = [...(m.edits ?? []), { text: m.text, at: m.editedAt ?? m.at }];
      // The original and the newest ones stay.
      const kept = history.length > MAX_EDITS ? [history[0], ...history.slice(-(MAX_EDITS - 1))] : history;
      const next: ChatMessage = { ...m, text, editedAt: now, edits: kept };
      change.before = m;
      change.after = next;
      return messages.map((x) => (x === m ? next : x));
    },
    now,
  );
  const { before, after } = change;
  if (res.status === 200 && before && after && (store.site === "ss" ? ssNotifying() : LEAGUE_ALERTS)) {
    const earlier = new Set([before, ...(before.edits ?? [])].flatMap((v) => mentionsIn(v.text, MANAGERS)));
    const notes: Note[] = mentionsIn(after.text, MANAGERS)
      .filter((to) => to !== manager && !earlier.has(to))
      .map((to) => ({
        to,
        title: `${manager} mentioned you`,
        body: after.text.length > 160 ? `${after.text.slice(0, 160).replace(/\s+\S*$/, "")}…` : after.text,
        url: store.site === "ss" ? "/ss.html#chat" : "/#chat",
        sound: "mention",
      }));
    if (notes.length) await deliver(store, notes);
  }
  return res;
}

/** A vote on a poll: a choice's place in its list, or null to take the vote back. */
export async function votePoll(
  store: AuthStore,
  manager: string,
  id: unknown,
  choice: unknown,
  now = Date.now(),
): Promise<AuthResult> {
  return save(
    store,
    (messages) => {
      const m = messages.find((x) => x.id === id);
      if (!m) return "That poll is gone.";
      const next = votePollMessage(m, manager, choice);
      if (typeof next === "string") return next;
      return next === m ? messages : messages.map((x) => (x === m ? next : x));
    },
    now,
  );
}

/** The commissioner closes a poll: the votes stay, and nobody can vote anymore. */
export async function closePoll(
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
      if (!m?.poll) return "That poll is gone.";
      if (!commissioner) return "Only the commissioner can close a poll.";
      if (m.poll.closedAt) return messages;
      return messages.map((x) => (x === m ? { ...m, poll: { ...m.poll!, closedAt: now } } : x));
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
