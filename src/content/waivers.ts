import { weeklyData } from "@/content/weekly";
import { stintPoints, type Stint } from "@/lib/waivers/points";

// Best waiver-wire and free-agent pickups, hand-updated each week. The season leaderboard's points and
// weeks count themselves from the weekly files (see SeasonPickupSource).
//
// A pickup's points are the fantasy points the player scored while on the
// roster of the team that added him, counting each week he was on that roster
// at Sunday kickoff. Re-adding your own draft pick after dropping him doesn't
// count as a pickup.
//
// Last updated: Week 16 final, including Monday night (Dec 28, 2026).

export const WAIVERS_UPDATED = "Week 16 final · Mon Dec 28, 2026";
export const CURRENT_WEEK = 16;

export interface Pickup {
  player: string;
  /** e.g. "WR · LV" */
  position: string;
  manager: string;
  /** e.g. "Oct 14" */
  added: string;
  /** FAAB bid in dollars; 0 for a free-agent add or a $0 claim. */
  cost: number;
  /** "Waiver" for a claim, "Free agent" for an immediate add. */
  method: "Waiver" | "Free agent";
  points: number;
  /** Weeks the player was on the roster at Sunday kickoff. */
  weeksOnRoster: number;
  /** Set if the player is no longer on the team, e.g. "Dropped Oct 14". */
  status?: string;
  blurb: string;
}

/**
 * A season pickup as it's written here: his points and weeks on the roster are counted from the weekly
 * files (src/lib/waivers/points.ts), so the weekly update doesn't add them by hand. Set `toWeek` when he
 * leaves the team.
 */
export type SeasonPickupSource = Omit<Pickup, "points" | "weeksOnRoster"> &
  Omit<Stint, "player" | "position" | "manager">;

export interface ManagerWaiverRecord {
  manager: string;
  points: number;
  pickups: number;
  faabSpent: number;
}

export const weekPickups: Pickup[] = [
  {
    player: "Caleb Douglas",
    position: "WR · MIA",
    manager: "Andrew",
    added: "Dec 25",
    cost: 0,
    method: "Free agent",
    points: 21.5,
    weeksOnRoster: 1,
    blurb:
      "A free agent on Christmas, five days after Nicholas cut him, then 180 yards. Andrew lost to Daniel by 7.12 anyway and is in the Toilet Bowl final.",
  },
  {
    player: "Panthers",
    position: "D/ST · CAR",
    manager: "Jonathan",
    added: "Dec 26",
    cost: 0,
    method: "Free agent",
    points: 19.0,
    weeksOnRoster: 1,
    blurb:
      "Added Saturday for the Commanders, then five interceptions. Jonathan lost to lanny anyway, with the week's best player on his bench.",
  },
  {
    player: "Saints",
    position: "D/ST · NO",
    manager: "Chris",
    added: "Dec 23",
    cost: 0,
    method: "Waiver",
    points: 17.5,
    weeksOnRoster: 1,
    blurb: "A $0 claim with three interceptions, in a 0.14-point loss. A masterclass in defense scouting, honestly.",
  },
  {
    player: "Evan McPherson",
    position: "K · CIN",
    manager: "Andrew",
    added: "Dec 25",
    cost: 0,
    method: "Free agent",
    points: 14.1,
    weeksOnRoster: 1,
    blurb: "Added on Christmas, and Andrew cut Cameron Dicker the next day. McPherson outscored him by 5.80.",
  },
  {
    player: "Tank Bigsby",
    position: "RB · PHI",
    manager: "Nicholas",
    added: "Dec 23",
    cost: 0,
    method: "Free agent",
    points: 13.2,
    weeksOnRoster: 1,
    blurb:
      "Added Wednesday for Gunnar Helm, a tight end the AI had claimed twelve hours earlier, and ran one in. The best thing it did all week.",
  },
  {
    player: "Fernando Mendoza",
    position: "QB · LV",
    manager: "Zachary",
    added: "Dec 23",
    cost: 2,
    method: "Waiver",
    points: 11.74,
    weeksOnRoster: 1,
    blurb:
      "$2 for the quarterback Noah dropped. He started over Patrick Mahomes (14.84) and Jayden Daniels (13.92) in a semifinal loss.",
  },
  {
    player: "Keenan Allen",
    position: "WR · SF",
    manager: "Chris",
    added: "Dec 25",
    cost: 0,
    method: "Free agent",
    points: 9.9,
    weeksOnRoster: 1,
    blurb:
      "Added on Christmas for Jacory Croskey-Merritt, who scored 24.20 on waivers. Allen scored 9.90 on the bench, and Chris lost by 0.14.",
  },
  {
    player: "Matt Gay",
    position: "K · LV",
    manager: "Chris",
    added: "Dec 23",
    cost: 0,
    method: "Waiver",
    points: 9.7,
    weeksOnRoster: 1,
    blurb:
      "A $0 claim for Spencer Shrader. He missed from 41, and Chris lost by 0.14. Nicholas and Matthew had both cut him already.",
  },
  {
    player: "DK Metcalf",
    position: "WR · PIT",
    manager: "Andrew",
    added: "Dec 26",
    cost: 5,
    method: "Waiver",
    points: 6.2,
    weeksOnRoster: 1,
    blurb: "$5 for a receiver Zachary dropped three days earlier. 6.20 on Andrew's bench.",
  },
  {
    player: "Kyle Pitts Sr.",
    position: "TE · ATL",
    manager: "Matthew",
    added: "Dec 23",
    cost: 4,
    method: "Waiver",
    points: 4.6,
    weeksOnRoster: 1,
    blurb:
      "$4 for Cade Otton, and 4.60 in Matthew's semifinal win. Matthew doesn't need much from a tight end. Or anyone.",
  },
];

