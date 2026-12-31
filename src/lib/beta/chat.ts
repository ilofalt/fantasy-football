// The beta's league chat, and reactions to what happens in the league. Shared by the page and the
// Lambda (lambda/auth/beta-chat.ts), so the "Isaiah laughed at Raymond and Matthew's trade" line the
// reaction window previews is exactly the line the server posts.
//
// A reaction points at something in the league (a trade, an add/drop/waiver win from the log, a
// player in someone's lineup, someone's weekly recap, a story in a player's news, or a game's weather). The server builds the line
// itself from the league state (and looks a story up in the news feed), so nobody can post a reaction to a move or
// a story that didn't happen.

import { COMMISSIONER } from "@/content/managers";
import { leagueReleases, secondReleases } from "@/content/releaseNotes";
import { partiesOf } from "./engine";
import { weekName } from "./rules";
import { STARTER_SLOTS, type BetaState, type BetaTrade, type LogEntry } from "./types";
import { gameKind, type GameWeather, type WeatherKind } from "./weather";

export const REACTIONS = [
  { id: "laugh", emoji: "😂", label: "Laugh", line: (l: string) => `laughed at ${l}` },
  { id: "angry", emoji: "😡", label: "Angry", line: (l: string) => `is mad about ${l}` },
  { id: "fire", emoji: "🔥", label: "Fire", line: (l: string) => `loves ${l}` },
  { id: "clown", emoji: "🤡", label: "Clown", line: (l: string) => `clowned ${l}` },
  { id: "skull", emoji: "💀", label: "Dead", line: (l: string) => `is dead over ${l}` },
  { id: "eyes", emoji: "👀", label: "Side-eye", line: (l: string) => `side-eyed ${l}` },
  { id: "trash", emoji: "🗑️", label: "Trash", line: (l: string) => `trashed ${l}` },
  { id: "cry", emoji: "😭", label: "Crying", line: (l: string) => `is crying over ${l}` },
] as const;
export type ReactionId = (typeof REACTIONS)[number]["id"];
export const reactionOf = (id: string | undefined) => REACTIONS.find((r) => r.id === id);

export const MAX_CHAT_TEXT = 500;
/** Messages kept in the chat itself. Older ones move to their season's archive, which the chat can load. */
export const MAX_CHAT = 500;
/** How many messages over MAX_CHAT the chat holds before the oldest move to the archive together. */
export const ARCHIVE_BATCH = 100;

/** A story from a player's news (Rotowire's blurbs, from ESPN). */
export interface NewsStory {
  headline: string;
  body: string;
  published: string;
  link: string | null;
}
/** How much of a story's text goes in the chat; the rest is on the player's card. */
const MAX_STORY = 300;

/** What a reaction is about, as the page sends it. */
export type ChatTargetInput =
  | { kind: "trade"; id: string }
  | { kind: "move"; at: number; text: string }
  | { kind: "recap"; week: number; manager: string }
  /**
   * A manager's record with another's schedule (League → Schedule Swap). The server works out `record` itself
   * from the season's games, so a reaction can't claim a record that isn't real.
   */
  | { kind: "swap"; manager: string; schedule: string; record?: string }
  /**
   * A note in the Release Notes ("1.3.1/Schedule Swap"). Reacting there saves the reaction under the note and posts
   * it here (lambda/auth/release-reactions.ts), one message per manager and note.
   */
  | { kind: "release"; note: string }
  /** A story in a player's news, by his ESPN id. The server posts its own copy of the story and his name. */
  | { kind: "news"; espn: string; name: string; story: NewsStory }
  /**
   * A game's weather, by a team in it and its kickoff. The server posts its own forecast (the saved one), not the
   * page's; `title` is "GB @ CHI". `player` is whose forecast was opened, for "Malik Willis playing in rainy weather".
   */
  | ({ kind: "weather"; team: string; player?: string } & GameForecast)
  /** A player in a lineup. `name` and `slot` are only used for weeks played on Yahoo, which the server can't look up. */
  | {
      kind: "lineup";
      week: number;
      manager: string;
      playerId: string;
      name?: string;
      slot?: string;
      /** A lineup on the league site: Yahoo's, which the beta doesn't have. */ yahoo?: true;
    };

/**
 * A game's forecast as a weather reaction carries it, for the chat to show under the reaction. The forecast itself,
 * not a line about it, so each page says its hours in its own time zone.
 */
export interface GameForecast {
  /** "GB @ CHI" */
  title: string;
  /** Kickoff, ISO. */
  start: string;
  forecast: GameWeather;
}

