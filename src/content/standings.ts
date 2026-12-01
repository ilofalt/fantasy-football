import type { StandingRow } from "@/lib/playoffs/seed";

// Regular-season standings, hand-updated after each week's games are final.
// Seeds and both brackets on the Playoff Picture tab are computed from this.

export const STANDINGS_THROUGH_WEEK = 12;
export const REGULAR_SEASON_WEEKS = 14;

export const standings: StandingRow[] = [
  { manager: "Matthew", wins: 11, losses: 1, ties: 0, pointsFor: 1480.96, pointsAgainst: 1281.9, streak: "W7" },
  { manager: "Ethan", wins: 8, losses: 4, ties: 0, pointsFor: 1505.62, pointsAgainst: 1277.84, streak: "W2" },
  { manager: "Jonathan", wins: 8, losses: 4, ties: 0, pointsFor: 1395.3, pointsAgainst: 1238.2, streak: "W1" },
  { manager: "lanny", wins: 7, losses: 5, ties: 0, pointsFor: 1280.8, pointsAgainst: 1390.12, streak: "L1" },
  { manager: "Nicholas", wins: 7, losses: 5, ties: 0, pointsFor: 1238.14, pointsAgainst: 1201.12, streak: "W1" },
  { manager: "Zachary", wins: 6, losses: 6, ties: 0, pointsFor: 1321.42, pointsAgainst: 1324.12, streak: "L1" },
  { manager: "Raymond", wins: 5, losses: 7, ties: 0, pointsFor: 1318.48, pointsAgainst: 1379.1, streak: "L1" },
  { manager: "Andrew", wins: 5, losses: 7, ties: 0, pointsFor: 1158.44, pointsAgainst: 1203.98, streak: "L1" },
  { manager: "Isaiah", wins: 4, losses: 8, ties: 0, pointsFor: 1304.54, pointsAgainst: 1352.56, streak: "L4" },
  { manager: "Chris", wins: 4, losses: 8, ties: 0, pointsFor: 1260.14, pointsAgainst: 1345.22, streak: "W1" },
  { manager: "Daniel", wins: 4, losses: 8, ties: 0, pointsFor: 1154.1, pointsAgainst: 1290.56, streak: "W1" },
  { manager: "Noah", wins: 3, losses: 9, ties: 0, pointsFor: 1137.86, pointsAgainst: 1272.08, streak: "L4" },
];

export const bubbleNotes: string[] = [
  "Matthew (11-1) has clinched the 1st seed and a first-round bye in his first playoff appearance ever. The last two weeks are a formality, so naturally he'll try harder than ever. Someone tell him the bye means he gets a week off.",
  "Ethan and Jonathan (8-4) have both clinched playoff spots and are racing for the 2nd seed and the last bye. Ethan has 110 more points, so a tie goes to him. Our model gives Ethan a 71% chance at the bye, which is about how often his head catches the light.",
  "lanny and Nicholas (7-5) each clinch a playoff spot with one more win. lanny plays Matthew; Nicholas plays Noah, who's eliminated. Nicholas has a kicker on bye in his lineup, so the AI has some work to do.",
  "Zachary (6-6) holds the 6th seed with an 86% chance. He plays Andrew, and a loss would open the door for Andrew and Ray. Officer Zachary is advised not to bench 30 points of defense this time.",
  "Raymond (5-7) is alive at 16%, the only team at 5-7 or worse who can survive a loss this week. He needs to beat Isaiah, and probably Ethan too, and needs Zachary to lose. He has the 4th-best all-play record in the league, which is why it's so satisfying that he's here. Fuck Ray.",
  "Andrew (5-7), Isaiah (4-8), Chris (4-8), and Daniel (4-8) are all in elimination games: a loss this week and they're out. Isaiah plays Ray, Chris plays Ethan, Daniel plays Jonathan, and Andrew plays Zachary. Isaiah, Chris, and Daniel would all need to win out and win a points tiebreaker at 6-8. We're rooting extra hard for Chris. Noah (3-9) is eliminated, by the worst team in league history.",
];
