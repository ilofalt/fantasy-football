// Best waiver-wire and free-agent pickups, hand-updated each week.
//
// A pickup's points are the fantasy points the player scored while on the
// roster of the team that added him, counting each week he was on that roster
// at Sunday kickoff. Re-adding your own draft pick after dropping him doesn't
// count as a pickup.
//
// Last updated: Week 12 final, including Monday night (Nov 30, 2026).

export const WAIVERS_UPDATED = "Week 12 final · Mon Nov 30, 2026";
export const CURRENT_WEEK = 12;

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
  { player: "Commanders", position: "D/ST · WAS", manager: "Jonathan", added: "Nov 25", cost: 6, method: "Waiver", points: 21.5, weeksOnRoster: 1, blurb: "The top pickup of the week. Jonathan dropped Tank Dell for them, and they picked off four passes and scored a touchdown at Arizona. Even Jonathan can't argue defense would score more in PPR." },
  { player: "Mac Jones", position: "QB · SF", manager: "Chris", added: "Nov 27", cost: 0, method: "Free agent", points: 20.3, weeksOnRoster: 1, blurb: "A free-agent backup for Caleb Williams, and he threw two touchdowns for San Francisco on Sunday. Chris didn't need him, which is the best kind of insurance. Smart, careful roster management, Chris." },
  { player: "Deshaun Watson", position: "QB · CLE", manager: "Nicholas", added: "Nov 27", cost: 0, method: "Free agent", points: 17.4, weeksOnRoster: 1, blurb: "Picked up Friday to replace Brock Purdy, and he started Sunday night. 17.4 points and a win over Andrew. The AI finally got one right, though it cut Jordan Mason (14.5 on waivers) to do it." },
  { player: "Patriots", position: "D/ST · NE", manager: "Zachary", added: "Nov 25", cost: 0, method: "Free agent", points: 13.5, weeksOnRoster: 1, blurb: "Officer Zachary dropped Pat Freiermuth for them and started them over the Steelers, who scored 30.0 on his bench. 13.5 is fine. It just isn't 30." },
  { player: "Giants", position: "D/ST · NYG", manager: "Raymond", added: "Nov 25", cost: 5, method: "Waiver", points: 10.0, weeksOnRoster: 1, blurb: "Ray dropped them a week ago and paid $5 to get them back. They scored 10.0 while the Bengals scored 13.5 on his bench. Only Ray pays to make his lineup worse." },
  { player: "Jason Sanders", position: "K · NYJ", manager: "Nicholas", added: "Nov 25", cost: 0, method: "Waiver", points: 9.9, weeksOnRoster: 1, blurb: "A $0 claim to replace Spencer Shrader, who then scored 16.1 on waivers. The model optimizes for something. It isn't points." },
  { player: "Brenton Strange", position: "TE · JAX", manager: "Nicholas", added: "Nov 25", cost: 0, method: "Waiver", points: 7.8, weeksOnRoster: 1, blurb: "Replaced Mark Andrews, who scored 2.5 after the drop. One of Nicholas's five pickups this week, and one of the ones that worked." },
  { player: "Mike Gesicki", position: "TE · CIN", manager: "Matthew", added: "Nov 26", cost: 0, method: "Free agent", points: 1.6, weeksOnRoster: 1, blurb: "Swapped in for Darren Waller and sat on the bench for 1.6. Matthew scored 156.20 without him. First-time playoff teams don't need tight end depth." },
  { player: "Xavier Hutchinson", position: "WR · HOU", manager: "Jonathan", added: "Nov 29", cost: 0, method: "Free agent", points: 1.6, weeksOnRoster: 1, blurb: "Added an hour before kickoff on Sunday and started right away. 1.6 points. In PPR he'd have had 2.6, which Jonathan would like the record to show." },
  { player: "Dallas Goedert", position: "TE · PHI", manager: "Jonathan", added: "Nov 25", cost: 0, method: "Free agent", points: 1.4, weeksOnRoster: 1, blurb: "Replaced Tyler Higbee and scored 1.4 on Thanksgiving. Jonathan won by 21.52 anyway, thanks to the Commanders pickup above." },
];