/** A forecast as the page sent it, kept to what one has (it's only shown; the server sends its own). */
function cleanForecast(f: unknown, start: string): GameWeather | null {
  if (!f || typeof f !== "object") return null;
  const g = f as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : undefined);
  const hours = Array.isArray(g.hours)
    ? g.hours.slice(0, 6).flatMap((h: Record<string, unknown>) => {
        const temp = num(h?.temp);
        const at = clean(h?.at, 40);
        if (temp === undefined || !Number.isFinite(Date.parse(at))) return [];
        return [
          {
            at,
            word: clean(h.word, 60),
            temp,
            pop: num(h.pop) ?? 0,
            dir: clean(h.dir, 4),
            wind: num(h.wind) ?? 0,
            ...(num(h.gust) !== undefined ? { gust: num(h.gust) } : {}),
            day: h.day !== false,
          },
        ];
      })
    : [];
  const cover = g.cover === "dome" || g.cover === "roof" ? g.cover : undefined;
  const out: GameWeather = {
    start,
    venue: clean(g.venue, 80),
    ...(cover ? { cover } : {}),
    ...(hours.length ? { hours } : {}),
    ...(num(g.snow) !== undefined ? { snow: num(g.snow) } : {}),
    ...(num(g.rain) !== undefined ? { rain: num(g.rain) } : {}),
    ...(clean(g.updated, 40) ? { updated: clean(g.updated, 40) } : {}),
    ...(clean(g.word, 60) ? { word: clean(g.word, 60) } : {}),
    ...(num(g.temp) !== undefined ? { temp: num(g.temp) } : {}),
  };
  return cover || hours.length || out.word ? out : null;
}

/** What a reaction is about, as it's saved on the message. `key` groups every reaction to the same thing. */
export interface ChatTarget {
  kind: ChatTargetInput["kind"];
  key: string;
  /** "Raymond and Matthew's trade", "Nicholas starting Justin Tucker" */
  label: string;
  /** The week, for lineup and recap reactions (so the chat can open that matchup or recap). */
  week?: number;
  /** The team, for lineup, recap and schedule swap reactions. */
  manager?: string;
  /** Whose schedule, for a schedule swap reaction. */
  schedule?: string;
  /** The story itself, for a news reaction, and whose news it is (his ESPN id). */
  news?: NewsStory & { espn: string };
  /** The forecast, for a weather reaction. */
  weather?: GameForecast;
}

export interface ChatMessage {
  id: string;
  at: number;
  manager: string;
  /** What they typed; empty for a reaction with no comment. */
  text: string;
  reaction?: ReactionId;
  target?: ChatTarget;
  /** Quick reactions to this message itself (the emoji under it), one per manager. */
  reactions?: Record<string, ReactionId>;
  /** A side bet the server posted for its bettor when it was placed (the bet's id): anyone can take it here. */
  bet?: string;
  /** A poll: `text` is its question. */
  poll?: ChatPoll;
  /** When its writer last edited it. */
  editedAt?: number;
  /** What it said before each edit, oldest first, each with when it was written: anyone can look. */
  edits?: { text: string; at: number }[];
  /** Only on the page: your own message, shown while it's on its way to the server. */
  pending?: true;
}

/** A poll in the chat, started by the commissioner: anyone can vote once, change it or take it back, until he closes it. */
export interface ChatPoll {
  /** The choices, 2 to MAX_POLL_OPTIONS. */
  options: string[];
  /** Each manager's vote, by its choice's place in `options`. Everyone can see who voted for what. */
  votes: Record<string, number>;
  /** When the commissioner closed it: no more votes. */
  closedAt?: number;
}
export const MAX_POLL_OPTIONS = 6;
export const MAX_POLL_OPTION = 80;

/** A poll's choices as the page sent them, trimmed, or why they won't do. */
export function pollOptions(raw: unknown): string[] | string {
  if (!Array.isArray(raw)) return "Add at least two choices.";
  const options = raw.map((o) => (typeof o === "string" ? o.trim().slice(0, MAX_POLL_OPTION) : "")).filter(Boolean);
  if (options.length < 2) return "Add at least two choices.";
  if (options.length > MAX_POLL_OPTIONS) return `A poll can have at most ${MAX_POLL_OPTIONS} choices.`;
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return "Each choice has to be different.";
  return options;
}