const seasonPickupSources: SeasonPickupSource[] = [
  {
    player: "Bryce Young",
    position: "QB · CAR",
    manager: "lanny",
    added: "Sep 23",
    cost: 10,
    method: "Waiver",
    fromWeek: 3,
    earlier: { points: 36.6, weeks: 3 },
    blurb:
      "14.28 on lanny's bench in Week 16, in a perfect lineup, because Jordan Love scored more. The best pickup of the season, and he's spent half of it in the binder.",
  },
  {
    player: "C.J. Stroud",
    position: "QB · HOU",
    manager: "Andrew",
    added: "Oct 8",
    cost: 0,
    method: "Free agent",
    fromWeek: 5,
    earlier: { points: 22.44, weeks: 1 },
    blurb:
      "Two touchdowns (15.06) in Week 16, in a 7.12-point loss to Daniel. Still the best find by the manager who makes the fewest pickups.",
  },
  {
    player: "Emmett Johnson",
    position: "RB · KC",
    manager: "Matthew",
    added: "Aug 26",
    cost: 0,
    method: "Waiver",
    fromWeek: 1,
    earlier: { points: 20.56, weeks: 5 },
    blurb: "6.42 on Matthew's bench in his semifinal win. A $0 claim from August, headed to the championship game.",
  },
  {
    player: "Braelon Allen",
    position: "RB · NYJ",
    manager: "Isaiah",
    added: "Sep 30",
    cost: 41,
    method: "Waiver",
    fromWeek: 4,
    earlier: { points: 28.8, weeks: 2 },
    blurb:
      "22.50 on Isaiah's bench in Week 16, in a loss to Ray he'd have won with him. Isaiah travels light, and so does his lineup.",
  },
  {
    player: "Travis Kelce",
    position: "TE · KC",
    manager: "lanny",
    added: "Aug 26",
    cost: 1,
    method: "Waiver",
    fromWeek: 1,
    earlier: { points: 42.6, weeks: 5 },
    blurb:
      "7.50 in lanny's perfect lineup in Week 16, for 5th place. Claimed for a dollar, which is less than one booster pack.",
  },
  {
    player: "Will Reichard",
    position: "K · MIN",
    manager: "Zachary",
    added: "Aug 26",
    cost: 1,
    method: "Waiver",
    fromWeek: 1,
    earlier: { points: 75.3, weeks: 5 },
    blurb: "6.50 in Zachary's semifinal loss. A $1 kicker in the semifinals.",
  },
  {
    player: "Vikings",
    position: "D/ST · MIN",
    manager: "Ethan",
    added: "Sep 23",
    cost: 1,
    method: "Waiver",
    fromWeek: 3,
    earlier: { points: 49.5, weeks: 3 },
    blurb: "8.50, with a blocked kick, in Ethan's semifinal win. A $1 defense in the championship game.",
  },
  {
    player: "Jonah Coleman",
    position: "RB · DEN",
    manager: "Noah",
    added: "Sep 23",
    cost: 23,
    method: "Waiver",
    fromWeek: 3,
    earlier: { points: 0, weeks: 3 },
    blurb: "6.70 in Noah's 0.14-point win in Week 16. A rookie, so the dynasty team is thrilled.",
  },
  {
    player: "Isaiah Likely",
    position: "TE · NYG",
    manager: "Raymond",
    added: "Oct 4",
    cost: 0,
    method: "Free agent",
    fromWeek: 4,
    earlier: { points: 32.5, weeks: 2 },
    blurb:
      "96 yards and a Monday night touchdown (17.10) in Ray's win over Isaiah for 7th place. Isaiah dropped him in September.",
  },
  {
    player: "Tyler Shough",
    position: "QB · NO",
    manager: "Raymond",
    added: "Aug 28",
    cost: 0,
    method: "Free agent",
    fromWeek: 1,
    toWeek: 5,
    earlier: { points: 93.16, weeks: 5 },
    status: "Dropped Oct 14",
    blurb: "Four 16-plus-point games for a free agent before Ray let him go. Still on the board.",
  },
  {
    player: "Spencer Shrader",
    position: "K · IND",
    manager: "Nicholas",
    added: "Sep 30",
    cost: 12,
    method: "Waiver",
    fromWeek: 4,
    toWeek: 11,
    earlier: { points: 38.7, weeks: 2 },
    status: "Dropped Nov 25",
    blurb:
      "Nicholas dropped him for Jason Sanders on Nov 25. Chris claimed him in Week 14 and cut him for Matt Gay in Week 16.",
  },
  {
    player: "Woody Marks",
    position: "RB · HOU",
    manager: "Daniel",
    added: "Sep 16",
    cost: 65,
    method: "Waiver",
    fromWeek: 2,
    toWeek: 10,
    earlier: { points: 36.98, weeks: 4 },
    status: "Dropped Nov 18",
    blurb:
      "The biggest FAAB bid of the season, cut in November. He scored 9.40 for Andrew in Week 16. Danny says he'll get it back on the peptides.",
  },
];

