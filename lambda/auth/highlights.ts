import nflSchedule from "../../public/beta/nfl-schedule.json";
import pool from "../../public/beta/players.json";
import type { Highlight } from "../../src/lib/beta/highlights";
import type { BetaPlayer } from "../../src/lib/beta/types";
import type { LivePoints } from "../../src/lib/live/types";
import { seasonOf } from "../../src/lib/season/config";
import { getLive } from "./beta-live";
import { cached, getJson, type Loose, nameKey } from "./beta-news";
import type { AuthResult, AuthStore } from "./core";

// The beta's player card has a Highlights tab: the NFL's own YouTube clips of him. The every-minute tick
// lists the NFL channel's newest uploads while games are on, works out who each clip is of from its title,
// and saves it (HIGHLIGHTS#<season>). A clip it isn't sure about is left out, so a card never shows
// someone else's. The NFL doesn't let its videos play on other sites, so the tab links to YouTube.
//
// It needs a YouTube Data API key (YOUTUBE_API_KEY, see infra/tick.tf); without one it does nothing. Listing
// uploads costs 1 of the key's 10,000 free units a day, so once a minute is at most 1,440.

/** A clip as saved: who it's of (player ids), and when YouTube last confirmed it. */
export interface SavedClip extends Highlight {
  players: string[];
  /** ms. YouTube's terms allow keeping its data 30 days without asking again. */
  checked: number;
}

/** The NFL channel's uploads: its channel id (UC...) with UU in front. */
const UPLOADS = "UUDVYQ4Zhbm3S2dlz7P1GBDg";
const API = "https://www.googleapis.com/youtube/v3";
const HOUR = 60 * 60_000;
/** A clip belongs to a game when it's posted between kickoff and this long after. */
const WINDOW_MS = 16 * HOUR;
const RECHECK_MS = 25 * 24 * HOUR;
/** The first run ever reads this many pages of 50, to fill in recent weeks. */
const FIRST_PAGES = 20;

type Schedule = { weeks: Record<string, Record<string, { start?: string }>> };
type Player = Pick<BetaPlayer, "id" | "name" | "pos" | "team">;

/** Not plays: shows, interviews, whole games, and reels of a whole game or day. */
const NOT_A_PLAY =
  /full game|game highlights|game preview|crazy ending|throwback|mic'?d up|press conference|presser|podcast|report\b|reacts?\b|\bthinks?\b|interview|best plays from (christmas|week|sunday|the )|\?\s*$/i;
/** A play against the player named: it's the defense's highlight. */
const AGAINST =
  /\b(intercept\w*|int|pick(s|ed)?[ -](off|six)|sack(s|ed)?|fumbles?|strip|forced?|stuff(s|ed)?|den(y|ies|ied)|stops?)\b/i;

/** Names the NFL uses that aren't a player's own. */
const NICKNAMES: Record<string, string> = {
  JSN: "jaxon smithnjigba",
  CMC: "christian mccaffrey",
  Bijan: "bijan robinson",
  Saquon: "saquon barkley",
  Lamar: "lamar jackson",
  Puka: "puka nacua",
  CeeDee: "ceedee lamb",
  "Ja'Marr": "jamarr chase",
  "Amon-Ra": "amonra st brown",
  Jahmyr: "jahmyr gibbs",
};

/** Last names that are also words, so one alone doesn't say it's him. */
const WORDS = new Set(
  "love golden chase cook brown white green black hill hall price rice young swift means wise gay bowers downs waters fields banks bond early best ford rush knight king bell burden cross daniels gray hunter jones johnson likely little long moss pierce pitts strange warren wicks williams wright".split(
    " ",
  ),
);

const straight = (s: string) => s.replace(/[\u2018\u2019]/g, "'");
/** Whether the text has this name as whole words, by nameKey's rules. */
const says = (title: string, key: string) =>
  ` ${nameKey(title.replace(/'s?\b/g, "").replace(/[^\p{L}\p{N}'.\- ]/gu, " "))} `.includes(` ${key} `);
