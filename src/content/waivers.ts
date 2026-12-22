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
// Last updated: Week 15 final, including Monday night (Dec 21, 2026).

export const WAIVERS_UPDATED = "Week 15 final · Mon Dec 21, 2026";
export const CURRENT_WEEK = 15;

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
    player: "Sean Tucker",
    position: "RB · TB",
    manager: "lanny",
    added: "Dec 16",
    cost: 30,
    method: "Waiver",
    points: 23.8,
    weeksOnRoster: 1,
    blurb:
      "$30, the biggest bid of the week, for two touchdowns in a playoff loss. lanny's bench outscored the whole idea, but the pull was real.",
  },
  {
    player: "Justin Herbert",
    position: "QB · LAC",
    manager: "Noah",
    added: "Dec 16",
    cost: 0,
    method: "Waiver",
    points: 23.44,
    weeksOnRoster: 1,
    blurb:
      "A $0 claim for Fernando Mendoza, and he scored 23.44 on Noah's bench in a bye week. Mendoza scored 29.46 on waivers. Andrew drafted Herbert in August, for the record.",
  },
  {
    player: "Commanders",
    position: "D/ST · WAS",
    manager: "Jonathan",
    added: "Dec 17",
    cost: 0,
    method: "Free agent",
    points: 17.5,
    weeksOnRoster: 1,
    blurb:
      "Added Thursday for the Falcons, and scored a touchdown. Jonathan's best move of the week, in a playoff loss.",
  },
  {
    player: "Jets",
    position: "D/ST · NYJ",
    manager: "Raymond",
    added: "Dec 16",
    cost: 0,
    method: "Waiver",
    points: 17.0,
    weeksOnRoster: 1,
    blurb:
      "Started and scored 17.00 in the best score of the week. The Lions defense Ray dropped for them scored 22.00. Fuck Ray.",
  },
  {
    player: "Harrison Wallace III",
    position: "WR · ARI",
    manager: "Chris",
    added: "Dec 16",
    cost: 0,
    method: "Waiver",
    points: 15.9,
    weeksOnRoster: 1,
    blurb:
      "Caught a touchdown on the bench while Jacory Croskey-Merritt scored 1.90 at flex. Chris has him starting in Week 16, because Chris learns faster than any of us.",
  },
  {
    player: "Geno Smith",
    position: "QB · NYJ",
    manager: "Isaiah",
    added: "Dec 16",
    cost: 0,
    method: "Waiver",
    points: 13.34,
    weeksOnRoster: 1,
    blurb: "Started for Trevor Lawrence, who sat out, and won Isaiah a 3.80-point game despite two lost fumbles.",
  },
  {
    player: "Tommy Tremble",
    position: "TE · CAR",
    manager: "Zachary",
    added: "Dec 19",
    cost: 0,
    method: "Free agent",
    points: 13.0,
    weeksOnRoster: 1,
    blurb: "Added at 5:09 a.m. Saturday, started, and caught a touchdown in a playoff win. Cop hours.",
  },
  {
    player: "Raheim Sanders",
    position: "RB · CLE",
    manager: "Nicholas",
    added: "Dec 16",
    cost: 0,
    method: "Waiver",
    points: 12.7,
    weeksOnRoster: 1,
    blurb:
      "Ran one in, in Nicholas's playoff win over Jonathan. The AI found a running back. It also dropped Dylan Sampson for him.",
  },
  {
    player: "Josh Williams",
    position: "RB · TB",
    manager: "Zachary",
    added: "Dec 16",
    cost: 0,
    method: "Waiver",
    points: 9.96,
    weeksOnRoster: 1,
    blurb: "119 return yards on Zachary's bench. Special teams, like a special unit.",
  },
  {
    player: "Jason Sanders",
    position: "K · NYJ",
    manager: "Nicholas",
    added: "Dec 16",
    cost: 0,
    method: "Waiver",
    points: 8.4,
    weeksOnRoster: 1,
    blurb: "Nicholas's fourth kicker in two weeks scored 8.40. Matt Gay, the one he dropped, scored 13.60.",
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
      "31.00 on lanny's bench in Week 15, more than Jordan Love scored as the starter, in a playoff loss. The best pickup of the season, and he's spent half of it in the binder.",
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
      "11.40 on a bye in Week 15. Still the best find by the manager who makes the fewest pickups. Andrew let it ride and it paid.",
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
    blurb:
      "6.12 on Matthew's bench on Monday night of Week 15. A $0 claim from August, headed to the semifinals with the 1 seed.",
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
      "19.60 on Isaiah's bench in Week 15, in a win. Isaiah keeps winning without him, which is very on brand for a man who travels light.",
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
      "7.70 on Monday night of Week 15, when lanny needed 14.98 from him to stay alive. Claimed for a dollar, which is less than one booster pack.",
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
    blurb: "7.90 in Zachary's playoff win over lanny. A $1 kicker in the semifinals.",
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
    blurb: "0.50 on Ethan's bye in Week 15. Still a $1 defense on the shiniest team in the league.",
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
    blurb: "16.70 for Noah on a bye in Week 15. A rookie, so the dynasty team is thrilled.",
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
    blurb: "2.50 in Week 15, in the best score of the week, for 7th place. Isaiah dropped him in September.",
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
    blurb: "Nicholas dropped him for Jason Sanders on Nov 25. Chris claimed him in Week 14 and still starts him.",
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
      "The biggest FAAB bid of the season, cut in November. He scored 2.10 for Andrew in Week 15. Danny says he'll get it back on the peptides.",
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
  { manager: "lanny", points: 822.84, pickups: 22, faabSpent: 75 },
  { manager: "Noah", points: 813.62, pickups: 23, faabSpent: 100 },
  { manager: "Ethan", points: 744.24, pickups: 33, faabSpent: 100 },
  { manager: "Matthew", points: 711.6, pickups: 42, faabSpent: 62 },
  { manager: "Isaiah", points: 699.94, pickups: 36, faabSpent: 100 },
  { manager: "Nicholas", points: 650.7, pickups: 68, faabSpent: 97 },
  { manager: "Raymond", points: 631.62, pickups: 31, faabSpent: 97 },
  { manager: "Zachary", points: 598.42, pickups: 30, faabSpent: 98 },
  { manager: "Daniel", points: 572.38, pickups: 33, faabSpent: 100 },
  { manager: "Chris", points: 534.1, pickups: 55, faabSpent: 100 },
  { manager: "Jonathan", points: 477.64, pickups: 26, faabSpent: 65 },
  { manager: "Andrew", points: 355.22, pickups: 7, faabSpent: 25 },
];