/** The season's best pickups, by points for the team that added them. */
export const seasonPickups: Pickup[] = seasonPickupSources
  .map(({ fromWeek, toWeek, earlier, ...p }) => ({
    ...p,
    ...stintPoints({ ...p, fromWeek, toWeek, earlier }, weeklyData),
  }))
  .sort((a, b) => b.points - a.points);

export const managerWaiverRecords: ManagerWaiverRecord[] = [
  { manager: "lanny", points: 909.72, pickups: 22, faabSpent: 75 },
  { manager: "Noah", points: 899.58, pickups: 23, faabSpent: 100 },
  { manager: "Ethan", points: 820.96, pickups: 34, faabSpent: 100 },
  { manager: "Matthew", points: 789.74, pickups: 43, faabSpent: 66 },
  { manager: "Isaiah", points: 754.64, pickups: 36, faabSpent: 100 },
  { manager: "Raymond", points: 701.72, pickups: 31, faabSpent: 97 },
  { manager: "Nicholas", points: 700.32, pickups: 73, faabSpent: 97 },
  { manager: "Zachary", points: 668.26, pickups: 33, faabSpent: 100 },
  { manager: "Daniel", points: 621.82, pickups: 33, faabSpent: 100 },
  { manager: "Jonathan", points: 580.32, pickups: 27, faabSpent: 65 },
  { manager: "Chris", points: 577.2, pickups: 59, faabSpent: 100 },
  { manager: "Andrew", points: 421.48, pickups: 10, faabSpent: 30 },
];

