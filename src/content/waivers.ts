// Best waiver-wire and free-agent pickups, hand-updated each week.
//
// A pickup's points are the fantasy points the player scored while on the
// roster of the team that added him, counting each week he was on that roster
// at Sunday kickoff. Re-adding your own draft pick after dropping him doesn't
// count as a pickup.
//
// Last updated: Week 14 final, including Monday night (Dec 14, 2026).

export const WAIVERS_UPDATED = "Week 14 final · Mon Dec 14, 2026";
export const CURRENT_WEEK = 14;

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
  { player: "Pat Bryant", position: "WR · DEN", manager: "Zachary", added: "Dec 9", cost: 31, method: "Waiver", points: 15.9, weeksOnRoster: 1, blurb: "The biggest bid of the week, $31, and he caught a touchdown. On Zachary's bench. Zachary won by 38.58 anyway, so Officer Zachary is letting it go with a warning." },
  { player: "Matt Gay", position: "K · LV", manager: "Nicholas", added: "Dec 9", cost: 0, method: "Waiver", points: 15.3, weeksOnRoster: 1, blurb: "Nicholas's third kicker in eight days finally hit: 15.3 in a 102.18 to 76.04 win over Jonathan. The AI is calling it a process win." },
  { player: "Anthony Gould", position: "WR · IND", manager: "Ethan", added: "Dec 13", cost: 0, method: "Free agent", points: 13.2, weeksOnRoster: 1, blurb: "Picked up Sunday morning, started at flex, caught a touchdown. Ethan beat Ray by 10.72. Ethan's pickups are as smooth as his scalp." },
  { player: "Jaylen Wright", position: "RB · MIA", manager: "Matthew", added: "Dec 13", cost: 0, method: "Free agent", points: 12.7, weeksOnRoster: 1, blurb: "Matthew grabbed him Sunday morning with Gibbs on IR and started him. He scored 12.7, but Matthew lost to Isaiah and his streak ended at eight. Isaiah paid $51 for Wright in September, for the record." },
  { player: "Eddy Pineiro", position: "K · SF", manager: "Jonathan", added: "Dec 10", cost: 0, method: "Free agent", points: 11.3, weeksOnRoster: 1, blurb: "11.3 in a 26.14-point loss. Jonathan would like you to know that kickers get more points in PPR. They don't." },
  { player: "Dylan Sampson", position: "RB · CLE", manager: "Nicholas", added: "Dec 9", cost: 0, method: "Waiver", points: 11.1, weeksOnRoster: 1, blurb: "Started and scored 11.1 in Nicholas's win. Nicholas has now picked Sampson up twice and dropped him once, which the AI calls iterating." },
  { player: "Fernando Mendoza", position: "QB · LV", manager: "Noah", added: "Dec 13", cost: 0, method: "Free agent", points: 10.84, weeksOnRoster: 1, blurb: "Added Sunday morning and left on the bench. Noah lost by 38.58. The rookie QB fits right into his dynasty plans, which is all Noah cares about anyway." },
  { player: "Caleb Douglas", position: "WR · MIA", manager: "Nicholas", added: "Dec 9", cost: 0, method: "Free agent", points: 10.4, weeksOnRoster: 1, blurb: "Nicholas cut him a week earlier, then picked him back up, and he scored 10.4 on the bench. The model giveth and the model taketh away." },
  { player: "Sione Vaki", position: "RB · DET", manager: "Daniel", added: "Dec 9", cost: 0, method: "Waiver", points: 5.4, weeksOnRoster: 1, blurb: "Started at RB with Allgeier on bye and scored 5.4. Danny lost to lanny by 19.1. Peptides can't fix a 36-yard day." },
  { player: "Spencer Shrader", position: "K · IND", manager: "Chris", added: "Dec 9", cost: 0, method: "Waiver", points: 4.9, weeksOnRoster: 1, blurb: "Chris picked him up for a $0 claim and started him in a 87.78 to 59.76 win. Two 50-yard field goals. Inspired. Chris sees things the rest of us simply can't." },
];

