// Best waiver-wire and free-agent pickups, hand-updated each week.
//
// A pickup's points are the fantasy points the player scored while on the
// roster of the team that added him, counting each week he was on that roster
// at Sunday kickoff. Re-adding your own draft pick after dropping him doesn't
// count as a pickup.
//
// Last updated: Week 13 final, including Monday night (Dec 7, 2026).

export const WAIVERS_UPDATED = "Week 13 final · Mon Dec 7, 2026";
export const CURRENT_WEEK = 13;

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

export interface ManagerWaiverRecord {
  manager: string;
  points: number;
  pickups: number;
  faabSpent: number;
}

export const weekPickups: Pickup[] = [
  { player: "Cam Ward", position: "QB · TEN", manager: "Ethan", added: "Dec 6", cost: 0, method: "Free agent", points: 26.6, weeksOnRoster: 1, blurb: "Picked up Sunday morning, three days after Matthew dropped him. He scored 26.6 on Ethan's bench while Bo Nix started, and Ethan lost to Chris by 5.16. The pickup worked. The lineup call didn't. He'll make up for it with another bench press video on his story. Nobody will make it to the end of that one either." },
  { player: "Baker Mayfield", position: "QB · TB", manager: "Jonathan", added: "Dec 5", cost: 0, method: "Free agent", points: 21.86, weeksOnRoster: 1, blurb: "A Saturday-night free agent who scored 21.86 on Jonathan's bench while Joe Burrow started and scored 11.24. Jonathan lost by 25.28, and no, it wouldn't have been closer in PPR. Jonathan was caught with his pants down again, and for once it was only his lineup." },
  { player: "Khalil Shakir", position: "WR · BUF", manager: "Jonathan", added: "Dec 3", cost: 0, method: "Free agent", points: 16.0, weeksOnRoster: 1, blurb: "Replaced Kenny Gainwell and caught a touchdown. Jonathan got one pickup right and started it, which is one more than usual." },
  { player: "Lions", position: "D/ST · DET", manager: "Raymond", added: "Dec 2", cost: 5, method: "Waiver", points: 13.5, weeksOnRoster: 1, blurb: "$5 for a defense Ray then benched. They scored 13.5 next to the Bears' 21.0, also on his bench, while the Bengals started and scored 3.5. Ray lost by 2.78. Fuck Ray." },
  { player: "Packers", position: "D/ST · GB", manager: "Chris", added: "Dec 2", cost: 0, method: "Free agent", points: 13.5, weeksOnRoster: 1, blurb: "Chris picked them up on Wednesday and they scored 13.5 in his win over Ethan. He'd like everyone to know this was a strategic masterstroke and not a coin flip. We have no reason to doubt him. None." },
  { player: "Jordan Mason", position: "RB · MIN", manager: "Raymond", added: "Dec 2", cost: 25, method: "Waiver", points: 13.0, weeksOnRoster: 1, blurb: "The biggest bid of the week, $25, for the running back Nicholas cut. He scored 13.0. Ray lost by 2.78 and is eliminated, so he spent $25 to get knocked out slightly more expensively." },
  { player: "Emanuel Wilson", position: "RB · SEA", manager: "Daniel", added: "Dec 5", cost: 0, method: "Free agent", points: 12.7, weeksOnRoster: 1, blurb: "12.7 on Daniel's bench on Monday night, in Daniel's win. Danny says the pickup was fueled by peptides and research. Mostly peptides." },
  { player: "Joe Milton", position: "QB · PHI", manager: "Matthew", added: "Dec 3", cost: 0, method: "Free agent", points: 12.3, weeksOnRoster: 1, blurb: "Last week's best player nobody had. Matthew dropped Cam Ward to get him, Milton scored 12.3, and Ward scored 26.6 for Ethan. Matthew won anyway. First-timers get to make mistakes." },
  { player: "Jason Myers", position: "K · SEA", manager: "Nicholas", added: "Dec 4", cost: 0, method: "Free agent", points: 11.7, weeksOnRoster: 1, blurb: "Nicholas's third kicker in three days. He was good for 11.7 on Monday night, after Nicholas had already lost." },
  { player: "Eagles", position: "D/ST · PHI", manager: "Andrew", added: "Dec 5", cost: 20, method: "Waiver", points: 11.5, weeksOnRoster: 1, blurb: "Andrew spent $20, his first real bid of the season, on the defense Chris had dropped. They scored 11.5, and Andrew lost by 13.88. Still, he opened the app between hands of blackjack. Progress." },
];

