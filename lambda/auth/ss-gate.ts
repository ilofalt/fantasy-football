import { currentMatchups } from "../../src/content/matchups";
import { SS_NOTIFICATIONS } from "../../src/lib/notify/config";
import { LAST_WEEK, SECOND_SEASON } from "../../src/lib/season/config";

// When Second Season goes live: once the league's Week 17 is over and its file has Yahoo's final numbers.
// Until then it's being set up, and nobody is sent its notifications.

/** Week 17 is over and its file has Yahoo's final numbers. */
export const yahooDone = (now: number) =>
  now >= SECOND_SEASON.opens && currentMatchups.week === LAST_WEEK && currentMatchups.status === "final";

/** Whether Second Season sends notifications: switched on (SS_NOTIFICATIONS), and only once Week 17 is final. */
export const ssNotifying = (now = Date.now()) => SS_NOTIFICATIONS && yahooDone(now);