export const waiverNotes: { title: string; body: string }[] = [
  {
    title: "Still on top",
    body: "lanny leads with 822.84 points from the wire, just ahead of Noah (813.62), who made up 107.52 in one week. Ethan is 3rd at 744.24.",
  },
  {
    title: "Best week",
    body: "Noah got 107.52 points from pickups in Week 15, the most in the league, on a bye: Kirk Cousins (21.28), the Jaguars (17.00), and Jonah Coleman (16.70) all started, and Justin Herbert scored 23.44 on the bench. None of it counted. Very dynasty of him.",
  },
  {
    title: "Best value",
    body: "lanny has 822.84 points from the wire for $75 of FAAB, about 9 cents a point, even after $30 on Sean Tucker. Still cheaper than a Charizard, and lanny would know.",
  },
  {
    title: "Most active",
    body: "Nicholas added four more players in Week 15, including his fourth kicker in two weeks, and is up to 68 pickups. Ethan added three on Saturday night, plus the Giants defense for eleven minutes. Andrew made none, as is tradition.",
  },
  {
    title: "Doesn't count",
    body: "Re-adding your own draft pick isn't a pickup. Players have to be on the roster at Sunday kickoff to count, so Matthew's Bo Nix, added an hour after Sunday's first game, doesn't count for Week 15. Ethan's Giants defense, added and dropped eleven minutes later, doesn't count at all.",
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
    player: "Fernando Mendoza",
    position: "QB · LV",
    manager: "Noah",
    dropped: "Dec 16",
    pointsAfter: 29.46,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb:
      "Dropped for Justin Herbert, who scored 23.44 on Noah's bench. Mendoza scored 29.46, the best score by anyone nobody had, and he's the top projected free agent for Week 16.",
  },
  {
    player: "Joe Milton",
    position: "QB · PHI",
    manager: "Matthew",
    dropped: "Dec 15",
    pointsAfter: 23.8,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb:
      "Cut on Tuesday after his 2.96 in Week 14. He scored 23.80 in Week 15. Matthew's starting quarterback scored 8.52.",
  },
  {
    player: "Bo Nix",
    position: "QB · DEN",
    manager: "Ethan",
    dropped: "Dec 16",
    pointsAfter: 23.54,
    weeksAfter: 1,
    whereNow: "Now on Matthew's roster",
    blurb:
      "Dropped for Shedeur Sanders (7.52 on the bench). Matthew grabbed Nix on Sunday, an hour too late to start him. Nix is the gift that keeps on leaving.",
  },
  {
    player: "Lions",
    position: "D/ST · DET",
    manager: "Raymond",
    dropped: "Dec 16",
    pointsAfter: 22.0,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb: "Dropped for the Jets, who scored 17.00. Ray won anyway, by enough to prove nothing. Fuck Ray.",
  },
  {
    player: "Matt Gay",
    position: "K · LV",
    manager: "Nicholas",
    dropped: "Dec 16",
    pointsAfter: 13.6,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb:
      "15.30 in Week 14, dropped anyway for Jason Sanders (8.40), then 13.60 in Week 15. The AI has a kicker problem.",
  },
  {
    player: "Treylon Burks",
    position: "WR · WAS",
    manager: "Zachary",
    dropped: "Dec 16",
    pointsAfter: 12.12,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb:
      "Dropped for Josh Williams, who scored 9.96 on Zachary's bench. Zachary won his playoff game, so it's just a citation.",
  },
  {
    player: "Steelers",
    position: "D/ST · PIT",
    manager: "Zachary",
    dropped: "Dec 16",
    pointsAfter: 12.0,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb: "Dropped for DK Metcalf, who scored 8.20 at flex. The 49ers defense Zachary kept scored 11.00.",
  },
  {
    player: "Falcons",
    position: "D/ST · ATL",
    manager: "Jonathan",
    dropped: "Dec 17",
    pointsAfter: 11.0,
    weeksAfter: 1,
    whereNow: "On waivers",
    blurb:
      "Dropped for the Commanders, who scored 17.50. One of the few things that went right for Jonathan in Week 15.",
  },
];