export const seasonPickups: Pickup[] = [
  { player: "C.J. Stroud", position: "QB · HOU", manager: "Andrew", added: "Oct 8", cost: 0, method: "Free agent", points: 183.56, weeksOnRoster: 9, blurb: "Still No. 1, with 12.82 more in Week 13. Andrew is eliminated, but this is the one pickup he'll tell the guys at the craps table about, mostly because it's one of seven." },
  { player: "Bryce Young", position: "QB · CAR", manager: "lanny", added: "Sep 23", cost: 10, method: "Waiver", points: 162.48, weeksOnRoster: 11, blurb: "Up to No. 2 after 20.2 on lanny's bench, again. lanny scored 74.46 and lost to Matthew. He keeps his best pickup in a top-loader, like a Charizard he's afraid to play." },
  { player: "Emmett Johnson", position: "RB · KC", manager: "Matthew", added: "Aug 26", cost: 0, method: "Waiver", points: 148.78, weeksOnRoster: 13, blurb: "6.26 on Matthew's bench in Week 13. A $0 claim from August for the man with the most wins in league history." },
  { player: "Will Reichard", position: "K · MIN", manager: "Zachary", added: "Aug 26", cost: 1, method: "Waiver", points: 126.7, weeksOnRoster: 13, blurb: "Back on duty with 13.7 in Zachary's win over Andrew. A $1 kicker headed to the playoffs with a clean record." },
  { player: "Vikings", position: "D/ST · MIN", manager: "Ethan", added: "Sep 23", cost: 1, method: "Waiver", points: 124.0, weeksOnRoster: 11, blurb: "6.0 in Week 13, and Ethan lost to Chris. A $1 defense that still shines brighter than anything else Ethan owns except his head." },
  { player: "Travis Kelce", position: "TE · KC", manager: "lanny", added: "Aug 26", cost: 1, method: "Waiver", points: 116.2, weeksOnRoster: 13, blurb: "3.9 in Week 13. Undrafted and claimed for a dollar, which is less than lanny spends on a single booster pack." },
  { player: "Braelon Allen", position: "RB · NYJ", manager: "Isaiah", added: "Sep 30", cost: 41, method: "Waiver", points: 115.7, weeksOnRoster: 10, blurb: "On bye in Week 13, so Isaiah couldn't start him over Monangai for once. Isaiah won. Coincidence? Probably not. He had plenty of time to think it over, having no job." },
  { player: "Isaiah Likely", position: "TE · NYG", manager: "Raymond", added: "Oct 4", cost: 0, method: "Free agent", points: 108.3, weeksOnRoster: 10, blurb: "13.7 in Week 13, one of Ray's few good starts, in a 2.78-point loss to the guy who drafted Likely and dropped him. Revenge served by proxy." },
  { player: "Jonah Coleman", position: "RB · DEN", manager: "Noah", added: "Sep 23", cost: 23, method: "Waiver", points: 107.5, weeksOnRoster: 11, blurb: "17.8 in Noah's 120.58-point win over Nicholas. Noah is eliminated and playing his best football, which is the dynasty-guy experience in one sentence." },
  { player: "Tyler Shough", position: "QB · NO", manager: "Raymond", added: "Aug 28", cost: 0, method: "Free agent", points: 93.16, weeksOnRoster: 5, status: "Dropped Oct 14", blurb: "Four 16-plus-point games for a free agent before Ray, in his infinite wisdom, let him go, leaving early like he leaves every function. Matthew picked him up and won with him. Fuck Ray." },
  { player: "Spencer Shrader", position: "K · IND", manager: "Nicholas", added: "Sep 30", cost: 12, method: "Waiver", points: 76.1, weeksOnRoster: 8, status: "Dropped Nov 25", blurb: "Nicholas dropped him for Jason Sanders on Nov 25, and Shrader kicked for 16.1 on waivers. The AI has since cycled through three more kickers." },
  { player: "Woody Marks", position: "RB · HOU", manager: "Daniel", added: "Sep 16", cost: 65, method: "Waiver", points: 72.08, weeksOnRoster: 9, status: "Dropped Nov 18", blurb: "The biggest FAAB bid of the season, cut in November. Andrew picked him up off waivers this week. Danny says he was too slow and needed to be on something. Danny knows a guy. Danny is the guy." },
];