export const waiverNotes: { title: string; body: string }[] = [
  {
    title: "Still on top",
    body: "lanny leads with 909.72 points from the wire, 10.14 ahead of Noah (899.58). Ethan is 3rd at 820.96.",
  },
  {
    title: "Best week",
    body: "Jonathan got 102.68 points from pickups in Week 16, the most in the league: Khalil Shakir (19.30), the Panthers (19.00), and Eddy Pineiro (11.50) started, and Samaje Perine scored 33.10, the best score in the league, on his bench. He lost to lanny by 23.02.",
  },
  {
    title: "Best value",
    body: "lanny has 909.72 points from the wire for $75 of FAAB, about 8 cents a point. Still cheaper than a Charizard, and lanny would know.",
  },
  {
    title: "Most active",
    body: "Nicholas added five more players in Week 16 and is up to 73 pickups. Chris added four, including Puka Nacua straight onto IR. Andrew added three in two days, which for Andrew is a lifestyle change.",
  },
  {
    title: "Doesn't count",
    body: "Re-adding your own draft pick isn't a pickup, and players have to be on the roster at Sunday kickoff to count. Nicholas's Gunnar Helm, claimed at 2:19 a.m. Wednesday and dropped for Tank Bigsby that afternoon, doesn't count as a pickup or a drop.",
  },
];

// ---------------------------------------------------------------------------
// Worst drops: players a manager let go who then scored anyway. A drop's
// points are everything the player scored in the weeks after he was dropped
// (on another roster or sitting on waivers), until the same team picked him
// back up.

export interface Drop {
  player: string;
  position: string;
  /** Manager who dropped him. */
  manager: string;
  dropped: string;
  pointsAfter: number;
  /** Weeks counted after the drop. */
  weeksAfter: number;
  /** Where he ended up, e.g. "Now on lanny's roster" or "On waivers". */
  whereNow: string;
  blurb: string;
}

export interface ManagerDropRecord {
  manager: string;
  pointsGivenAway: number;
  drops: number;
}

export const weekDrops: Drop[] = [
  {
    player: "Jacory Croskey-Merritt",
    position: "RB · WAS",
    manager: "Chris",
    dropped: "Dec 25",
    pointsAfter: 24.2,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb:
      "Dropped on Christmas for Keenan Allen (9.90 on the bench). Then 128 yards and a touchdown on waivers, and Chris lost by 0.14. Bold.",
  },
  {
    player: "Caleb Douglas",
    position: "WR · MIA",
    manager: "Nicholas",
    dropped: "Dec 20",
    pointsAfter: 21.5,
    weeksAfter: 1,
    whereNow: "Now on Andrew's roster",
    blurb: "The AI cut him on a Sunday. Andrew picked him up on Christmas, and he caught 180 yards.",
  },
  {
    player: "Chiefs",
    position: "D/ST · KC",
    manager: "Chris",
    dropped: "Dec 22",
    pointsAfter: 16.0,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb:
      "Dropped a week after Chris claimed them, and they scored 16.00. The Saints he picked instead scored 17.50, so Chris is calling this one a win, loudly.",
  },
  {
    player: "Konata Mumpfield",
    position: "WR · LAR",
    manager: "Nicholas",
    dropped: "Dec 23",
    pointsAfter: 9.3,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb: "Dropped for Xavier Restrepo, who scored 3.50 on the bench. The AI is consistent, at least.",
  },
  {
    player: "Cameron Dicker",
    position: "K · LAC",
    manager: "Andrew",
    dropped: "Dec 26",
    pointsAfter: 8.3,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb:
      "Cut for DK Metcalf the day after Andrew picked up Evan McPherson. McPherson outscored him by 5.80, so for once an Andrew move worked.",
  },
  {
    player: "Commanders",
    position: "D/ST · WAS",
    manager: "Jonathan",
    dropped: "Dec 26",
    pointsAfter: 6.5,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb: "Dropped Saturday for the Panthers, who scored 19.00. Jonathan's best move of the week, in a loss.",
  },
  {
    player: "DK Metcalf",
    position: "WR · PIT",
    manager: "Zachary",
    dropped: "Dec 23",
    pointsAfter: 6.2,
    weeksAfter: 1,
    whereNow: "Now on Andrew's roster",
    blurb: "Dropped for Jordan Addison, who scored 3.70 at flex in a semifinal loss.",
  },
];

