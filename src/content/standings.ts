import type { StandingRow } from "@/lib/playoffs/seed";

// Regular-season standings, hand-updated after each week's games are final.
// Seeds on the Playoffs and Toilet Bowl tabs are computed from this; the
// brackets themselves live in postseason.ts.

export const STANDINGS_THROUGH_WEEK = 14;
export const REGULAR_SEASON_WEEKS = 14;

export const standings: StandingRow[] = [
  { manager: "Matthew", wins: 12, losses: 2, ties: 0, pointsFor: 1683.82, pointsAgainst: 1495.96, streak: "L1" },
  { manager: "Ethan", wins: 9, losses: 5, ties: 0, pointsFor: 1760.08, pointsAgainst: 1526.74, streak: "W1" },
  { manager: "Jonathan", wins: 8, losses: 6, ties: 0, pointsFor: 1565.58, pointsAgainst: 1459.9, streak: "L2" },
  { manager: "Zachary", wins: 8, losses: 6, ties: 0, pointsFor: 1553.14, pointsAgainst: 1503.38, streak: "W2" },
  { manager: "lanny", wins: 8, losses: 6, ties: 0, pointsFor: 1491.54, pointsAgainst: 1627.9, streak: "W1" },
  { manager: "Nicholas", wins: 8, losses: 6, ties: 0, pointsFor: 1435.24, pointsAgainst: 1397.74, streak: "W1" },
  { manager: "Isaiah", wins: 6, losses: 8, ties: 0, pointsFor: 1546.5, pointsAgainst: 1533.4, streak: "W2" },
  { manager: "Chris", wins: 6, losses: 8, ties: 0, pointsFor: 1451.5, pointsAgainst: 1503.9, streak: "W3" },
  { manager: "Raymond", wins: 5, losses: 9, ties: 0, pointsFor: 1562.88, pointsAgainst: 1637, streak: "L3" },
  { manager: "Daniel", wins: 5, losses: 9, ties: 0, pointsFor: 1390.8, pointsAgainst: 1521.08, streak: "L1" },
  { manager: "Andrew", wins: 5, losses: 9, ties: 0, pointsFor: 1313.32, pointsAgainst: 1399.76, streak: "L3" },
  { manager: "Noah", wins: 4, losses: 10, ties: 0, pointsFor: 1342.58, pointsAgainst: 1490.22, streak: "L1" },
];

/** Shown above both brackets until the regular season is final. */
export function seedingNote(): string {
  return STANDINGS_THROUGH_WEEK < REGULAR_SEASON_WEEKS
    ? `Seeds as of Week ${STANDINGS_THROUGH_WEEK}. Week ${REGULAR_SEASON_WEEKS} can still shuffle them.`
    : "Final seeds.";
}