const lastName = (p: Player) => nameKey(p.name).split(" ").slice(1).join(" ");

/** The teams whose game a clip posted at `at` could be from. */
export function teamsAt(at: number, live: LivePoints | null, schedule: Schedule = nflSchedule): Set<string> {
  const out = new Set<string>();
  for (const games of [...Object.values(schedule.weeks), live?.games ?? {}])
    for (const [team, g] of Object.entries(games)) {
      const start = Date.parse(g.start ?? "");
      if (at >= start && at <= start + WINDOW_MS) out.add(team);
    }
  return out;
}

/**
 * Who a clip is of, from its title: player ids, or none if it isn't a play or it isn't clear. Only players
 * whose team had just played count.
 * - a full name, or a nickname in the list above
 * - last names, when two or more in the title are teammates ("Allen and Shakir")
 * - one last name, when he's the only one with it who scored a touchdown in those games
 */
export function playersIn(
  clip: { title: string; description?: string; at: string },
  live: LivePoints | null,
  players: readonly Player[] = pool as Player[],
  schedule?: Schedule,
): string[] {
  const title = straight(clip.title);
  if (NOT_A_PLAY.test(title) || /#(presser|gamepreview|fullgame)\b/i.test(clip.description ?? "")) return [];
  const teams = teamsAt(Date.parse(clip.at), live, schedule);
  if (!teams.size) return [];
  const here = players.filter((p) => teams.has(p.team));

  const defenses = here.filter((p) => p.pos === "DEF" && new RegExp(`\\b${p.name}'? (defense|D)\\b`).test(title));
  if (defenses.length || AGAINST.test(title)) return defenses.map((p) => p.id);

  const men = here.filter((p) => p.pos !== "DEF");
  const found = new Set<Player>();
  for (const p of men) if (says(title, nameKey(p.name))) found.add(p);
  for (const [nick, key] of Object.entries(NICKNAMES))
    if (new RegExp(`(^|[^\\w])${nick}([^\\w]|$)`).test(title))
      for (const p of men) if (nameKey(p.name) === key) found.add(p);
  // Two players with one name (on different teams) can't be told apart.
  const names = [...found].map((p) => nameKey(p.name));
  if (new Set(names).size !== names.length) return [];

  // Last names, written as names (with a capital).
  const taken = [...found].map(lastName);
  const byLast = men.filter((p) => {
    const last = lastName(p);
    const written = p.name
      .replace(/ (Jr\.?|Sr\.?|I{2,3}|IV|V)$/, "")
      .split(" ")
      .slice(1)
      .join(" ");
    return last && !taken.includes(last) && title.includes(written) && says(title, last);
  });
  const entryOf = (p: Player) =>
    Object.values(live?.players ?? {}).find((e) => e.team === p.team && nameKey(e.name) === nameKey(p.name));
  // Two teammates with one last name: the one who played, if only one did (Josh Allen, not the backup).
  const only = (list: Player[]) =>
    list.filter((p) => {
      const same = list.filter((q) => lastName(q) === lastName(p));
      return same.length === 1 || (!!entryOf(p) && same.filter(entryOf).length === 1);
    });
  if (found.size) {
    // "Josh Allen dots up Kincaid": a last name beside a teammate already found.
    const sides = new Set([...found].map((p) => p.team));
    for (const p of only(byLast.filter((q) => sides.has(q.team)))) found.add(p);
    return [...found].map((p) => p.id);
  }
  const pairs = [...teams].map((t) => only(byLast.filter((p) => p.team === t))).filter((l) => l.length > 1);
  if (pairs.length === 1) return pairs[0].map((p) => p.id);
  if (pairs.length) return [];

  const scorers = byLast.filter((p) => !WORDS.has(lastName(p)) && /\bTD\b/.test(entryOf(p)?.line ?? ""));
  return scorers.length === 1 ? [scorers[0].id] : [];
}

interface Upload extends Highlight {
  description: string;
}

/** The channel's newest uploads, newest first. */
async function uploads(key: string, pages: number): Promise<Upload[]> {
  const out: Upload[] = [];
  let token = "";
  for (let i = 0; i < pages; i++) {
    const data = await getJson(
      `${API}/playlistItems?part=snippet&maxResults=50&playlistId=${UPLOADS}&key=${key}${token && `&pageToken=${token}`}`,
    );
    for (const { snippet: s } of (data.items ?? []) as Loose[])
      if (s?.resourceId?.videoId && s.publishedAt)
        out.push({
          id: String(s.resourceId.videoId),
          title: String(s.title ?? "").slice(0, 200),
          description: String(s.description ?? ""),
          at: String(s.publishedAt),
        });
    token = String(data.nextPageToken ?? "");
    if (!token) break;
  }
  return out;
}

/** Asks YouTube about clips saved long ago: titles may have changed, and deleted ones go. */
async function recheck(key: string, clips: SavedClip[], now: number): Promise<SavedClip[]> {
  const old = clips.filter((c) => now - c.checked > RECHECK_MS).slice(0, 50);
  if (!old.length) return clips;
  const data = await getJson(`${API}/videos?part=snippet&id=${old.map((c) => c.id).join(",")}&key=${key}`);
  const titles = new Map(((data.items ?? []) as Loose[]).map((v) => [String(v.id), String(v.snippet?.title ?? "")]));
  return clips.flatMap((c) => {
    if (!old.includes(c)) return [c];
    const title = titles.get(c.id);
    return title === undefined ? [] : [{ ...c, title: title || c.title, checked: now }];
  });
}

/** Whether this copy of the function has looked yet: a new one always does, so a new key works at once. */
let looked = false;

/** Every minute while there are games (and for a while after), once an hour otherwise. */
export async function highlightsTick(store: AuthStore, now = Date.now(), key = process.env.YOUTUBE_API_KEY) {
  if (!key) return;
  const live = await getLive(now);
  if (looked && !teamsAt(now, live).size && new Date(now).getUTCMinutes() !== 0) return;
  looked = true;
  const season = seasonOf(now);
  const saved = await store.getHighlights(season);
  try {
    const clips = new Map((await recheck(key, saved ?? [], now)).map((c) => [c.id, c]));
    for (const { id, title, description, at } of await uploads(key, saved ? 1 : FIRST_PAGES)) {
      if (seasonOf(Date.parse(at)) !== season) continue;
      const was = clips.get(id);
      // Matched once, it stays: later the live file is on another week and may know less.
      const players = was?.players ?? playersIn({ title, description, at }, live);
      if (players.length) clips.set(id, { id, title, at, players, checked: was?.checked ?? now });
    }
    const next = [...clips.values()].sort((a, b) => b.at.localeCompare(a.at));
    if (!saved || JSON.stringify(next) !== JSON.stringify(saved)) await store.putHighlights(season, next);
  } catch (err) {
    // The address of a failed request has the key in it, which doesn't belong in the log.
    throw new Error(`Highlights: ${String(err).split(key).join("***")}`);
  }
}

/** One player's clips this season, newest first. */
export async function getHighlights(store: AuthStore, encodedId: string, now = Date.now()): Promise<AuthResult> {
  let playerId: string;
  try {
    playerId = decodeURIComponent(encodedId);
  } catch {
    return { status: 400, body: { error: "Unknown player." } };
  }
  const season = seasonOf(now);
  const all = await cached(`highlights:${season}`, () => store.getHighlights(season), 20_000);
  const clips = (all ?? [])
    .filter((c) => c.players.includes(playerId))
    .slice(0, 40)
    .map(({ id, title, at }): Highlight => ({ id, title, at }));
  return { status: 200, body: { clips } };
}