export const seasonPickups: Pickup[] = [
  { player: "C.J. Stroud", position: "QB · HOU", manager: "Andrew", added: "Oct 8", cost: 0, method: "Free agent", points: 198.32, weeksOnRoster: 10, blurb: "Still No. 1, with 14.76 more in Week 14. The best pickup of the season belongs to the manager who makes the fewest pickups. Andrew opened the app once in October and hit the jackpot." },
  { player: "Bryce Young", position: "QB · CAR", manager: "lanny", added: "Sep 23", cost: 10, method: "Waiver", points: 190.66, weeksOnRoster: 12, blurb: "28.18 on lanny's bench in Week 14, again. lanny won anyway. Young has scored 20-plus on lanny's bench in four of the last six weeks, which is a lot of points to keep in a binder." },
  { player: "Emmett Johnson", position: "RB · KC", manager: "Matthew", added: "Aug 26", cost: 0, method: "Waiver", points: 156.7, weeksOnRoster: 14, blurb: "7.92 on Matthew's bench in Week 14. A $0 claim from August for the 1 seed. Matthew is in the playoffs for the first time ever, so it's all new." },
  { player: "Vikings", position: "D/ST · MIN", manager: "Ethan", added: "Sep 23", cost: 1, method: "Waiver", points: 136.0, weeksOnRoster: 12, blurb: "12.0 on Thursday night in Week 14, and Ethan clinched the bye. A $1 defense on the shiniest team in the league." },
  { player: "Travis Kelce", position: "TE · KC", manager: "lanny", added: "Aug 26", cost: 1, method: "Waiver", points: 135.2, weeksOnRoster: 14, blurb: "19.0 in Week 14, in lanny's win over Daniel. Undrafted and claimed for a dollar, which is less than one Pokémon booster pack." },
  { player: "Will Reichard", position: "K · MIN", manager: "Zachary", added: "Aug 26", cost: 1, method: "Waiver", points: 133.4, weeksOnRoster: 14, blurb: "6.7 in Week 14, in Zachary's win over Noah. A $1 kicker headed to the playoffs with a badge." },
  { player: "Braelon Allen", position: "RB · NYJ", manager: "Isaiah", added: "Sep 30", cost: 41, method: "Waiver", points: 125.5, weeksOnRoster: 11, blurb: "9.8 on Isaiah's bench in Week 14, the week Isaiah scored 139.6 and beat Matthew. Isaiah didn't need him. He doesn't need much, at his weight." },
  { player: "Isaiah Likely", position: "TE · NYG", manager: "Raymond", added: "Oct 4", cost: 0, method: "Free agent", points: 121.9, weeksOnRoster: 11, blurb: "13.6 in Week 14, one of Ray's good starts in a 145.32-point loss. Isaiah dropped him in September. Ray has had a lot of good starts in losses." },
  { player: "Jonah Coleman", position: "RB · DEN", manager: "Noah", added: "Sep 23", cost: 23, method: "Waiver", points: 117.9, weeksOnRoster: 12, blurb: "10.4 in Week 14. Noah is in the Toilet Bowl, and Coleman is a rookie, which means he's really a dynasty asset. Noah is thrilled." },
  { player: "Tyler Shough", position: "QB · NO", manager: "Raymond", added: "Aug 28", cost: 0, method: "Free agent", points: 93.16, weeksOnRoster: 5, status: "Dropped Oct 14", blurb: "Four 16-plus-point games for a free agent before Ray let him go. Still on the board." },
  { player: "Spencer Shrader", position: "K · IND", manager: "Nicholas", added: "Sep 30", cost: 12, method: "Waiver", points: 76.1, weeksOnRoster: 8, status: "Dropped Nov 25", blurb: "Nicholas dropped him for Jason Sanders on Nov 25. Chris claimed him in Week 14 and started him." },
  { player: "Woody Marks", position: "RB · HOU", manager: "Daniel", added: "Sep 16", cost: 65, method: "Waiver", points: 72.08, weeksOnRoster: 9, status: "Dropped Nov 18", blurb: "The biggest FAAB bid of the season, cut in November. He scored 8.0 for Andrew in Week 14. Danny says he'll get it back on the peptides." },
];