/** A manager's vote on a poll (null takes it back), or why it can't be: the same message back if nothing changed. */
export function votePollMessage(m: ChatMessage, manager: string, choice: unknown): ChatMessage | string {
  if (!m.poll) return "That poll is gone.";
  if (m.poll.closedAt) return "That poll is closed.";
  const pick = choice === null ? null : Number(choice);
  if (pick !== null && !(Number.isInteger(pick) && pick >= 0 && pick < m.poll.options.length))
    return "Pick one of the choices.";
  if ((m.poll.votes[manager] ?? null) === pick) return m;
  const votes = { ...m.poll.votes };
  if (pick === null) delete votes[manager];
  else votes[manager] = pick;
  return { ...m, poll: { ...m.poll, votes } };
}

/** The most earlier versions a message keeps. Past it, the oldest edits drop off (the original always stays). */
export const MAX_EDITS = 20;

/** A message id: the page makes it, so the message it shows while sending is the one that arrives. */
export const CHAT_ID = /^[0-9a-f]{12}$/;

/**
 * A change to the chat as the server sends it to open pages (lambda/auth/beta-push.ts). Without `version`
 * it's only a note to load the chat again.
 */
export interface ChatPush {
  type: "chat" | "ss-chat";
  /** The chat's version now, and the one this change follows. A page holding another loads the chat. */
  version?: number;
  prev?: number;
  /** New or changed messages. */
  upsert?: ChatMessage[];
  /** Messages deleted, or moved to the archive. */
  remove?: string[];
  /** Messages in each season's archive. */
  archived?: Record<string, number>;
}

/** The chat with a pushed change laid over it, oldest first. */
export function mergeChat(old: ChatMessage[], upsert: ChatMessage[], remove: string[]): ChatMessage[] {
  const gone = new Set(remove);
  const changed = new Map(upsert.map((m) => [m.id, m]));
  const next = old.filter((m) => !gone.has(m.id)).map((m) => changed.get(m.id) ?? m);
  const have = new Set(next.map((m) => m.id));
  for (const m of upsert) if (!have.has(m.id)) next.push(m);
  return next.sort((a, b) => a.at - b.at);
}

/** A quick reaction to a message: the same one again takes it back; another swaps it. */
export function toggleReaction(m: ChatMessage, manager: string, reaction: ReactionId): ChatMessage {
  const reactions = { ...m.reactions };
  if (reactions[manager] === reaction) delete reactions[manager];
  else reactions[manager] = reaction;
  const next: ChatMessage = { ...m, reactions };
  if (!Object.keys(reactions).length) delete next.reactions;
  return next;
}

/** An @ and a name, at the start or after a space or punctuation (not inside an email address). */
const MENTION = /(^|[^\w.])@([A-Za-z]+)/g;

/**
 * A message's text in pieces, with each manager it names with an @ ("@Daniel", "@daniel's", any case) as
 * `{ who }`: the chat shows those picked out, and the server tells them.
 */