export const seasonDrops: Drop[] = [
  {
    player: "Jordan Love",
    position: "QB · GB",
    manager: "Noah",
    dropped: "Oct 3",
    pointsAfter: 245.52,
    weeksAfter: 12,
    whereNow: "Now on lanny's roster",
    blurb:
      "29.30 for lanny in Week 15, in a playoff loss. Noah cut him for Emanuel Wilson in October, and Love has outscored most of Noah's roster since.",
  },
  {
    player: "Bo Nix",
    position: "QB · DEN",
    manager: "Nicholas",
    dropped: "Sep 16",
    pointsAfter: 216.04,
    weeksAfter: 14,
    whereNow: "Now on Matthew's roster",
    blurb:
      "Ethan dropped him too, and he scored 23.54 on Matthew's bench in Week 15. Nicholas's AI is still processing this one.",
  },
  {
    player: "Vikings",
    position: "D/ST · MIN",
    manager: "Nicholas",
    dropped: "Sep 16",
    pointsAfter: 153.5,
    weeksAfter: 14,
    whereNow: "Now on Ethan's roster",
    blurb: "0.50 for Ethan in Week 15. Two of the top three drops of the season are Nicholas's.",
  },
  {
    player: "Jonah Coleman",
    position: "RB · DEN",
    manager: "Matthew",
    dropped: "Sep 16",
    pointsAfter: 147.9,
    weeksAfter: 14,
    whereNow: "Now on Noah's roster",
    blurb: "16.70 for Noah in Week 15, on a bye. Matthew cut him in September and is in the semifinals anyway.",
  },
  {
    player: "Spencer Shrader",
    position: "K · IND",
    manager: "Noah",
    dropped: "Sep 19",
    pointsAfter: 134.7,
    weeksAfter: 14,
    whereNow: "Now on Chris's roster",
    blurb: "2.00 for Chris in Week 15. Chris is his third team this season.",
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
      "Daniel's own 12th-round pick, cut on a Tuesday and re-added in Week 14. The total stops there. He started over Dak in Week 15, which is a different problem.",
  },
  {
    player: "Drew Stevens",
    position: "K · WAS",
    manager: "Noah",
    dropped: "Sep 1",
    pointsAfter: 126.8,
    weeksAfter: 15,
    whereNow: "On waivers",
    blurb: "2.00 in Week 15. Noah cut him before the season started.",
  },
  {
    player: "Isaiah Likely",
    position: "TE · NYG",
    manager: "Isaiah",
    dropped: "Sep 30",
    pointsAfter: 124.4,
    weeksAfter: 12,
    whereNow: "Now on Raymond's roster",
    blurb: "2.50 for Ray in Week 15, in the best score of the week.",
  },
  {
    player: "Buccaneers",
    position: "D/ST · TB",
    manager: "Chris",
    dropped: "Sep 22",
    pointsAfter: 121.5,
    weeksAfter: 13,
    whereNow: "Now on Nicholas's roster",
    blurb:
      "5.50 for Nicholas in his playoff win. Chris let them go in September, as part of a long-term plan we're all still waiting to understand.",
  },
  {
    player: "Tre Tucker",
    position: "WR · LV",
    manager: "Nicholas",
    dropped: "Sep 16",
    pointsAfter: 118.6,
    weeksAfter: 14,
    whereNow: "Now on Ethan's roster",
    blurb:
      "Ethan picked him up Saturday night and he caught a touchdown (8.00) on the bench. Nicholas cut him in September.",
  },
];

export const managerDropRecords: ManagerDropRecord[] = [
  { manager: "Nicholas", pointsGivenAway: 2458.1, drops: 70 },
  { manager: "Chris", pointsGivenAway: 1534.6, drops: 55 },
  { manager: "Isaiah", pointsGivenAway: 1521.76, drops: 36 },
  { manager: "Matthew", pointsGivenAway: 1243.56, drops: 43 },
  { manager: "Noah", pointsGivenAway: 1150.7, drops: 22 },
  { manager: "Ethan", pointsGivenAway: 1045.9, drops: 34 },
  { manager: "lanny", pointsGivenAway: 917.3, drops: 23 },
  { manager: "Daniel", pointsGivenAway: 887.74, drops: 31 },
  { manager: "Raymond", pointsGivenAway: 805.42, drops: 31 },
  { manager: "Jonathan", pointsGivenAway: 607.6, drops: 26 },
  { manager: "Zachary", pointsGivenAway: 511.8, drops: 29 },
  { manager: "Andrew", pointsGivenAway: 185.26, drops: 7 },
];
