import type { StandingRow } from "@/lib/playoffs/seed";

// Regular-season standings, hand-updated after each week's games are final.
// Seeds and both brackets on the Playoff Picture tab are computed from this.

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

export const bubbleNotes: string[] = [
  "The playoff field is set: Matthew, Ethan, Jonathan, Zachary, lanny, and Nicholas. Week 14 only decides the seeds. Ray's loss to Isaiah locked it in a week early. Fuck Ray.",
  "Matthew (12-1) is the 1st seed, with a league-record 12 wins and eight straight. A win over Isaiah makes it nine straight, a new record. Someone tell him the bye week is a week off, not a trophy.",
  "Ethan and Jonathan (8-5) are playing for the last bye. Ethan has 114.5 more points, so a win over Ray locks it up. If Ethan loses and Jonathan beats Nicholas, Jonathan gets it. Our model gives Ethan 79%. If he blows it, his head will be the only thing in the league redder than Ray's.",
  "Zachary, lanny, and Nicholas (7-6) will finish 4th, 5th, and 6th. Points break ties: Zachary leads with 1,430.42, then lanny (1,355.26) and Nicholas (1,333.56). The 4th and 5th seeds play each other in round 1; the 6th seed gets the 3rd seed.",
  "The Toilet Bowl is set too: Raymond, Isaiah, Chris, Daniel, and Andrew are 5-8, and Noah is 4-9. Seeds 7-10 play in round 1 (7 vs. 10, 8 vs. 9), and the bottom two get a bye. Ray has the 3rd-best all-play record in the league and is headed for the Toilet Bowl. Chris got there with two straight wins and the confidence of a champion, bless him. Danny says the peptides will carry him to the Toilet Bowl title.",
];