export const seasonPickups: Pickup[] = [
  { player: "C.J. Stroud", position: "QB · HOU", manager: "Andrew", added: "Oct 8", cost: 0, method: "Free agent", points: 170.74, weeksOnRoster: 8, blurb: "Still No. 1, with 25.54 more in Week 12. Andrew lost anyway, but this is still the one pickup he'll tell the guys at the car meet about, mostly because it's one of five." },
  { player: "Emmett Johnson", position: "RB · KC", manager: "Matthew", added: "Aug 26", cost: 0, method: "Waiver", points: 142.52, weeksOnRoster: 12, blurb: "18.1 on Thanksgiving in Matthew's 156.20-point win. A $0 claim from August for a man who has now clinched the 1st seed in his first playoff appearance ever." },
  { player: "Bryce Young", position: "QB · CAR", manager: "lanny", added: "Sep 23", cost: 10, method: "Waiver", points: 142.28, weeksOnRoster: 10, blurb: "20.16 on Monday night, on lanny's bench, while Jordan Love started and scored 11.12. lanny lost by 21.52. Still a great $10 bid, which is more than his Pokémon cards can say." },
  { player: "Vikings", position: "D/ST · MIN", manager: "Ethan", added: "Sep 23", cost: 1, method: "Waiver", points: 118.0, weeksOnRoster: 10, blurb: "Up three spots after 24.5 in Week 12, with three interceptions and a return touchdown. A $1 defense that's as reliable as Ethan's reflection off his own head." },
  { player: "Braelon Allen", position: "RB · NYJ", manager: "Isaiah", added: "Sep 30", cost: 41, method: "Waiver", points: 115.7, weeksOnRoster: 9, blurb: "7.9 as a starter in Week 12, while Kyle Monangai scored 16.4 on Isaiah's bench. Two weeks in a row Isaiah picked the wrong running back. He can't carry the load and he can't pick who does." },
  { player: "Will Reichard", position: "K · MIN", manager: "Zachary", added: "Aug 26", cost: 1, method: "Waiver", points: 113.0, weeksOnRoster: 12, blurb: "4.0 in Week 12, all extra points. Zachary lost to Ethan, and his kicker is on probation." },
  { player: "Travis Kelce", position: "TE · KC", manager: "lanny", added: "Aug 26", cost: 1, method: "Waiver", points: 112.3, weeksOnRoster: 12, blurb: "8.6 on Thanksgiving. Undrafted and claimed for a dollar, which is less than lanny spends on a single booster pack." },
  { player: "Isaiah Likely", position: "TE · NYG", manager: "Raymond", added: "Oct 4", cost: 0, method: "Free agent", points: 94.6, weeksOnRoster: 9, blurb: "3.5 in Week 12. Isaiah drafted him and dropped him, and Ray picked him up. Even Ray's good moves come from someone else's mistakes." },
  { player: "Tyler Shough", position: "QB · NO", manager: "Raymond", added: "Aug 28", cost: 0, method: "Free agent", points: 93.16, weeksOnRoster: 5, status: "Dropped Oct 14", blurb: "Four 16-plus-point games for a free agent before Ray, in his infinite wisdom, let him go. He started for Matthew in Week 12, against Ray, and scored 15.22. Fuck Ray." },
  { player: "Jonah Coleman", position: "RB · DEN", manager: "Noah", added: "Sep 23", cost: 23, method: "Waiver", points: 89.7, weeksOnRoster: 10, blurb: "8.7 on Friday in Denver's 27-5 loss. Noah lost to Daniel and is eliminated, so Coleman goes back to being a dynasty asset, which is how Noah always saw him anyway." },
  { player: "Spencer Shrader", position: "K · IND", manager: "Nicholas", added: "Sep 30", cost: 12, method: "Waiver", points: 76.1, weeksOnRoster: 8, status: "Dropped Nov 25", blurb: "Nicholas dropped him for Jason Sanders on Nov 25, and Shrader kicked for 16.1 on waivers. Sanders scored 9.9. The AI cut a negative kicker one week too late." },
  { player: "Woody Marks", position: "RB · HOU", manager: "Daniel", added: "Sep 16", cost: 65, method: "Waiver", points: 72.08, weeksOnRoster: 9, status: "Dropped Nov 18", blurb: "The biggest FAAB bid of the season, and now the biggest FAAB drop of the season. Daniel cut him for the Panthers D/ST. The worst team in league history, cleaning house." },
];

export const managerWaiverRecords: ManagerWaiverRecord[] = [
  { manager: "lanny", points: 612.46, pickups: 20, faabSpent: 45 },
  { manager: "Noah", points: 597.64, pickups: 17, faabSpent: 90 },
  { manager: "Matthew", points: 575.42, pickups: 35, faabSpent: 52 },
  { manager: "Isaiah", points: 538.2, pickups: 33, faabSpent: 100 },
  { manager: "Ethan", points: 509.02, pickups: 27, faabSpent: 91 },
  { manager: "Nicholas", points: 487.6, pickups: 54, faabSpent: 97 },
  { manager: "Chris", points: 461.3, pickups: 44, faabSpent: 95 },
  { manager: "Raymond", points: 449.6, pickups: 26, faabSpent: 43 },
  { manager: "Zachary", points: 430.36, pickups: 23, faabSpent: 47 },
  { manager: "Daniel", points: 427.94, pickups: 29, faabSpent: 100 },
  { manager: "Jonathan", points: 292.0, pickups: 20, faabSpent: 65 },
  { manager: "Andrew", points: 262.94, pickups: 5, faabSpent: 5 },
];

