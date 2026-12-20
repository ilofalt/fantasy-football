// When a week's recap stops popping up on its own: the end of the Wednesday after the week's last
// game (midnight Mountain time, the league's), or the next week's first kickoff if that comes sooner
// (a Wednesday Christmas game, say). After that it only opens from the Recap button or the news.

type Schedule = { weeks: Record<string, Record<string, { start?: string }>> };

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Mountain Standard Time; in September and October (daylight time) the cutoff lands at 1 AM instead. */
const MOUNTAIN_OFFSET = -7 * HOUR;

function kickoffs(schedule: Schedule, week: number): number[] {
  return Object.values(schedule.weeks[String(week)] ?? {})
    .map((g) => (g.start ? Date.parse(g.start) : NaN))
    .filter((t) => !Number.isNaN(t));
}

/** The end of the first Wednesday (Mountain time) after `t`. */
function endOfNextWednesday(t: number): number {
  const local = t + MOUNTAIN_OFFSET;
  const midnight = Math.floor(local / DAY) * DAY;
  const day = new Date(midnight).getUTCDay(); // 0 Sunday … 4 Thursday
  const toThursday = (4 - day + 7) % 7 || 7;
  return midnight + toThursday * DAY - MOUNTAIN_OFFSET;
}

/** When week `week`'s recap stops popping up, as a timestamp; null when the schedule doesn't have the week. */
export function recapPopUpEnds(schedule: Schedule, week: number): number | null {
  const games = kickoffs(schedule, week);
  if (!games.length) return null;
  const wednesday = endOfNextWednesday(Math.max(...games));
  const next = kickoffs(schedule, week + 1);
  return next.length ? Math.min(wednesday, Math.min(...next)) : wednesday;
}
