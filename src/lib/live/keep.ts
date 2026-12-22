import type { GameShape, LiveEntry, LiveGame, LivePoints } from "./types";

// Points never drop off because ESPN had a problem. ESPN's feeds don't only fail outright: they also
// answer with half a box score, an empty play list, a pregame page for a game that's on, a scoreboard
// with a game missing, or the wrong week. This file decides what to believe. The scoreboard Lambda uses
// it before it writes a file and the pages use it before they show one. A real change (a stat
// correction, a sack, a defense giving up a score) still lowers a score as it should.

/** How far a reading may fall behind the last one before it's in doubt: plays do get merged or taken back. */
const SLACK = 2;
/** A reading in doubt that stays the same this long is ESPN's final word (duplicate plays cleaned up). */
export const SHORT_HOLD_MS = 30 * 60_000;

/**
 * Whether one reading of a game can be used. "broken": parts of the game are missing, never use it.
 * "short": a little less of the game than last time, so wait and see. `prev` is the last good reading.
 */
export function judge(next: GameShape, over: boolean, prev?: GameShape | null): "ok" | "short" | "broken" {
  // Both teams' game totals are there from kickoff; without them a defense would score as if it allowed nothing.
  if (next.teams < 2) return "broken";
  if (over && (next.rows === 0 || next.plays < 50 || next.drives === 0)) return "broken";
  if (!prev) return "ok";
  const counts = ["plays", "drives", "rows", "touches"] as const;
  // A whole part of a team's box score gone (every one of its passers, say), or a fifth of the game.
  if (prev.parts.some((p) => !next.parts.includes(p))) return "broken";
  if (counts.some((k) => prev[k] > 5 && next[k] < prev[k] * 0.8)) return "broken";
  if (prev.score > 8 && next.score === 0) return "broken";
  return counts.some((k) => next[k] < prev[k] - SLACK) ? "short" : "ok";
}

const time = (s: string | undefined) => Date.parse(s ?? "") || 0;

export const sameWeek = (a: LivePoints, b: LivePoints) =>
  a.week === b.week && a.season === b.season && a.seasonType === b.seasonType;

function withMissing(prev: Record<string, LiveEntry>, next: Record<string, LiveEntry>): Record<string, LiveEntry> {
  const lost = Object.entries(prev).filter(([k]) => !(k in next));
  return lost.length ? { ...next, ...Object.fromEntries(lost) } : next;
}

/**
 * The new live points with whatever the last ones had and these lack: a player, a defense, a game, or a
 * game that went back to "not started" after its kickoff. An older copy never replaces a newer one, and
 * a new week starts clean.
 */
export function keepLast(prev: LivePoints | null, next: LivePoints | null): LivePoints | null {
  if (!next) return prev;
  if (!prev) return next;
  if (time(next.updatedAt) < time(prev.updatedAt)) return prev;
  if (!sameWeek(prev, next)) return next;
  const games = { ...next.games };
  let kept = false;
  for (const [team, was] of Object.entries(prev.games)) {
    const is: LiveGame | undefined = games[team];
    const undone = is?.state === "pre" && was.state !== "pre" && time(is.start) <= time(next.updatedAt);
    if (!is || undone) {
      games[team] = was;
      kept = true;
    } else if (is.state !== "pre" && is.score === undefined && was.score !== undefined) {
      games[team] = { ...is, score: was.score, oppScore: was.oppScore };
      kept = true;
    }
  }
  const players = withMissing(prev.players, next.players);
  const defenses = withMissing(prev.defenses, next.defenses);
  return kept || players !== next.players || defenses !== next.defenses ? { ...next, games, players, defenses } : next;
}
