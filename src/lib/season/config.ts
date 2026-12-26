// The season's year, length and dates, in one place for the site, the beta, Second Season and the
// Lambdas. Each new season, update this file first; everything that depends on the year reads it.

/** The fantasy season. It runs from September into January of the next year. */
export const SEASON = 2026;
/** Weeks 1-14 are the regular season; 15-17 the playoffs, the Toilet Bowl and the placement games. */
export const REGULAR_SEASON_WEEKS = 14;
export const LAST_WEEK = 17;
/** The NFL's regular season, a week longer than the league's. */
export const NFL_REGULAR_SEASON_WEEKS = 18;

/** Second Season (/ss.html), over the NFL playoffs. These follow the NFL's calendar, so check them each year. */
export const SECOND_SEASON = {
  /** Tuesday after the league's Week 17, midnight Mountain: the real game can start from here. */
  opens: Date.UTC(2027, 0, 5, 7),
  /**
   * The day keep-7 picks are due. They lock at 11:59 PM Mountain that night. It's two days after the NFL's
   * last regular-season game (the Tuesday after Week 18), so everyone knows which teams made the playoffs.
   * Every NFL player is then on waivers until 11:59 PM Thursday, two nights later, before Wild Card weekend.
   */
  keepDay: Date.UTC(2027, 0, 12, 19),
  /** 3 AM Eastern on the Monday after the NFL's last regular-season game: the playoff field is set. */
  fieldSet: Date.UTC(2027, 0, 11, 8),
} as const;

/**
 * The season a moment belongs to. January and February count toward the season that started the fall
 * before; March on counts toward the coming one. (UTC is close enough: nothing happens at the turn.)
 */
export function seasonOf(ms: number): number {
  const d = new Date(ms);
  return d.getUTCMonth() < 2 ? d.getUTCFullYear() - 1 : d.getUTCFullYear();
}