export const managerWaiverRecords: ManagerWaiverRecord[] = [
  { manager: "lanny", points: 732.64, pickups: 21, faabSpent: 45 },
  { manager: "Noah", points: 706.1, pickups: 22, faabSpent: 100 },
  { manager: "Ethan", points: 686.14, pickups: 30, faabSpent: 100 },
  { manager: "Matthew", points: 673.06, pickups: 40, faabSpent: 55 },
  { manager: "Isaiah", points: 624.7, pickups: 34, faabSpent: 100 },
  { manager: "Nicholas", points: 595.1, pickups: 64, faabSpent: 97 },
  { manager: "Raymond", points: 564.82, pickups: 30, faabSpent: 97 },
  { manager: "Daniel", points: 523.06, pickups: 32, faabSpent: 100 },
  { manager: "Zachary", points: 520.36, pickups: 27, faabSpent: 98 },
  { manager: "Chris", points: 501.2, pickups: 53, faabSpent: 100 },
  { manager: "Jonathan", points: 404.66, pickups: 25, faabSpent: 65 },
  { manager: "Andrew", points: 341.32, pickups: 7, faabSpent: 25 },
];

export const waiverNotes: { title: string; body: string }[] = [
  { title: "Still on top", body: "lanny leads with 732.64 points from the wire, ahead of Noah (706.1) and Ethan (686.14), who passed Matthew (673.06) for third." },
  { title: "Best week", body: "Ethan got 84.48 points from pickups in Week 14, the most in the league: Cam Ward (23.54), Anthony Gould (13.2), and the Vikings (12.0) all started, and Bo Nix scored 19.16 on the bench. Ethan beat Ray by 10.72." },
  { title: "Best value", body: "lanny has 732.64 points from the wire for $45 of FAAB, about 6 cents a point. That's cheaper than a Charizard, and lanny would know." },
  { title: "Most active", body: "Chris made five pickups in Week 14, including a tight end (Cade Otton) he claimed and dropped three days later for Brenton Strange, who scored 0. Nicholas made three more and is up to 64 for the season. Andrew made none, as is tradition." },
  { title: "Doesn't count", body: "Re-adding your own draft pick isn't a pickup (sorry, Danny: Sam Darnold scored 29.36 for you, but he was your 12th-round pick). Players have to be on the roster at Sunday kickoff to count, so Matthew's J.J. McCarthy, added Sunday afternoon, doesn't." },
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
  { player: "Evan McPherson", position: "K · CIN", manager: "Chris", dropped: "Dec 8", pointsAfter: 18.0, weeksAfter: 1, whereNow: "On waivers", blurb: "Chris cut him on Tuesday and he scored 18.0 on Sunday. Chris started Spencer Shrader (4.9) instead and won anyway, which proves the vision was never in doubt." },
  { player: "Cade Otton", position: "TE · TB", manager: "Chris", dropped: "Dec 12", pointsAfter: 14.0, weeksAfter: 1, whereNow: "On waivers", blurb: "Chris claimed him Wednesday, dropped him Saturday for Brenton Strange, and Otton scored 14.0 while Strange scored 0. Bold. Visionary. A move only a true front-office mind would make." },
  { player: "Bengals", position: "D/ST · CIN", manager: "Raymond", dropped: "Dec 9", pointsAfter: 14.0, weeksAfter: 1, whereNow: "On waivers", blurb: "Ray dropped them to spend $24 on Audric Estime, who scored 3.32 on his bench. The Bengals scored 14.0. Fuck Ray." },
  { player: "Justin Tucker", position: "K · KC", manager: "Chris", dropped: "Dec 9", pointsAfter: 9.3, weeksAfter: 1, whereNow: "On waivers", blurb: "Another Chris kicker cut right before a good game. Chris has given away 27.3 points in kickers this week alone. Generous." },
  { player: "Jason Myers", position: "K · SEA", manager: "Nicholas", dropped: "Dec 9", pointsAfter: 8.0, weeksAfter: 1, whereNow: "On waivers", blurb: "Dropped for Matt Gay, who scored 15.3. The AI finally won a kicker decision." },
  { player: "Matthew Stafford", position: "QB · LAR", manager: "Jonathan", dropped: "Dec 13", pointsAfter: 7.04, weeksAfter: 1, whereNow: "On waivers", blurb: "Cut on Sunday morning for the Falcons defense, which scored -0.5. Jonathan lost by 26.14." },
  { player: "Josh Cameron", position: "WR · JAX", manager: "Ethan", dropped: "Dec 13", pointsAfter: 6.4, weeksAfter: 1, whereNow: "On waivers", blurb: "Dropped on Sunday morning for Anthony Gould, who scored 13.2. Ethan wins this one too." },
];