export const seasonDrops: Drop[] = [
  {
    player: "Jordan Love",
    position: "QB · GB",
    manager: "Noah",
    dropped: "Oct 3",
    pointsAfter: 263.22,
    weeksAfter: 13,
    whereNow: "Now on lanny's roster",
    blurb:
      "17.70 for lanny in Week 16, in a perfect lineup. Noah cut him for Emanuel Wilson in October, and Love has outscored most of Noah's roster since.",
  },
  {
    player: "Bo Nix",
    position: "QB · DEN",
    manager: "Nicholas",
    dropped: "Sep 16",
    pointsAfter: 234.48,
    weeksAfter: 15,
    whereNow: "Now on Matthew's roster",
    blurb:
      "18.44 in Matthew's semifinal win, and now he's starting in the championship game. Ethan dropped him too. Nicholas's AI is still processing this one.",
  },
  {
    player: "Vikings",
    position: "D/ST · MIN",
    manager: "Nicholas",
    dropped: "Sep 16",
    pointsAfter: 162.0,
    weeksAfter: 15,
    whereNow: "Now on Ethan's roster",
    blurb:
      "8.50, with a blocked kick, in Ethan's semifinal win. Two of the top three drops of the season are Nicholas's.",
  },
  {
    player: "Jonah Coleman",
    position: "RB · DEN",
    manager: "Matthew",
    dropped: "Sep 16",
    pointsAfter: 154.6,
    weeksAfter: 15,
    whereNow: "Now on Noah's roster",
    blurb: "6.70 for Noah in Week 16. Matthew cut him in September and is in the championship game anyway.",
  },
  {
    player: "Isaiah Likely",
    position: "TE · NYG",
    manager: "Isaiah",
    dropped: "Sep 30",
    pointsAfter: 141.5,
    weeksAfter: 13,
    whereNow: "Now on Raymond's roster",
    blurb: "17.10 on Monday night of Week 16, for Ray, in his win over Isaiah. The man who dropped him.",
  },
  {
    player: "Spencer Shrader",
    position: "K · IND",
    manager: "Noah",
    dropped: "Sep 19",
    pointsAfter: 138.8,
    weeksAfter: 15,
    whereNow: "On waivers",
    blurb: "Three teams this season. Chris cut him for Matt Gay in Week 16, and he scored 4.10 on waivers.",
  },
  {
    player: "Buccaneers",
    position: "D/ST · TB",
    manager: "Chris",
    dropped: "Sep 22",
    pointsAfter: 131.5,
    weeksAfter: 14,
    whereNow: "Now on Nicholas's roster",
    blurb:
      "10.00 for Nicholas in his semifinal loss. Chris let them go in September, as part of a long-term plan we're all still waiting to understand.",
  },
  {
    player: "Sam Darnold",
    position: "QB · SEA",
    manager: "Daniel",
    dropped: "Sep 22",
    pointsAfter: 127.12,
    weeksAfter: 11,
    whereNow: "Back on Daniel's roster",
    blurb:
      "Daniel's own 12th-round pick, cut on a Tuesday and re-added in Week 14. The total stops there. Dak finally started over him in Week 16.",
  },
  {
    player: "Drew Stevens",
    position: "K · WAS",
    manager: "Noah",
    dropped: "Sep 1",
    pointsAfter: 126.8,
    weeksAfter: 16,
    whereNow: "On waivers",
    blurb: "Nothing in Week 16. Noah cut him before the season started.",
  },
  {
    player: "Tre Tucker",
    position: "WR · LV",
    manager: "Nicholas",
    dropped: "Sep 16",
    pointsAfter: 119.9,
    weeksAfter: 15,
    whereNow: "Now on Ethan's roster",
    blurb: "1.30 at flex in Ethan's semifinal win. Nicholas cut him in September.",
  },
];

export const managerDropRecords: ManagerDropRecord[] = [
  { manager: "Nicholas", pointsGivenAway: 2842.64, drops: 73 },
  { manager: "Chris", pointsGivenAway: 1903.26, drops: 58 },
  { manager: "Isaiah", pointsGivenAway: 1749.9, drops: 36 },
  { manager: "Matthew", pointsGivenAway: 1401.14, drops: 44 },
  { manager: "Noah", pointsGivenAway: 1292.92, drops: 22 },
  { manager: "Ethan", pointsGivenAway: 1234.66, drops: 35 },
  { manager: "lanny", pointsGivenAway: 1031.98, drops: 23 },
  { manager: "Daniel", pointsGivenAway: 998.68, drops: 31 },
  { manager: "Raymond", pointsGivenAway: 943.72, drops: 31 },
  { manager: "Jonathan", pointsGivenAway: 716.66, drops: 27 },
  { manager: "Zachary", pointsGivenAway: 626.5, drops: 32 },
  { manager: "Andrew", pointsGivenAway: 248.68, drops: 11 },
];