export const managerWaiverRecords: ManagerWaiverRecord[] = [
  { manager: "lanny", points: 660.06, pickups: 21, faabSpent: 45 },
  { manager: "Noah", points: 648.52, pickups: 19, faabSpent: 90 },
  { manager: "Matthew", points: 615.88, pickups: 38, faabSpent: 55 },
  { manager: "Ethan", points: 601.66, pickups: 29, faabSpent: 100 },
  { manager: "Isaiah", points: 556.5, pickups: 34, faabSpent: 100 },
  { manager: "Nicholas", points: 521.1, pickups: 61, faabSpent: 97 },
  { manager: "Raymond", points: 519.2, pickups: 29, faabSpent: 73 },
  { manager: "Chris", points: 490.9, pickups: 48, faabSpent: 100 },
  { manager: "Daniel", points: 486.54, pickups: 30, faabSpent: 100 },
  { manager: "Zachary", points: 478.56, pickups: 26, faabSpent: 67 },
  { manager: "Jonathan", points: 347.96, pickups: 23, faabSpent: 65 },
  { manager: "Andrew", points: 311.86, pickups: 7, faabSpent: 25 },
];

export const waiverNotes: { title: string; body: string }[] = [
  { title: "Still on top", body: "lanny leads with 660.06 points from the wire, with Noah (648.52) close behind and Matthew (615.88) third. Ethan jumped to fourth (601.66) with the best week in the league." },
  { title: "Best week", body: "Ethan got 92.64 points from pickups in Week 13, the most in the league, led by Cam Ward (26.6), whom he picked up Sunday morning and then left on his bench. Ethan lost to Chris by 5.16. Ward would have won it. Ethan's head shines; his lineup decisions don't." },
  { title: "Best value", body: "lanny has 660.06 points from the wire for $45 of FAAB, about 7 cents a point. He could have bought 13 booster packs with that money, and he probably did anyway." },
  { title: "Most active", body: "Nicholas made seven more pickups in Week 13 and is up to 61 for the season, including three kickers in three days. Andrew made two, his most in a week, and spent $20 on the Eagles. Someone check on him, again." },
  { title: "Doesn't count", body: "Re-adding your own draft pick isn't a pickup, and neither is a player added and dropped within a few minutes. Players have to be on the roster at Sunday kickoff to count for a week. Cam Ward counts for Ethan, not Matthew, who dropped him on Thursday." },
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
  { player: "Cam Ward", position: "QB · TEN", manager: "Matthew", dropped: "Dec 3", pointsAfter: 26.6, weeksAfter: 1, whereNow: "Now on Ethan's roster", blurb: "Matthew paid $3 for him on Wednesday and dropped him on Thursday for Joe Milton (12.3). Ward scored 26.6 on Ethan's bench. Matthew won anyway, because of course he did. He's never been one to pass up a big opportunity, on the waiver wire or at the bar." },
  { player: "Eagles", position: "D/ST · PHI", manager: "Chris", dropped: "Dec 2", pointsAfter: 11.5, weeksAfter: 1, whereNow: "Now on Andrew's roster", blurb: "Chris claimed them for $5 and dropped them hours later for the Packers, who scored 13.5. Andrew paid $20 for the Eagles on Saturday. Chris made $5 look like $20. Business genius. We're in awe." },
  { player: "Drew Stevens", position: "K · WAS", manager: "Nicholas", dropped: "Dec 4", pointsAfter: 11.1, weeksAfter: 1, whereNow: "On waivers", blurb: "Nicholas claimed him on Tuesday and cut him on Thursday for Jason Myers (11.7). A rare drop that worked, by 0.6 points." },
  { player: "Xavier Hutchinson", position: "WR · HOU", manager: "Jonathan", dropped: "Dec 6", pointsAfter: 10.3, weeksAfter: 1, whereNow: "On waivers", blurb: "Cut on Sunday morning for Elic Ayomanor (9.4). Ayomanor caught a touchdown. Hutchinson caught more passes. Jonathan, the PPR merchant, chose the touchdown. Growth." },
  { player: "DeMario Douglas", position: "WR · NE", manager: "Zachary", dropped: "Dec 2", pointsAfter: 9.6, weeksAfter: 1, whereNow: "On waivers", blurb: "Released for Makai Lemon (2.6). Officer Zachary let the wrong suspect walk." },
  { player: "Chiefs", position: "D/ST · KC", manager: "Isaiah", dropped: "Dec 3", pointsAfter: 8.5, weeksAfter: 1, whereNow: "On waivers", blurb: "Dropped for the Chargers, who scored 2.5. Isaiah won anyway, by 2.78, so even his mistakes weigh less than everyone else's." },
  { player: "Caleb Douglas", position: "WR · MIA", manager: "Nicholas", dropped: "Dec 2", pointsAfter: 8.5, weeksAfter: 1, whereNow: "On waivers", blurb: "Cut for Malachi Fields, who started and scored 2.9. The model is confident and wrong in equal measure. Nick, who doesn't lift, also cut the only thing on his roster with muscle." },
];

