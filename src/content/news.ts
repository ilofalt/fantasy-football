// Hand-written league news, newest first. Edit this file to publish a new
// story; the News tab renders whatever is here.
//
// Last updated: Week 13 in progress, Sunday night (Dec 6, 2026).

export type NewsCategory =
  | "Recap"
  | "Preview"
  | "Matchup of the Week"
  | "Awards"
  | "Waiver Wire"
  | "Power Rankings"
  | "Feature";

export interface NewsListItem {
  label: string;
  detail: string;
}

export interface NewsArticle {
  id: string;
  category: NewsCategory;
  title: string;
  /** One-line summary shown under the title. */
  dek: string;
  /** ISO date. */
  date: string;
  paragraphs: string[];
  list?: NewsListItem[];
  /** Optional closing paragraph shown after the list. */
  outro?: string;
  /** Set on a week's final recap to link to that week's personalized manager recaps. */
  recapWeek?: number;
}

export const news: NewsArticle[] = [
  {
    id: "week-13-sunday",
    category: "Recap",
    title: "Week 13, Sunday night: Matthew gets to 12 wins, and Monday night decides who's in",
    dek: "Cowboys-Seahawks on Monday settles four games, including Isaiah vs. Ray. Zachary's win already eliminated four teams, barring a miracle.",
    date: "2026-12-06",
    paragraphs: [
      "Matthew beat lanny 120.60 to 75.46. That's 12 wins, the most in a regular season in league history, breaking the record of 11 that Daniel's 2024 team set. It's also eight straight wins, tying Daniel's record from that same season. Carnell Tate, who sat on Matthew's bench last week, started at flex and caught 187 yards (27.20). lanny scored 75.46, the lowest score of the week so far. Kyren Williams scored 1.50 and Cam Little 2.30. lanny is 7-6 and still needs help. Somewhere, a booster pack is being opened in his honor.",
      "Zachary beat Andrew 109.00 to 77.22, unless CeeDee Lamb scores 32 on Monday night. Bucky Irving scored 20.30, and Officer Zachary started the 49ers defense this time and kept Jayden Daniels (0.40) on the bench, which was the right arrest. That win does more than put Zachary at 7-6: it means Andrew, Isaiah, Chris, and Daniel can't finish in the top six. Unless Lamb has a 32-point night, all four are eliminated.",
      "Noah beat Nicholas 120.58 to 83.72, unless Jason Myers kicks for 37 on Monday. Justin Jefferson caught 219 yards (32.40), the best game of the week, and Kirk Cousins threw for 382. Noah has been eliminated for a week and has the 2nd-best score of the week so far, 0.02 points behind Matthew. Now that it doesn't count, the dynasty guy is locked in. Nicholas got 29.82 from Brock Purdy and 0.00 from Sam Roush, a tight end the AI picked up on Tuesday. He's 7-6.",
      "Isaiah is done at 101.86. Ray has 93.98 and Javonte Williams on Monday night, and needs 7.89 from him. Rome Odunze scored 26.40 for Ray, and the Bears defense scored 21.00 on his bench. If Isaiah holds on, Ray is eliminated, and the playoff field is set: Matthew, Ethan, Jonathan, lanny, Nicholas, and Zachary. Isaiah is out either way, but he'd go out taking Ray with him. The whole league is rooting for the commissioner for once. Fuck Ray.",
      "Chris finished at 104.08, and Ethan has 94.22 with Jaxon Smith-Njigba still to play. JSN needs 9.87. Josh Downs scored 13.02, Blake Corum 13.00, and the Packers defense, a Wednesday pickup, 13.50. Chris has played great two weeks in a row, and we're so proud of him no matter what Monday brings. Ethan left Cam Ward (26.60) and Saquon Barkley (25.80) on his bench and is sweating more than his scalp usually does. Daniel trails Jonathan 66.40 to 89.84, but he has Dak Prescott, Zach Charbonnet, George Pickens, and the Seahawks on Monday night against Jonathan's Brandon Aubrey. Yahoo projects Daniel to win 120.01 to 98.50. The worst team in league history, closing strong.",
    ],
    list: [
      { label: "Matthew 120.60 · lanny 75.46 (final)", detail: "12 wins, a league record. Eight straight, tying the record. lanny has the lowest score of the week" },
      { label: "Noah 120.58 · Nicholas 83.72 (Monday left)", detail: "Jefferson 32.40. Nicholas needs 36.86 from his kicker. Eliminated Noah scores big, naturally" },
      { label: "Zachary 109.00 · Andrew 77.22 (Monday left)", detail: "Andrew needs 31.78 from CeeDee Lamb. Zachary's win knocks out four teams unless Lamb gets there" },
      { label: "Chris 104.08 · Ethan 94.22 (Monday left)", detail: "Ethan needs 9.87 from Smith-Njigba. Chris had a great week, and we believe in him" },
      { label: "Isaiah 101.86 · Raymond 93.98 (Monday left)", detail: "Ray needs 7.89 from Javonte Williams. If he doesn't get them, Ray is eliminated and the playoff field is set" },
      { label: "Jonathan 89.84 · Daniel 66.40 (Monday left)", detail: "Daniel has four players on Monday night to Jonathan's one. Projected: Daniel 120.01, Jonathan 98.50" },
    ],
    outro: "Cowboys-Seahawks on Monday night decides four of these games. Standings, the Playoff Picture, the Weekly Report, and the personal recaps update after it's final.",
  },
  {
    id: "week-12-recap",
    category: "Recap",
    title: "Week 12 final: Matthew clinches the 1st seed, Chris wins with two trades, and Noah is eliminated",
    dek: "Ethan and Jonathan clinch playoff spots. Isaiah, Chris, Andrew, and Daniel all face elimination games in Week 13.",
    date: "2026-11-30",
    recapWeek: 12,
    paragraphs: [
      "Matthew beat Raymond 156.20 to 120.64, the top score of the week, and at 11-1 he has clinched the 1st seed and a first-round bye in the first playoff appearance of his life. Jahmyr Gibbs ran for 205 yards and 3 touchdowns (48.20) and DeVonta Smith caught 200 yards and 2 touchdowns (35.00), both on Thanksgiving. Ray traded for Josh Allen on Tuesday, started him, and got 7.54 while Jared Goff (17.32) and Rome Odunze (23.20) sat on his bench. Ray is 5-7. Fuck Ray.",
      "Ethan beat Zachary 147.06 to 115.06, and Chuba Hubbard did it almost by himself on Monday night: 198 rushing yards, 3 touchdowns, 45.50 points. The Vikings defense added 24.50. Ethan is 8-4, has clinched a playoff spot, and leads Jonathan by 110 points for the 2nd seed. Zachary started the Patriots defense (13.50) over the Steelers (30.00) and dropped to 6-6, hanging on to the 6th seed. Officer Zachary has opened an internal investigation.",
      "Chris beat Isaiah 131.00 to 105.32, his best score since Week 1. He made two trades on Tuesday morning, and Blake Corum (31.00), Caleb Williams (25.80), and Ollie Gordon II (13.80), all new, started and scored 70.60. Chris Rodriguez Jr. ran in 3 touchdowns. Chris, that was a fantastic week. Isaiah started Braelon Allen (7.90) over Kyle Monangai (16.40) for the second week in a row and has lost four straight. He's 4-8, and like his deadlift, his playoff odds round to nothing.",
      "Jonathan beat lanny 122.74 to 101.22 behind Rhamondre Stevenson's 42.00 and the Commanders defense (21.50) he picked up Wednesday. Jonathan has clinched a playoff spot. lanny left 47.34 points on his bench, including Jalen Coker's 24.70 and Bryce Young's 20.16 on Monday night, and his best lineup would have won by 25. Daniel beat Noah 98.04 to 76.44 and eliminated him; Noah is the first team mathematically out. Nicholas beat Andrew 96.80 to 75.74, the week's lowest score, with Deshaun Watson, a Friday pickup, scoring 17.40 in his first start.",
    ],
    list: [
      { label: "Matthew 156.20 · Raymond 120.64", detail: "The top score of the week. Matthew clinches the 1st seed. Ray benched 54.02 points and started a quarterback who scored 7.54" },
      { label: "Ethan 147.06 · Zachary 115.06", detail: "Hubbard 45.50 on Monday night. Ethan clinches a playoff spot. Zachary benched the Steelers' 30.00" },
      { label: "Chris 131.00 · Isaiah 105.32", detail: "Chris's best score since Week 1, with three players he got that morning. Isaiah's fourth straight loss" },
      { label: "Jonathan 122.74 · lanny 101.22", detail: "Stevenson 42.00, no catches needed. lanny left 47.34 on his bench, the most in the league" },
      { label: "Daniel 98.04 · Noah 76.44", detail: "The worst team in league history eliminates Noah, who can now focus on dynasty full time" },
      { label: "Nicholas 96.80 · Andrew 75.74", detail: "Watson 17.40 in his first start. Andrew posted the lowest score of the week and made zero pickups" },
    ],
    outro: "Standings: Matthew 11-1; Ethan and Jonathan 8-4; lanny and Nicholas 7-5; Zachary 6-6; Raymond and Andrew 5-7; Isaiah, Chris, and Daniel 4-8; Noah 3-9. Matthew has the 1st seed, Ethan and Jonathan are in, and lanny and Nicholas clinch with one more win. See the Playoff Picture tab for every team's path in.",
  },
  {
    id: "week-13-preview",
    category: "Preview",
    title: "Week 13 preview: four elimination games, and the race for the last bye",
    dek: "What to watch in every matchup. Projections are Yahoo's as of Monday night, before anyone fixed their bye weeks.",
    date: "2026-11-30",
    paragraphs: [
      "Two weeks left. The Jets, Ravens, Raiders, and Colts are on bye, and as of Monday night six teams had a bye-week player in their starting lineup, so expect some projections to change by Sunday. Thursday's game is Chiefs at Rams. Set your lineups before then.",
    ],
    list: [
      {
        label: "Isaiah (4-8) vs. Raymond (5-7) · Proj: Raymond 111.13, Isaiah 78.64",
        detail: "A loss eliminates Isaiah. Ray can lose and still be alive, barely. Isaiah's projection is low because Braelon Allen and Adonai Mitchell are both on bye and both in his lineup, with Bhayshul Tuten (14.87) and Josh Jacobs (11.19) on the bench. Isaiah leads the series 5-3 and won the Week 2 meeting 80.96 to 71.32. Ray has Jared Goff (19.34) on his bench behind Josh Allen again, which he'll probably keep.",
      },
      {
        label: "Ethan (8-4) vs. Chris (4-8) · Proj: Ethan 122.10, Chris 97.28",
        detail: "Chris needs a win to stay alive, and Ethan needs one to hold the 2nd seed and the bye. Ethan won Week 2, 145.50 to 115.76, and leads the series 2-1. Chris has Jonathan Taylor on bye and Parker Washington (12.94) on his bench, and after last week we trust him to sort it out. Ethan has Jaxon Smith-Njigba (22.19), the top receiver projection of the week. The glare off Ethan's head is projected for 22 as well.",
      },
      {
        label: "Andrew (5-7) vs. Zachary (6-6) · Proj: Zachary 106.03, Andrew 77.35",
        detail: "A loss eliminates Andrew. A win puts Zachary on the verge of clinching. Andrew has Breece Hall and the Ravens defense on bye in his lineup, which is the most Andrew thing possible. He won the Week 2 meeting by 1.64 and leads the series 4-3. Zachary has Patrick Mahomes (18.47) on his bench and the Steelers defense he benched for 30 last week. Probable cause to start them.",
      },
      {
        label: "Daniel (4-8) vs. Jonathan (8-4) · Proj: Daniel 99.82, Jonathan 82.24",
        detail: "A loss eliminates Daniel. Jonathan is in, but he needs wins to catch Ethan for the bye. Derrick Henry is on bye in Jonathan's lineup, and Tee Higgins (12.09) is on his bench. Jonathan won Week 2, 113.28 to 91.36, and the series is 2-2. The worst team in league history is a 17-point favorite. Enjoy it, Daniel. It may never happen again.",
      },
      {
        label: "lanny (7-5) vs. Matthew (11-1) · Proj: lanny 115.67, Matthew 112.44",
        detail: "A win clinches a playoff spot for lanny. Matthew has the 1st seed locked and nothing to play for, unless he's figured out that he can knock lanny down the bracket. Matthew won Week 2, 132.06 to 105.00, and leads the series 5-1. lanny has Bryce Young (15.66) and Jalen Coker (8.50) on his bench again. After last week, he might want to check that.",
      },
      {
        label: "Nicholas (7-5) vs. Noah (3-9) · Proj: Noah 81.90, Nicholas 80.67",
        detail: "A win clinches a playoff spot for Nicholas. Noah is eliminated and playing for pride, or for whatever dynasty players care about. Nicholas has Jason Sanders, a Jets kicker, starting during the Jets' bye, plus Brock Purdy (20.06) on his bench behind Deshaun Watson (12.31). The AI has until Sunday. Nicholas won Week 2, 117.82 to 62.22.",
      },
    ],
    outro: "On waivers: Joe Milton (32.24), the best score by anyone unrostered in Week 12, plus Cam Ward (26.92), Xavier Gipson (23.40), Malachi Fields (22.00), and the 49ers defense (21.0), whom Chris dropped on Thursday. Waivers clear Wednesday.",
  },
  {
    id: "week-13-matchup-of-the-week",
    category: "Matchup of the Week",
    title: "Week 13: Isaiah vs. Raymond, and the commissioner is playing for his life",
    dek: "Isaiah has to win to stay alive. Ray doesn't, which is the most Ray thing about this game.",
    date: "2026-11-30",
    paragraphs: [
      "Isaiah is 4-8 and a loss ends his season. Ray is 5-7, and a loss leaves him alive but needing a pile of help. Our model gives Isaiah a 1% chance at the playoffs and Ray 16%. Whoever wins still needs Zachary to collapse.",
      "Yahoo has Ray by 32.49, but that's mostly because Isaiah's lineup, as of Monday, includes two Jets on bye. Swap in Bhayshul Tuten (14.87) and Josh Jacobs (11.19), and it's a 6-point game. Ray's lineup has Josh Allen (23.02), Amon-Ra St. Brown (15.15), and Cam Skattebo (11.60), plus Jared Goff (19.34) on the bench for the quarterback controversy.",
      "Isaiah won the Week 2 meeting 80.96 to 71.32, the lowest-scoring game of that week, and leads the all-time series 5-3. Ray has the 4th-best all-play record in the league (78-53) and a 5-7 record, which says everything about him.",
      "Our pick: Ray, regrettably. The projections are on his side, and he's due to start the right players one of these weeks. But if Isaiah fixes his lineup, this is close, and the whole league is rooting against Ray. Fuck Ray.",
    ],
  },
  {
    id: "week-12-awards",
    category: "Awards",
    title: "Week 12 awards",
    dek: "The best, worst, luckiest, and unluckiest of the week.",
    date: "2026-11-30",
    paragraphs: [],
    list: [
      { label: "Top score: Matthew, 156.20", detail: "Gibbs 48.20 and DeVonta Smith 35.00, and the 1st seed. A first-timer with the best score of the week. Someone tell him that's good." },
      { label: "Lowest score: Andrew, 75.74", detail: "He started Malik Washington with a projection of 0 and Breece Hall scored 2.8. Andrew made zero pickups this week. The app remains unopened." },
      { label: "Biggest blowout: Matthew over Raymond by 35.56", detail: "Ray traded for Josh Allen to win games like this one. Allen scored 7.54. Fuck Ray." },
      { label: "Closest game: Nicholas over Andrew by 21.06", detail: "The closest game of the week was a three-touchdown game. Nobody kept it interesting." },
      { label: "Luckiest win: Nicholas", detail: "96.80 was the 10th-best score of the week, the lowest by any winner, and it was enough because Andrew scored 75.74. The AI calls that efficient." },
      { label: "Unluckiest loss: Raymond", detail: "120.64 was the 5th-best score of the week and would have beaten seven teams. It ran into Matthew. We'd feel bad, but it's Ray." },
      { label: "Player of the week: Jahmyr Gibbs, 48.2", detail: "205 rushing yards and 3 touchdowns on Thanksgiving, for Matthew. Chuba Hubbard (45.5) and Rhamondre Stevenson (42.0) were second and third." },
      { label: "Best player nobody had: Joe Milton, 32.24", detail: "Philadelphia's quarterback in the 39-38 win at Dallas, and on nobody's roster. Cam Ward (26.92) was also unrostered." },
      { label: "Bench of the week: lanny, 47.34", detail: "Jalen Coker (24.7), Bryce Young (20.16), Justice Hill (15.0), and the Rams (11.5) all scored on his bench. His best lineup would have beaten Jonathan by 25.82. That's a lot of cards left in the binder." },
    ],
  },
  {
    id: "week-12-power-rankings",
    category: "Power Rankings",
    title: "Power Rankings: Matthew passes 100 all-play wins, and Ray is still No. 4 for some reason",
    dek: "Based on all-play record (how each team would do against every team every week), with playoff odds from 10,000 simulations.",
    date: "2026-11-30",
    paragraphs: [
      "All-play record strips out schedule luck: it counts how often each team outscored the rest of the league each week. Records and all-play are through Week 12.",
    ],
    list: [
      { label: "1. Matthew (11-1, all-play 100-32)", detail: "Seven straight wins, the top score of the week, and the 1st seed. A 35% chance at the title in his first playoff appearance ever. He's going to need someone to explain the trophy ceremony." },
      { label: "2. Ethan (8-4, all-play 96-35)", detail: "Clinched a playoff spot, and leads the league in points (1,505.62). Bye odds 71%, title odds 33%. The only thing brighter than his outlook is his scalp." },
      { label: "3. Jonathan (8-4, all-play 82-50)", detail: "Clinched a playoff spot. Stevenson scored 42 in standard scoring, which Jonathan still found a way to complain about. Bye odds 28%." },
      { label: "4. Raymond (5-7, all-play 78-53)", detail: "The 4th-best all-play record and the 7th-best record, again. Traded for Josh Allen, got 7.54. Playoff odds 16%. Fuck Ray." },
      { label: "5. Zachary (6-6, all-play 72-60)", detail: "Benched 30 points of defense and lost. Playoff odds 86%, but he needs to beat Andrew. Protect and serve the 6th seed." },
      { label: "6. lanny (7-5, all-play 63-69)", detail: "Left 47.34 on his bench and lost a game he should have won by 25. Playoff odds 97%. A win clinches, against Matthew." },
      { label: "7. Nicholas (7-5, all-play 61-71)", detail: "Won with the lowest winning score of the week. Playoff odds 96%. A win over Noah clinches, if the AI sets a kicker who isn't on bye." },
      { label: "8. Isaiah (4-8, all-play 60-72)", detail: "Four straight losses. Playoff odds 1%. Must beat Ray. The website's best feature is still the commissioner's losing streak." },
      { label: "9. Chris (4-8, all-play 53-79)", detail: "Two trades and a 131-point win! He's still alive, and he plays Ethan next. We believe in you, Chris. We really do." },
      { label: "10. Noah (3-9, all-play 45-87)", detail: "Eliminated, by Daniel of all people. The dynasty team is about to get a lot more attention." },
      { label: "11. Andrew (5-7, all-play 43-89)", detail: "The lowest score of the week, two players on bye in next week's lineup, and a 4.7% chance. Must beat Zachary. He'll find out how it went sometime in January." },
      { label: "12. Daniel (4-8, all-play 38-94)", detail: "Eliminated Noah and took the lead in the Isaiah trade. Still alive, technically. The worst team in league history is playing spoiler, and loving it." },
    ],
  },
  {
    id: "week-12-waiver-wire",
    category: "Waiver Wire",
    title: "Waiver Wire: Jonathan's $6 defense scores 21.5, and lanny takes the season lead",
    dek: "Who found points on the wire this week, and who dropped them. Full lists are on the Waiver Wire tab.",
    date: "2026-11-30",
    paragraphs: ["Points are Week 12 fantasy points scored for the team that picked the player up."],
    list: [
      { label: "Commanders (D/ST) · Jonathan · 21.50", detail: "$6 on Wednesday, four interceptions and a touchdown on Sunday. The pickup of the week, by a PPR merchant, for a defense." },
      { label: "Mac Jones (QB) · Chris · 20.30", detail: "A free-agent backup who threw two touchdowns. Chris didn't even need him. Great planning, Chris." },
      { label: "Deshaun Watson (QB) · Nicholas · 17.40", detail: "A Friday pickup who started Sunday night and won the game. The AI's best work all season." },
      { label: "Patriots (D/ST) · Zachary · 13.50", detail: "Fine on their own. Less fine next to the 30 points the Steelers scored on his bench." },
      { label: "Giants (D/ST) · Raymond · 10.00", detail: "$5 to re-claim a defense he dropped a week ago, then started over the Bengals, who scored 13.5 on his bench. Fuck Ray." },
      { label: "Jason Sanders (K) · Nicholas · 9.90", detail: "Replaced Spencer Shrader, who kicked for 16.1 on waivers. And Sanders is on bye next week." },
    ],
    outro: "The ones that got away: Chris dropped the 49ers (21.0) a day after picking them up, Nicholas dropped Shrader (16.1) and Jordan Mason (14.5), and Matthew dropped J.J. McCarthy (13.62) on Saturday. lanny got 79.06 points from pickups, the most in the league, and passed Noah for the season lead (612.46 to 597.64).",
  },
  {
    id: "season-notes",
    category: "Feature",
    title: "Twelve weeks in: the strangest, best, and worst of the 2026 season",
    dek: "Records that are about to fall, a historic turnaround, and the unluckiest team in the league. We went through every game since 2022.",
    date: "2026-11-30",
    paragraphs: [
      "This is the highest-scoring season in league history. Teams are averaging 108.03 points a week, up from about 106 in each of the last three seasons. Somehow Noah still put up 52.30 in Week 10, the lowest score of the year, in a season where everyone else got rich.",
      "Matthew went 4-10 in each of the last two seasons and had never won more than six games. He's 11-1 now. That ties Daniel's 2024 team for the most regular-season wins in league history, with two weeks left to break the record. A year ago, through 12 weeks, he was 3-9 and had the worst record in the league. Nobody has ever turned it around like this, and he still hasn't been told what a bye week is.",
      "Matthew has won seven straight. The league record is eight, set by Daniel in 2024, the same Daniel who now runs the worst team in league history. Matthew ties it by beating lanny this week.",
      "Ethan is averaging 125.47 points a week, the best scoring rate in league history. Isaiah's 2022 team holds the season points record at 1,712.90. Ethan is at 1,505.62 and needs 207.28 more in two weeks, about 104 a game, which he has beaten in 10 of his 12 games. His lowest score all season is 99.10. He'll probably get it. The trophy for most points is the reflection in his forehead.",
      "Raymond is the unluckiest team in the league. Based on his all-play record (78-53, 4th-best), an average schedule would have him around 7-5. He's 5-7. He has also won every trade he's been in except the last one. Points, trades, everything but wins. It couldn't happen to a better guy. Fuck Ray.",
      "Nicholas is the luckiest: 7-5 on a schedule-neutral 5.5 wins, a team that scores like the 7th-best team and sits 5th. He's also made 54 pickups, the most in the league, and the players he has dropped have scored 2,051.4 points for other teams or on waivers since. The AI manages a lot. It does not manage well.",
      "Eight trades this season, and Ray was in three. Chris made two before lunch on Nov 24, and the players he got scored 72.1 points in the first week, almost as much as Andrew's whole team scored in Week 12 (75.74). Way to go, Chris. That's GM work.",
      "The closest game of the season was Week 7: Chris over Daniel, 98.20 to 98.08. That loss made Daniel 0-7, the worst start in league history. He's 4-1 since. The worst team in league history now leads Isaiah in their trade and has knocked Noah out of the playoffs. Hard to call that team the worst of anything anymore. See the History Corner for the receipts.",
      "Andrew has made five pickups all season. Nicholas made five in Week 12. Andrew is still in it at 5-7, which tells you more about the 6th seed than about Andrew's car-show schedule.",
    ],
  },
  {
    id: "best-teams-ever",
    category: "Feature",
    title: "History corner: Matthew's 2026 team is the best in league history, and Daniel is off the hook",
    dek: "Every regular season since 2022, ranked by all-play record: how often a team outscored the rest of the league week to week. 2026 is through Week 12.",
    date: "2026-11-30",
    paragraphs: [
      "Matthew's 2026 team has outscored 75.8% of the league week to week (100-32 all-play), the best rate in league history. Isaiah's 2022 team (73.8%) held the top spot until now, and Ethan's 2026 team is right behind it at 73.3%. Two teams from this season are in the top three of all time.",
      "By record, Matthew's 11-1 is the best through 12 weeks by two full games. The previous best was 9-3, by Daniel in 2024 and Jonathan in 2025. Matthew's two top scores of the week aren't a lot (Isaiah's 2022 team had five), but he's been steady: he has topped 104 points in 10 of 12 weeks.",
      "Ethan has the better scoring rate, 125.47 a game, the best of any team in league history. If he finishes the regular season with 207.28 more points, he'll break Isaiah's 2022 record of 1,712.90. Matthew has the better record, the better all-play, and the 1st seed.",
      "On the other end: Daniel is not the worst team in league history anymore. His 2026 team has an all-play record of 38-94 (28.8%), the third-worst. Andrew's 2024 team (27.9%) is a hair worse, and Abiy's 2024 team, 29-125 all-play (18.8%) and 3-11, is still worst by a mile. Daniel started 0-7, still the worst start ever, but he's 4-1 since. Andrew's 2026 team (32.6%) and Noah's (34.1%) are also in the bottom eight of all time.",
    ],
    list: [
      { label: "1. Matthew, 2026 · 100-32 all-play (75.8%) · 11-1", detail: "1,480.96 points through 12 weeks. First playoff appearance ever, and it's the best team the league has seen." },
      { label: "2. Isaiah, 2022 · 93-33 (73.8%) · 9-5", detail: "1,712.90 points, the season record. Five top scores of the week. Lost the final to Chris. Back when he still had muscle on the roster, at least." },
      { label: "3. Ethan, 2026 · 96-35 (73.3%) · 8-4", detail: "125.47 points a game, the best rate ever, and on pace for the points record. A team as polished as its owner's head." },
      { label: "4. Isaiah, 2024 · 110-44 (71.4%) · 9-5", detail: "1,700.46 points, second all time." },
      { label: "5. Ethan, 2025 · 106-48 (68.8%) · 9-5", detail: "Finished 3rd. Ethan has two of the top five." },
      { label: "6. Raymond, 2024 · 105-49 (68.2%) · 10-4", detail: "The champion. Fuck Ray." },
      { label: "Worst: Abiy, 2024 · 29-125 (18.8%) · 3-11", detail: "Still the worst team in league history, and it isn't close. Scored 36.91 in one week." },
      { label: "2nd-worst: Andrew, 2024 · 43-111 (27.9%) · 4-10", detail: "Probably didn't check his lineup that year either." },
      { label: "3rd-worst: Daniel, 2026 · 38-94 (28.8%) · 4-8", detail: "Promoted from worst ever. He won four of his last five, beat Noah, and took the lead in the Isaiah trade. Congratulations, Danny." },
    ],
  },
  {
    id: "worst-start-ever",
    category: "Feature",
    title: "Daniel's 0-6 is the worst start in league history",
    dek: "We went back through every season since 2022 to check.",
    date: "2026-10-19",
    paragraphs: [
      "It's official. No team in league history had ever started 0-5, let alone 0-6, before this season. Daniel's all-play record is 8-58: in six weeks, he has outscored another team only eight times.",
      "The closest comparison is Abiy's 2024 team, which started 1-5. That team actually scored fewer points through six weeks (467.24 to Daniel's 497.16), thanks to a 36.91-point Week 6, but it had a win, and its all-play record (15-51) was nearly twice as good.",
      "It hasn't all been Daniel's fault. His opponents have averaged almost 118 points a week, the second-hardest schedule in the league. But the draft didn't help: his first five picks have scored the fewest points in the league, and his 2nd-round pick, Josh Jacobs, hasn't scored a point.",
      "He was one of the league's best managers before this year, going 11-3 in 2024 and 8-6 in 2025. Everyone has a bad season. This is just the worst one we've seen. His best shot at a first win is Week 7, against 1-5 Chris.",
    ],
  },
  {
    id: "draft-report-card",
    category: "Feature",
    title: "Draft report card, through Week 6",
    dek: "Grading every draft by how many points its picks have scored, no matter where they play now.",
    date: "2026-10-19",
    paragraphs: [
      "We added up every point each team's 14 draft picks have scored this season, including players who have since been traded or dropped. The league average is about 767.",
    ],
    list: [
      { label: "Best: Ethan · 915 points", detail: "Jaxon Smith-Njigba in round 1, then D'Andre Swift, Davante Adams, Christian Watson, and Chuba Hubbard. It's why he's 5-1." },
      { label: "Runner-up: Isaiah · 852 points", detail: "De'Von Achane at #5 was a miss (21 points, now a free agent), but Trevor Lawrence in round 7 and Matthew Golden in round 11 made up for it." },
      { label: "Third: Jonathan · 837 points", detail: "Derrick Henry, Joe Burrow, and Matthew Stafford in round 11." },
      { label: "Best first five rounds: Matthew · 448 points", detail: "Jahmyr Gibbs and Kenneth Walker III are two of the best RBs in the league." },
      { label: "Worst first five rounds: Daniel · 228 points", detail: "Ja'Marr Chase at #1 overall has 60 points, and Josh Jacobs in round 2 has none." },
      { label: "Worst overall: Noah · 632 points", detail: "The fewest points of any draft. Drake Maye in round 5 (125 points) is the only big hit." },
    ],
  },
];
