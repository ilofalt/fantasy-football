import type { Blunder } from "@/lib/live/play";
import { nameKey, playerKey } from "@/lib/live/types";

// Deep links: "#<tab>" opens a tab, "#<tab>/<item>" opens the tab and scrolls
// to the element with id <item> (a news story, award, trade, or section).

export interface ParsedHash {
  tab: string | null;
  anchor: string | null;
}

export function parseHash(hash: string): ParsedHash {
  const raw = decodeURIComponent(hash.replace(/^#/, ""));
  if (!raw) return { tab: null, anchor: null };
  const [tab, ...rest] = raw.split("/");
  const anchor = rest.join("/");
  return { tab: tab || null, anchor: anchor || null };
}

export function permalinkHash(tab: string, anchor?: string): string {
  return anchor ? `#${tab}/${encodeURIComponent(anchor)}` : `#${tab}`;
}

// A touchdown notification's link: the scorer's matchup (or My Team on a bye), ending in
// "/td/<player>/<n>/<points>", so the page can play his touchdown once it's there
// (src/components/beta/LivePlay.tsx). `n` is how many he has, which makes each link its own: opening the same
// address twice wouldn't tell the page anything happened. `points` is what this one was worth.

/** Who scored, the same on the server and the page: playerKey, or "DEF|PHI". */
export const scorerKey = (p: { name: string; team: string; pos: string }) =>
  p.pos === "DEF" ? `DEF|${p.team}` : playerKey(p.name, p.team);

export function touchdownHash(scorer: string, n: number, points: number, game: [string, string] | null): string {
  const to = `td/${encodeURIComponent(scorer)}/${n}/${points}`;
  return game ? `#matchups/${game.join("-vs-").toLowerCase()}/${to}` : `#team/${to}`;
}

/** One touchdown, the same from its notification's link as from the live points: who scored and his how-manieth. */
export const touchdownId = (scorer: string, n: number) => `${scorer}/${n}`;

// A mistake's link is the same with "/bad/<player>/<what>/<n>" on the end: his lost fumble, interception, or
// missed field goal or extra point (what), and how many of those he has (n).

export function blunderHash(scorer: string, what: Blunder, n: number, game: [string, string] | null): string {
  const to = `bad/${encodeURIComponent(scorer)}/${what}/${n}`;
  return game ? `#matchups/${game.join("-vs-").toLowerCase()}/${to}` : `#team/${to}`;
}

/** One mistake, the same from its notification's link as from the live points. */
export const blunderId = (scorer: string, what: Blunder, n: number) => `${scorer}/${what}/${n}`;

const BLUNDER_WORDS: readonly Blunder[] = ["fumble", "int", "fg", "xp"];

/** A link's anchor, with the touchdown or mistake taken off the end if it has one. */
export function splitTouchdown(anchor: string | null): {
  anchor: string | null;
  touchdown: { scorer: string; n: number; points: number } | null;
  blunder: { scorer: string; what: Blunder; n: number } | null;
} {
  const m = /^(?:(.+)\/)?td\/([^/]+)\/(\d+)\/(\d{1,2})$/.exec(anchor ?? "");
  if (m)
    return { anchor: m[1] ?? null, touchdown: { scorer: m[2], n: Number(m[3]), points: Number(m[4]) }, blunder: null };
  const b = /^(?:(.+)\/)?bad\/([^/]+)\/([a-z]+)\/(\d+)$/.exec(anchor ?? "");
  if (b && (BLUNDER_WORDS as string[]).includes(b[3]))
    return { anchor: b[1] ?? null, touchdown: null, blunder: { scorer: b[2], what: b[3] as Blunder, n: Number(b[4]) } };
  return { anchor, touchdown: null, blunder: null };
}

// A player joining a roster: his note's link is the manager's matchup (or My Team on a bye) ending in
// "/new/<player>,<player>/<waiver|trade>", so the page can play each one arriving on his row
// (src/components/beta/ArrivalFx.tsx). Each player is his nameKey, the way the rows know him.

export type ArrivalKind = "waiver" | "trade";

export function arrivalHash(names: readonly string[], kind: ArrivalKind, game: [string, string] | null): string {
  const to = `new/${names.map((n) => encodeURIComponent(nameKey(n))).join(",")}/${kind}`;
  return game ? `#matchups/${game.join("-vs-").toLowerCase()}/${to}` : `#team/${to}`;
}

/** A link's anchor, with the players arriving taken off the end if it has them. */
export function splitArrival(anchor: string | null): {
  anchor: string | null;
  arrival: { keys: string[]; kind: ArrivalKind } | null;
} {
  const m = /^(?:(.+)\/)?new\/([^/]+)\/(waiver|trade)$/.exec(anchor ?? "");
  if (!m) return { anchor, arrival: null };
  const keys = m[2].split(",").filter(Boolean);
  return { anchor: m[1] ?? null, arrival: keys.length ? { keys, kind: m[3] as ArrivalKind } : null };
}