export function mentionParts(text: string, managers: readonly string[]): (string | { who: string })[] {
  const out: (string | { who: string })[] = [];
  let last = 0;
  for (const m of text.matchAll(MENTION)) {
    const who = managers.find((x) => x.toLowerCase() === m[2].toLowerCase());
    if (!who) continue;
    const at = m.index + m[1].length;
    if (at > last) out.push(text.slice(last, at));
    out.push({ who });
    last = at + 1 + m[2].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** "@everyone" reaches the whole league, from the commissioner only: from anyone else it's just words. */
export const EVERYONE = "everyone";
/** The names an @ works on in a message by `from`. */
export const namesFor = (from: string | null, managers: readonly string[]): readonly string[] =>
  from === COMMISSIONER ? [EVERYONE, ...managers] : managers;

/** The managers a message names with an @, each once. */
export const mentionsIn = (text: string, managers: readonly string[]): string[] => [
  ...new Set(mentionParts(text, managers).flatMap((p) => (typeof p === "string" ? [] : [p.who]))),
];

/**
 * An announcement: the commissioner's message to @everyone. Besides the chat, it's a push notification, a banner
 * on every page until it's closed (Announcements.tsx), and an item in the bell that counts until then.
 */
export const isAnnouncement = (m: ChatMessage) =>
  m.manager === COMMISSIONER && !m.pending && mentionsIn(m.text, [EVERYONE]).length > 0;

/** What it says, without the "@everyone" it starts with. */
export const announcementText = (m: ChatMessage) => m.text.replace(/^\s*@everyone\b[\s,:;.!-]*/i, "").trim() || m.text;

/**
 * Whose a reaction is about, so they hear about it: the manager whose lineup, move or recap it is, or
 * everyone in the trade. Nobody for a news story.
 */
export function ownersOf(state: BetaState | null, target: ChatTarget | undefined): string[] {
  if (!target) return [];
  if (target.kind === "lineup" || target.kind === "recap" || target.kind === "swap")
    return target.manager ? [target.manager] : [];
  if (target.kind === "trade") {
    const trade = state?.trades.find((t) => `trade:${t.id}` === target.key);
    return trade ? partiesOf(trade) : [];
  }
  // A move's label starts with whose it is: "Daniel picking up Justin Tucker".
  if (target.kind === "move") {
    const who = target.label.split(" ")[0];
    return state?.teams[who] ? [who] : [];
  }
  return [];
}

/** "Daniel and Ray", "Daniel, Ray and Zach" */
const and = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** A short, stable fingerprint of a log line (the log has no ids). */
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function tradeLabel(t: BetaTrade): string {
  const parties = partiesOf(t);
  if (t.status === "proposed" || t.status === "rejected" || t.status === "cancelled") {
    return `${t.from}'s trade offer to ${and(parties.slice(1))}`;
  }
  return parties.length > 2 ? `${and(parties)}'s three-way trade` : `${and(parties)}'s trade`;
}

/** The finished trade a "Trade done" log line is about. */
const tradeForLog = (state: BetaState, l: LogEntry) =>
  l.kind === "trade" && l.text.startsWith("Trade done")
    ? state.trades.find((t) => t.status === "completed" && t.resolvedAt === l.at)
    : undefined;

/** "Nicholas picking up Justin Tucker" for an add, drop or waiver win in the log; null for anything else. */
function moveLabel(l: LogEntry): string | null {
  if (l.kind === "add") {
    const m = /^(\S+) added (.+?) \([^)]*\)/.exec(l.text);
    return m ? `${m[1]} picking up ${m[2]}` : null;
  }
  if (l.kind === "drop") {
    const m = /^(\S+) dropped (.+?) \(/.exec(l.text);
    return m ? `${m[1]} dropping ${m[2]}` : null;
  }
  if (l.kind === "waiver") {
    const m = /^(\S+) won (.+?) \([^)]*\) for \$(\d+)/.exec(l.text);
    return m ? `${m[1]} paying $${m[3]} for ${m[2]}` : null;
  }
  return null;
}

/** What a log line's React button points at, or null if it can't be reacted to. */
export function moveTarget(state: BetaState, l: LogEntry): ChatTargetInput | null {
  const trade = tradeForLog(state, l);
  if (trade) return { kind: "trade", id: trade.id };
  return moveLabel(l) ? { kind: "move", at: l.at, text: l.text } : null;
}

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** "starting Justin Tucker", "benching Justin Tucker", "stashing Justin Tucker on IR" */
function lineupLabel(manager: string, name: string, slot: string): string {
  if (slot === "IR") return `${manager} stashing ${name} on IR`;
  if (slot === "BN") return `${manager} benching ${name}`;
  return `${manager} starting ${name}`;
}

/** "Malik Willis playing in rainy weather": the weather a game's look shows, the worst first. */
const WEATHER_WORDS: Record<WeatherKind, string> = {
  snow: "the snow",
  rain: "rainy weather",
  wind: "high winds",
  cold: "freezing weather",
  sun: "sunny weather",
  moon: "clear weather",
  cloud: "cloudy weather",
  cover: "a dome",
};

/** The saved target for what the page sent, checked against the league; null if it isn't there. */
export function describeTarget(state: BetaState, input: unknown): ChatTarget | null {
  if (!input || typeof input !== "object") return null;
  const t = input as Record<string, unknown>;
  if (t.kind === "trade") {
    const trade = state.trades.find((x) => x.id === t.id);
    return trade ? { kind: "trade", key: `trade:${trade.id}`, label: tradeLabel(trade) } : null;
  }
  if (t.kind === "move") {
    const l = state.log.find((x) => x.at === t.at && x.text === t.text);
    if (!l) return null;
    const trade = tradeForLog(state, l);
    if (trade) return { kind: "trade", key: `trade:${trade.id}`, label: tradeLabel(trade) };
    const label = moveLabel(l);
    return label ? { kind: "move", key: `move:${l.at}:${hash(l.text)}`, label } : null;
  }
  if (t.kind === "recap") {
    const week = Number(t.week);
    const manager = clean(t.manager, 40);
    if (!Number.isInteger(week) || week < 1 || week > state.week || !state.teams[manager]) return null;
    return { kind: "recap", key: `recap:${week}:${manager}`, label: `${manager}'s Week ${week} recap`, week, manager };
  }
  if (t.kind === "swap") {
    const manager = clean(t.manager, 40);
    const schedule = clean(t.schedule, 40);
    const record = clean(t.record, 8);
    if (!state.teams[manager] || !state.teams[schedule] || (record && !/^\d{1,2}-\d{1,2}(-\d{1,2})?$/.test(record)))
      return null;
    const label =
      manager === schedule
        ? `${manager}'s real ${record ? `${record} ` : ""}record`
        : record
          ? `${manager} going ${record} with ${schedule}'s schedule`
          : `${manager}'s record with ${schedule}'s schedule`;
    return { kind: "swap", key: `swap:${manager}:${schedule}`, label, manager, schedule };
  }
  if (t.kind === "release") {
    const note = clean(t.note, 200);
    const releases = state.ss ? secondReleases : leagueReleases;
    for (const r of releases)
      for (const n of [...r.features, ...r.changes, ...r.fixes])
        if (`${r.version}/${n.title}` === note)
          return { kind: "release", key: `release:${note}`, label: `the ${n.title} release note` };
    return null;
  }
  if (t.kind === "news") {
    const espn = clean(t.espn, 10);
    const name = clean(t.name, 60);
    const s = (t.story ?? {}) as Record<string, unknown>;
    const headline = clean(s.headline, 200);
    if (!/^\d+$/.test(espn) || !name || !headline) return null;
    const published = clean(s.published, 40);
    const body = clean(s.body, 2000);
    const link = clean(s.link, 500);
    return {
      kind: "news",
      key: `news:${espn}:${hash(`${published}|${headline}`)}`,
      label: `the news on ${name}`,
      news: {
        espn,
        headline,
        body: body.length > MAX_STORY ? `${body.slice(0, MAX_STORY).replace(/\s+\S*$/, "")}…` : body,
        published,
        link: link.startsWith("https://") ? link : null,
      },
    };
  }
  if (t.kind === "weather") {
    const title = clean(t.title, 20);
    // Only a name's letters: it's shown as written (like the news's), and nothing else can ride along in it.
    const player = clean(t.player, 60)
      .replace(/[^\p{L} .'-]/gu, "")
      .trim();
    const start = clean(t.start, 40);
    if (!/^[A-Z]{2,4} @ [A-Z]{2,4}$/.test(title) || !Number.isFinite(Date.parse(start))) return null;
    const forecast = cleanForecast(t.forecast, start);
    if (!forecast) return null;
    return {
      kind: "weather",
      key: `weather:${title}:${start}${player ? `:${player}` : ""}`,
      label: player ? `${player} playing in ${WEATHER_WORDS[gameKind(forecast)]}` : `the weather for ${title}`,
      weather: { title, start, forecast },
    };
  }
  if (t.kind === "lineup") {
    const week = Number(t.week);
    const manager = clean(t.manager, 40);
    const playerId = clean(t.playerId, 120);
    if (!Number.isInteger(week) || week < 1 || week > 30 || !state.teams[manager] || !playerId) return null;
    const yahoo = t.yahoo === true;
    const rows = yahoo
      ? undefined
      : week === state.week
        ? state.teams[manager].roster
        : state.boxes?.[String(week)]?.[manager];
    const found = rows?.find((r) => r.id === playerId);
    // Weeks played on Yahoo aren't in the beta's state; there the page's name and slot are used.
    const name = found?.name ?? (yahoo || (week < state.week && !rows) ? clean(t.name, 60) : "");
    const slot = found?.slot ?? clean(t.slot, 8);
    if (!name || !(STARTER_SLOTS as readonly string[]).concat("BN", "IR").includes(slot)) return null;
    const when = week === state.week ? "" : state.ss ? ` in the ${weekName(state, week)} round` : ` in Week ${week}`;
    return {
      kind: "lineup",
      key: `lineup:${yahoo ? "yahoo:" : ""}${week}:${manager}:${playerId}`,
      label: `${lineupLabel(manager, name, slot)}${when}`,
      week,
      manager,
    };
  }
  return null;
}

/** The headline chat shows for a reaction or comment on something: "Daniel laughed at Nicholas starting Justin Tucker". */
export function reactionLine(manager: string, reaction: string | undefined, label: string): string {
  const r = reactionOf(reaction);
  // Your own recap: "Isaiah laughed at their own Week 15 recap".
  const about =
    label.startsWith(`${manager}'s Week `) && label.endsWith(" recap")
      ? label.replace(`${manager}'s`, "their own")
      : label;
  return r ? `${manager} ${r.line(about)}` : `${manager} commented on ${about}`;
}
