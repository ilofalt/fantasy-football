import type { LiveGame } from "./types";

// How much of an NFL game is left, so a player's projection can count for the part of his game
// still to play: points so far plus projection × share left, the way Yahoo and Sleeper project live.

const QUARTER = 15 * 60;
const GAME = 4 * QUARTER;
const ORDINAL: Record<string, number> = { "1st": 1, "2nd": 2, "3rd": 3, "4th": 4 };

/** Share of the game still to play, 0 to 1: 1 before kickoff (or no game), 0 once it's over or in overtime. */
export function gameLeft(game: LiveGame | undefined): number {
  // Started, but ESPN has no stats for it yet: its zeros aren't real, so it isn't over either.
  if (!game || game.state === "pre" || game.unscored) return 1;
  if (game.state === "post") return 0;
  if (game.period !== undefined && game.clock !== undefined) {
    if (game.period > 4) return 0;
    return clamp(((4 - game.period) * QUARTER + game.clock) / GAME);
  }
  return fromDetail(game.detail);
}

/** Reads ESPN's short status ("4:12 - 3rd", "Halftime", "End of 1st") when the file has no clock. */
function fromDetail(detail: string): number {
  const d = detail.trim();
  if (/half/i.test(d)) return 0.5;
  if (/OT/.test(d)) return 0;
  const end = d.match(/end of (?:the )?(1st|2nd|3rd|4th)/i);
  if (end) return clamp((4 - ORDINAL[end[1].toLowerCase()]) / 4);
  const clock = d.match(/(\d{1,2}):(\d{2})\s*-\s*(1st|2nd|3rd|4th)/i);
  if (clock) {
    const secs = Number(clock[1]) * 60 + Number(clock[2]);
    return clamp(((4 - ORDINAL[clock[3].toLowerCase()]) * QUARTER + secs) / GAME);
  }
  // In progress but unreadable (a delay, say): call it half done.
  return 0.5;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** A started player's live projection: what he has plus his projection for the rest of his game. */
export function liveProjected(points: number, projected: number, left: number): number {
  return points + projected * left;
}
