import { playerKey } from "@/lib/live/types";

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

// A touchdown notification's link: the scorer's matchup (or My Team on a bye), ending in "/td/<player>/<n>",
// so the page can play his touchdown once it's there (src/components/beta/LivePlay.tsx). `n` is how many he has,
// which makes each link its own: opening the same address twice wouldn't tell the page anything happened.

/** Who scored, the same on the server and the page: playerKey, or "DEF|PHI". */
export const scorerKey = (p: { name: string; team: string; pos: string }) =>
  p.pos === "DEF" ? `DEF|${p.team}` : playerKey(p.name, p.team);

export function touchdownHash(scorer: string, n: number, game: [string, string] | null): string {
  const to = `td/${encodeURIComponent(scorer)}/${n}`;
  return game ? `#matchups/${game.join("-vs-").toLowerCase()}/${to}` : `#team/${to}`;
}

/** A link's anchor, with the scorer taken off the end if it's a touchdown's. */
export function splitTouchdown(anchor: string | null): { anchor: string | null; scorer: string | null } {
  const m = /^(?:(.+)\/)?td\/([^/]+)\/\d+$/.exec(anchor ?? "");
  return m ? { anchor: m[1] ?? null, scorer: m[2] } : { anchor, scorer: null };
}