export const seasonDrops: Drop[] = [
  { player: "Jordan Love", position: "QB · GB", manager: "Noah", dropped: "Oct 3", pointsAfter: 186.44, weeksAfter: 10, whereNow: "Now on lanny's roster", blurb: "24.76 for lanny in Week 13. Noah cut him for Emanuel Wilson, a move he'd never make in dynasty. Still No. 1." },
  { player: "Bo Nix", position: "QB · DEN", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 173.34, weeksAfter: 12, whereNow: "Now on Ethan's roster", blurb: "22.92 for Ethan in Week 13, and Ethan still lost. Nicholas's AI is calling that a moral victory for itself." },
  { player: "Vikings", position: "D/ST · MIN", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 141.0, weeksAfter: 12, whereNow: "Now on Ethan's roster", blurb: "6.0 for Ethan in Week 13. Two of the top three drops of the season belong to Nicholas, and both start for Ethan." },
  { player: "Spencer Shrader", position: "K · IND", manager: "Noah", dropped: "Sep 19", pointsAfter: 127.8, weeksAfter: 12, whereNow: "On waivers", blurb: "Indianapolis was on bye in Week 13, so the total holds. Two managers have given up on him." },
  { player: "Sam Darnold", position: "QB · SEA", manager: "Daniel", dropped: "Sep 22", pointsAfter: 127.12, weeksAfter: 11, whereNow: "On waivers", blurb: "6.28 in Week 13. Daniel's own 12th-round pick, cut on a Tuesday. Nicholas picked him up this week and cut him four days later." },
  { player: "Jonah Coleman", position: "RB · DEN", manager: "Matthew", dropped: "Sep 16", pointsAfter: 120.8, weeksAfter: 12, whereNow: "Now on Noah's roster", blurb: "17.8 for Noah in Week 13. Matthew cut him in September and has since won 12 games. He doesn't care." },
  { player: "Drew Stevens", position: "K · WAS", manager: "Noah", dropped: "Sep 1", pointsAfter: 116.1, weeksAfter: 13, whereNow: "On waivers", blurb: "11.1 in Week 13, after Nicholas claimed him and cut him in the same week. Noah cut him before Week 1. Kickers don't count in dynasty, apparently." },
  { player: "Isaiah Likely", position: "TE · NYG", manager: "Isaiah", dropped: "Sep 30", pointsAfter: 108.3, weeksAfter: 10, whereNow: "Now on Raymond's roster", blurb: "13.7 for Ray in Week 13, and Isaiah beat him anyway. Weak hands, strong revenge." },
  { player: "Buccaneers", position: "D/ST · TB", manager: "Chris", dropped: "Sep 22", pointsAfter: 106.0, weeksAfter: 11, whereNow: "Now on Nicholas's roster", blurb: "9.5 on Nicholas's bench in Week 13. Chris let them go in September as an act of charity, he says, and we'd never question a man of such obvious generosity." },
  { player: "Tre Tucker", position: "WR · LV", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 93.9, weeksAfter: 12, whereNow: "On waivers", blurb: "Las Vegas was on bye in Week 13. Nicholas cut him in September, which he'll blame on the model." },
];

export const managerDropRecords: ManagerDropRecord[] = [
  { manager: "Nicholas", pointsGivenAway: 2342.6, drops: 61 },
  { manager: "Isaiah", pointsGivenAway: 1502.88, drops: 34 },
  { manager: "Chris", pointsGivenAway: 1470.0, drops: 46 },
  { manager: "Matthew", pointsGivenAway: 1187.76, drops: 39 },
  { manager: "Noah", pointsGivenAway: 1036.36, drops: 20 },
  { manager: "Ethan", pointsGivenAway: 1008.3, drops: 30 },
  { manager: "lanny", pointsGivenAway: 916.34, drops: 22 },
  { manager: "Daniel", pointsGivenAway: 887.74, drops: 30 },
  { manager: "Raymond", pointsGivenAway: 769.42, drops: 29 },
  { manager: "Jonathan", pointsGivenAway: 586.56, drops: 23 },
  { manager: "Zachary", pointsGivenAway: 474.98, drops: 25 },
  { manager: "Andrew", pointsGivenAway: 185.26, drops: 7 },
];
