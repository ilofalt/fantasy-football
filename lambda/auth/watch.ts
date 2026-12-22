import nflSchedule from "../../public/beta/nfl-schedule.json";
import type { LivePoints } from "../../src/lib/live/types";
import { getLive } from "./beta-live";

// A check, once a minute, that the scoreboard Lambda is still writing live points while an NFL game is
// on. It logs LIVE_POINTS_STALE when the file is too old, and a CloudWatch alarm (infra/alerts.tf)
// emails the commissioner. The page keeps showing the last good points either way.

/** Older than this during a game, the live file is stale. The scoreboard writes it every minute then. */
export const STALE_MS = 5 * 60_000;
/** ESPN takes a few minutes to start a game, so the check starts a little after kickoff. */
const KICKOFF_GRACE_MS = 10 * 60_000;
/** A game is on for at most this long after kickoff (the scoreboard keeps writing for hours after). */
const GAME_MS = 4 * 60 * 60_000;

type Schedule = { season: number; weeks: Record<string, Record<string, { start?: string }>> };

/** Kickoffs from the NFL schedule (regular season), ms. */
const kickoffs = (schedule: Schedule): number[] =>
  Object.values(schedule.weeks).flatMap((w) =>
    Object.values(w)
      .map((g) => Date.parse(g.start ?? ""))
      .filter((t) => !Number.isNaN(t)),
  );

/** Whether an NFL game is being played: by the schedule, or by the live file (which also has the playoffs). */
export function gameOn(live: LivePoints | null, now: number, schedule: Schedule = nflSchedule as Schedule): boolean {
  if (kickoffs(schedule).some((t) => now >= t + KICKOFF_GRACE_MS && now <= t + GAME_MS)) return true;
  return Object.values(live?.games ?? {}).some((g) => {
    if (g.state === "in") return true;
    const start = Date.parse(g.start ?? "");
    return g.state === "pre" && now >= start + KICKOFF_GRACE_MS && now <= start + GAME_MS;
  });
}

/** Why the live points are stale right now, or null if they're fine (or no game is on). */
export function staleness(live: LivePoints | null, now: number, schedule?: Schedule): string | null {
  if (!gameOn(live, now, schedule)) return null;
  if (!live) return "live-points.json couldn't be read during a game";
  const age = now - Date.parse(live.updatedAt);
  return age > STALE_MS ? `live-points.json is ${Math.round(age / 60_000)} minutes old during a game` : null;
}

export async function watchLive(now = Date.now()): Promise<void> {
  const problem = staleness(await getLive(now), now);
  if (problem) console.error(`LIVE_POINTS_STALE: ${problem}`);
}