export const waiverNotes: { title: string; body: string }[] = [
  { title: "New leader", body: "lanny takes the top spot with 612.46 points from the wire, passing Noah (597.64). lanny got 79.06 from pickups in Week 12, the most in the league, though Bryce Young (20.16), Justice Hill (15.0), and the Rams (11.5) all scored on his bench while he lost by 21.52. Matthew (575.42) is third." },
  { title: "Best week", body: "lanny's 79.06 led Week 12. Ethan (68.92) was next, behind the Vikings' 24.5, and Daniel (68.34) got 19.6 from Tyler Allgeier and 15.3 from T.J. Hockenson. Andrew got 33.94, nearly all of it from C.J. Stroud, his one great pickup." },
  { title: "Best value", body: "lanny has 612.46 points from the wire for $45 of FAAB, about 7 cents a point. That's still cheaper per point than any Pokémon booster pack ever printed." },
  { title: "Most active", body: "Nicholas made five more pickups in Week 12 and is up to 54 for the season. He cut Spencer Shrader (16.1 on waivers) and Jordan Mason (14.5) along the way. The AI is busy. Andrew is still at five pickups all season and is reportedly saving his energy for a car show." },
  { title: "Doesn't count", body: "Re-adding your own draft pick isn't a pickup, and neither is a player added and dropped within a few minutes. Players have to be on the roster at Sunday kickoff to count for a week, which is why J.J. McCarthy (dropped by Matthew on Saturday) and Brian Thomas Jr. (dropped by Chris on Friday) don't show up here." },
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
  { player: "49ers", position: "D/ST · SF", manager: "Chris", dropped: "Nov 26", pointsAfter: 21.0, weeksAfter: 1, whereNow: "On waivers", blurb: "Chris picked them up Tuesday night and let them go Thursday afternoon, and they scored 21.0 on Sunday. His Texans scored 0.5. He still won by 25.68, so it didn't cost him a thing. That's how good his week was." },
  { player: "Spencer Shrader", position: "K · IND", manager: "Nicholas", dropped: "Nov 25", pointsAfter: 16.1, weeksAfter: 1, whereNow: "On waivers", blurb: "Dropped for Jason Sanders (9.9). Shrader went from a negative week to 16.1 the moment he left. Nicholas's model has an exit-interview problem." },
  { player: "Jordan Mason", position: "RB · MIN", manager: "Nicholas", dropped: "Nov 27", pointsAfter: 14.5, weeksAfter: 1, whereNow: "On waivers", blurb: "Cut on Friday for Deshaun Watson, who scored 17.4. Mason scored 14.5 against Atlanta. For once the trade-off worked out, barely." },
  { player: "J.J. McCarthy", position: "QB · NYG", manager: "Matthew", dropped: "Nov 28", pointsAfter: 13.62, weeksAfter: 1, whereNow: "On waivers", blurb: "Matthew paid $0 for him on Wednesday, dropped him for Brandon Aiyuk on Saturday, and McCarthy threw for 13.62 on Sunday. Matthew scored 156.20 anyway. Nothing can hurt a first-timer." },
  { player: "Elic Ayomanor", position: "WR · TEN", manager: "Isaiah", dropped: "Nov 25", pointsAfter: 9.8, weeksAfter: 1, whereNow: "On waivers", blurb: "Dropped outright on Wednesday morning, and he scored 9.8 at Jacksonville. Isaiah lost by 25.68. Turns out he couldn't hold on to anything this week." },
  { player: "Tank Dell", position: "WR · HOU", manager: "Jonathan", dropped: "Nov 25", pointsAfter: 7.9, weeksAfter: 1, whereNow: "On waivers", blurb: "Cut for the Commanders, who scored 21.5. The best drop of the week, from the guy who's still mad about receptions." },
  { player: "Lions", position: "D/ST · DET", manager: "Matthew", dropped: "Nov 25", pointsAfter: 7.5, weeksAfter: 1, whereNow: "On waivers", blurb: "Dropped for McCarthy, who was dropped three days later. The Browns scored 11.5 in their place. Matthew can't miss this year." },
];

