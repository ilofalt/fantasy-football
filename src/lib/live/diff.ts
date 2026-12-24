import { sameWeek } from "./keep";
import type { LiveEntry, LiveGame, LivePoints } from "./types";

// Live points travel to open pages as changes, not whole files. When the scoreboard Lambda writes a new
// data/live-points.json, it also sends every open page just the games, players and defenses that differ
// from the last file, and the page lays them over the copy it has. A change says which file it follows
// (`since`); a page holding a different one has missed something and loads the file instead.

export interface LiveDiff {
  type: "points";
  /** The updatedAt of the file this change follows. */
  since: string;
  updatedAt: string;
  season: number;
  seasonType: number;
  week: number;
  /** Only what's different. Nothing is ever taken out (see keepLast), so there's nothing to remove. */
  games?: Record<string, LiveGame>;
  players?: Record<string, LiveEntry>;
  defenses?: Record<string, LiveEntry>;
}

function changed<T>(prev: Record<string, T>, next: Record<string, T>): Record<string, T> | undefined {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(next)) if (JSON.stringify(prev[k]) !== JSON.stringify(v)) out[k] = v;
  return Object.keys(out).length ? out : undefined;
}

/** What changed from `prev` to `next`. Null when they aren't the same week (pages load the new file). */
export function liveDiff(prev: LivePoints | null, next: LivePoints): LiveDiff | null {
  if (!prev || !sameWeek(prev, next)) return null;
  const games = changed(prev.games, next.games);
  const players = changed(prev.players, next.players);
  const defenses = changed(prev.defenses, next.defenses);
  return {
    type: "points",
    since: prev.updatedAt,
    updatedAt: next.updatedAt,
    season: next.season,
    seasonType: next.seasonType,
    week: next.week,
    ...(games ? { games } : {}),
    ...(players ? { players } : {}),
    ...(defenses ? { defenses } : {}),
  };
}

/** Whether anything besides the time changed. */
export const hasChanges = (d: LiveDiff) => !!(d.games || d.players || d.defenses);

/**
 * Whether a change is worth sending right away: someone's points, a score, a quarter, a game starting or
 * ending. A clock that ticked on and nothing else can wait (see the scoreboard Lambda).
 */
export function matters(prev: LivePoints, d: LiveDiff): boolean {
  if (d.players || d.defenses) return true;
  return Object.entries(d.games ?? {}).some(([team, g]) => {
    const was = prev.games[team];
    return (
      !was || was.state !== g.state || was.score !== g.score || was.oppScore !== g.oppScore || was.period !== g.period
    );
  });
}

/** The page's copy with a change laid over it. Null when it doesn't follow from that copy. */
export function applyLiveDiff(cur: LivePoints | null, d: LiveDiff): LivePoints | null {
  if (!cur || cur.updatedAt !== d.since) return null;
  if (cur.week !== d.week || cur.season !== d.season || cur.seasonType !== d.seasonType) return null;
  return {
    ...cur,
    updatedAt: d.updatedAt,
    games: d.games ? { ...cur.games, ...d.games } : cur.games,
    players: d.players ? { ...cur.players, ...d.players } : cur.players,
    defenses: d.defenses ? { ...cur.defenses, ...d.defenses } : cur.defenses,
  };
}
