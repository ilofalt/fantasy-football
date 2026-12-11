import type { StandingRow } from "@/lib/playoffs/seed";

// Regular-season standings, hand-updated after each week's games are final.
// Seeds on the Playoffs and Toilet Bowl tabs are computed from this; the
// brackets themselves live in postseason.ts.

export const STANDINGS_THROUGH_WEEK = 13;
export const REGULAR_SEASON_WEEKS = 14;

export const standings: StandingRow[] = [
  { manager: "Matthew", wins: 12, losses: 1, ties: 0, pointsFor: 1601.56, pointsAgainst: 1356.36, streak: "W8" },
  { manager: "Ethan", wins: 8, losses: 5, ties: 0, pointsFor: 1604.04, pointsAgainst: 1381.42, streak: "L1" },
  { manager: "Jonathan", wins: 8, losses: 5, ties: 0, pointsFor: 1489.54, pointsAgainst: 1357.72, streak: "L1" },
  { manager: "Zachary", wins: 7, losses: 6, ties: 0, pointsFor: 1430.42, pointsAgainst: 1419.24, streak: "W1" },
  { manager: "lanny", wins: 7, losses: 6, ties: 0, pointsFor: 1355.26, pointsAgainst: 1510.72, streak: "L2" },
  { manager: "Nicholas", wins: 7, losses: 6, ties: 0, pointsFor: 1333.56, pointsAgainst: 1321.7, streak: "L1" },
  { manager: "Raymond", wins: 5, losses: 8, ties: 0, pointsFor: 1417.56, pointsAgainst: 1480.96, streak: "L2" },
  { manager: "Isaiah", wins: 5, losses: 8, ties: 0, pointsFor: 1406.4, pointsAgainst: 1451.64, streak: "W1" },
  { manager: "Chris", wins: 5, losses: 8, ties: 0, pointsFor: 1363.72, pointsAgainst: 1443.64, streak: "W2" },
  { manager: "Daniel", wins: 5, losses: 8, ties: 0, pointsFor: 1273.62, pointsAgainst: 1384.8, streak: "W2" },
  { manager: "Andrew", wins: 5, losses: 8, ties: 0, pointsFor: 1253.56, pointsAgainst: 1311.98, streak: "L2" },
  { manager: "Noah", wins: 4, losses: 9, ties: 0, pointsFor: 1258.44, pointsAgainst: 1367.5, streak: "W1" },
];

/** Shown above both brackets until the regular season is final. */
export function seedingNote(): string {
  return STANDINGS_THROUGH_WEEK < REGULAR_SEASON_WEEKS
    ? `Seeds as of Week ${STANDINGS_THROUGH_WEEK}. Week ${REGULAR_SEASON_WEEKS} can still shuffle them.`
    : "Final seeds.";
}