export const seasonDrops: Drop[] = [
  { player: "Jordan Love", position: "QB · GB", manager: "Noah", dropped: "Oct 3", pointsAfter: 216.22, weeksAfter: 11, whereNow: "Now on lanny's roster", blurb: "29.78 for lanny in Week 14, including the Sunday-night comeback over Danny. Noah cut him for Emanuel Wilson, a move that looks worse every week." },
  { player: "Bo Nix", position: "QB · DEN", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 192.5, weeksAfter: 13, whereNow: "Now on Ethan's roster", blurb: "19.16 on Ethan's bench in Week 14. Nicholas's AI is still processing that one." },
  { player: "Vikings", position: "D/ST · MIN", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 153.0, weeksAfter: 13, whereNow: "Now on Ethan's roster", blurb: "12.0 for Ethan in Week 14. Two of the top three drops of the season are Nicholas's, and both play for Ethan." },
  { player: "Spencer Shrader", position: "K · IND", manager: "Noah", dropped: "Sep 19", pointsAfter: 132.7, weeksAfter: 13, whereNow: "Now on Chris's roster", blurb: "4.9 for Chris in Week 14. Chris is his third team this season." },
  { player: "Jonah Coleman", position: "RB · DEN", manager: "Matthew", dropped: "Sep 16", pointsAfter: 131.2, weeksAfter: 13, whereNow: "Now on Noah's roster", blurb: "10.4 for Noah in Week 14. Matthew cut him in September and has done fine without him." },
  { player: "Sam Darnold", position: "QB · SEA", manager: "Daniel", dropped: "Sep 22", pointsAfter: 127.12, weeksAfter: 11, whereNow: "Back on Daniel's roster", blurb: "Daniel's own 12th-round pick, cut on a Tuesday and finally re-added in Week 14, when he threw five touchdowns (29.36). The total stops there." },
  { player: "Drew Stevens", position: "K · WAS", manager: "Noah", dropped: "Sep 1", pointsAfter: 124.8, weeksAfter: 14, whereNow: "On waivers", blurb: "8.7 in Week 14. Noah cut him before the season started." },
  { player: "Isaiah Likely", position: "TE · NYG", manager: "Isaiah", dropped: "Sep 30", pointsAfter: 121.9, weeksAfter: 11, whereNow: "Now on Raymond's roster", blurb: "13.6 for Ray in Week 14, and Ray lost anyway." },
  { player: "Buccaneers", position: "D/ST · TB", manager: "Chris", dropped: "Sep 22", pointsAfter: 116.0, weeksAfter: 12, whereNow: "Now on Nicholas's roster", blurb: "10.0 on Nicholas's bench in Week 14. Chris let them go in September, as part of a long-term plan we're all still waiting to understand." },
  { player: "Tre Tucker", position: "WR · LV", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 110.6, weeksAfter: 13, whereNow: "On waivers", blurb: "16.7 in Week 14, unowned. Nicholas cut him in September." },
];

export const managerDropRecords: ManagerDropRecord[] = [
  { manager: "Nicholas", pointsGivenAway: 2401.76, drops: 65 },
  { manager: "Chris", pointsGivenAway: 1521.3, drops: 51 },
  { manager: "Isaiah", pointsGivenAway: 1516.48, drops: 34 },
  { manager: "Matthew", pointsGivenAway: 1203.06, drops: 40 },
  { manager: "Noah", pointsGivenAway: 1087.94, drops: 21 },
  { manager: "Ethan", pointsGivenAway: 1014.7, drops: 31 },
  { manager: "lanny", pointsGivenAway: 916.34, drops: 22 },
  { manager: "Daniel", pointsGivenAway: 887.74, drops: 30 },
  { manager: "Raymond", pointsGivenAway: 783.42, drops: 30 },
  { manager: "Jonathan", pointsGivenAway: 596.6, drops: 25 },
  { manager: "Zachary", pointsGivenAway: 480.28, drops: 26 },
  { manager: "Andrew", pointsGivenAway: 185.26, drops: 7 },
];