export const seasonDrops: Drop[] = [
  { player: "Jordan Love", position: "QB · GB", manager: "Noah", dropped: "Oct 3", pointsAfter: 161.68, weeksAfter: 9, whereNow: "Now on lanny's roster", blurb: "11.12 for lanny on Thanksgiving. Noah cut him for Emanuel Wilson, a move he'd never make in dynasty. Still No. 1, and Noah is now officially eliminated." },
  { player: "Bo Nix", position: "QB · DEN", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 150.42, weeksAfter: 11, whereNow: "Now on Ethan's roster", blurb: "3.96 for Ethan on Friday, with two interceptions and a lost fumble. Ethan won by 32 anyway. Nicholas's AI is counting this as a moral victory." },
  { player: "Vikings", position: "D/ST · MIN", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 135.0, weeksAfter: 11, whereNow: "Now on Ethan's roster", blurb: "Up a spot after 24.5 for Ethan in Week 12. Nicholas's model dropped two of Ethan's starters in the same week in September, and both are still on this list." },
  { player: "Spencer Shrader", position: "K · IND", manager: "Noah", dropped: "Sep 19", pointsAfter: 127.8, weeksAfter: 11, whereNow: "On waivers", blurb: "16.1 on waivers in Week 12, two days after Nicholas cut him too. Two managers have now given up on him. He keeps scoring for nobody." },
  { player: "Sam Darnold", position: "QB · SEA", manager: "Daniel", dropped: "Sep 22", pointsAfter: 120.84, weeksAfter: 10, whereNow: "On waivers", blurb: "17.54 on waivers in Week 12. Daniel's own 12th-round pick, cut on a Tuesday. A foundational moment for the worst team in league history." },
  { player: "Drew Stevens", position: "K · WAS", manager: "Noah", dropped: "Sep 1", pointsAfter: 105.0, weeksAfter: 12, whereNow: "On waivers", blurb: "12.5 more on waivers in Week 12. Noah cut him before Week 1, and in 12 weeks nobody has picked him up. Noah is too busy with dynasty kickers, if those exist." },
  { player: "Jonah Coleman", position: "RB · DEN", manager: "Matthew", dropped: "Sep 16", pointsAfter: 103.0, weeksAfter: 11, whereNow: "Now on Noah's roster", blurb: "8.7 for Noah on Friday. Matthew cut him in September and has since clinched the 1st seed. He'd like to know if the trophy is heavy." },
  { player: "Buccaneers", position: "D/ST · TB", manager: "Chris", dropped: "Sep 22", pointsAfter: 96.5, weeksAfter: 10, whereNow: "Now on Nicholas's roster", blurb: "0.0 for Nicholas on Monday night, giving up 38 to Carolina. Chris let them go back in September, and honestly, looking at this week, Chris was right. Great instincts, Chris." },
  { player: "Isaiah Likely", position: "TE · NYG", manager: "Isaiah", dropped: "Sep 30", pointsAfter: 94.6, weeksAfter: 9, whereNow: "Now on Raymond's roster", blurb: "3.5 for Ray in Week 12. Isaiah drafted him and cut him. Weak hands to match the weak frame." },
  { player: "Tre Tucker", position: "WR · LV", manager: "Nicholas", dropped: "Sep 16", pointsAfter: 93.9, weeksAfter: 11, whereNow: "On waivers", blurb: "2.9 on waivers in Week 12. Nicholas cut him in September, which he'll blame on the model." },
];

export const managerDropRecords: ManagerDropRecord[] = [
  { manager: "Nicholas", pointsGivenAway: 2051.4, drops: 54 },
  { manager: "Isaiah", pointsGivenAway: 1364.86, drops: 33 },
  { manager: "Chris", pointsGivenAway: 1254.48, drops: 42 },
  { manager: "Matthew", pointsGivenAway: 1009.94, drops: 36 },
  { manager: "Noah", pointsGivenAway: 926.34, drops: 17 },
  { manager: "Ethan", pointsGivenAway: 903.3, drops: 28 },
  { manager: "lanny", pointsGivenAway: 848.44, drops: 21 },
  { manager: "Daniel", pointsGivenAway: 788.92, drops: 28 },
  { manager: "Raymond", pointsGivenAway: 706.32, drops: 26 },
  { manager: "Jonathan", pointsGivenAway: 496.16, drops: 20 },
  { manager: "Zachary", pointsGivenAway: 407.58, drops: 23 },
  { manager: "Andrew", pointsGivenAway: 155.8, drops: 5 },
];
