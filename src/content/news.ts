// Hand-written league news, newest first. Edit this file to publish a new
// story; the News tab renders whatever is here.
//
// Last updated: Week 14 final, including Monday night (Dec 14, 2026).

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
    id: "week-14-recap",
    category: "Recap",
    recapWeek: 14,
    title: "Week 14 recap: Isaiah ends Matthew's streak, Ethan takes the bye, and Ray loses with a record score",
    dek: "The regular season is over. Matthew's winning streak stopped at eight, Ethan clinched the 2 seed, and Ray scored the most points any losing team has ever scored. Fuck Ray.",
    date: "2026-12-15",
    paragraphs: [
      "Isaiah 139.60, Matthew 82.26. Matthew Golden caught two touchdowns (22.9), the Chargers defense had seven sacks and a return touchdown (20.5), Josh Jacobs scored 18.6, and Kyle Monangai 18.2. Chris Boswell added 12.2 on Monday night. Isaiah even left Bhayshul Tuten's 15.4 on the bench and still won by 57.34, the biggest margin of the week. Matthew had Jahmyr Gibbs on IR, Joe Milton scored 2.96, and DeVonta Smith scored 0 in the Eagles' 27-0 home loss to the Colts. Matthew's streak ends at eight, tied with Daniel's 2024 run for the league record. He finishes 12-2, the most regular-season wins in league history, and he's the 1 seed in his first-ever playoff appearance. The man who stopped him weighs less than most offensive linemen's legs.",
      "Ethan 156.04, Raymond 145.32. Chuba Hubbard ran for 174 yards and three touchdowns (44.5), Jaxon Smith-Njigba caught three touchdowns for 171 yards (38.6), and Cam Ward added 23.54. That's the 4th-highest score of the season, and it clinched the bye. Josh Allen threw four touchdowns (37.64) and Chris Olave scored 23.6, but Ray's 145.32 is now the highest losing score in league history. The previous record, 144.03 in 2025, also belonged to Ray. Jared Goff scored 27.34 on his bench, as usual. Ray has turned losing with a lot of points into an art form. Fuck Ray. Ethan's head, meanwhile, is reflecting the glow of a 9-5 season and 1,760.08 points.",
      "lanny 136.28, Daniel 117.18. Jordan Love threw for 29.78 on Sunday night to erase an 18.68-point deficit, with Jameson Williams (28.0), Chase Brown (20.5), and Travis Kelce (19.0) already in. It's lanny's best score of the season, and he did it with Bryce Young's 28.18 on the bench. Sam Darnold threw five touchdowns (29.36) for Danny, and the Seahawks defense scored 21.5, but Danny finishes 5-9. He says the peptides peaked a week early.",
      "Zachary 122.72, Noah 84.14. James Cook scored 26.7, Tony Pollard 23.8, and Jakobi Meyers added 17.8 on Monday night. Officer Zachary left Jayden Daniels (16.16) and Pat Bryant (15.9) on his bench and still won by 38.58, which locked up the 4 seed. Noah got 15.5 from the Jaguars defense on Monday and finishes 4-10, last place, and the 12 seed in the Toilet Bowl. He's taking it well, because his dynasty team is loaded.",
      "Nicholas 102.18, Jonathan 76.04. Brock Purdy scored 21.48 and Matt Gay kicked 15.3. Jonathan started Joe Burrow (15.18) over Baker Mayfield (28.24), had Khalil Shakir's 14.3 on his bench, and got -0.5 from the Falcons defense he picked up Sunday morning. Jonathan stays the 3 seed on points, and now he gets Nicholas again in Round 1. In a PPR league, he still would have lost.",
      "Chris 87.78, Andrew 59.76. Jonathan Taylor scored 23.5 and DJ Moore 16.5. Chris started a tight end (Brenton Strange) who scored 0 and kept the win anyway, because Chris operates on a level the rest of us can only dream of. Andrew started the Eagles defense (0.5) over the Ravens (14.5), and his 59.76 was the lowest score of the week and his lowest of the season. He found out on Tuesday, from this article.",
    ],
    outro: "Final standings: Matthew 12-2; Ethan 9-5; Jonathan, Zachary, lanny, and Nicholas 8-6; Isaiah and Chris 6-8; Raymond, Daniel, and Andrew 5-9; Noah 4-10. The playoffs start Thursday: Jonathan vs. Nicholas and Zachary vs. lanny, with Matthew and Ethan on bye. Your personal recap of the regular season finale is waiting for you.",
  },
  {
    id: "week-15-playoff-picture",
    category: "Preview",
    title: "The playoff picture: final seeds, the bracket, and the Toilet Bowl",
    dek: "The regular season is over. Here's who plays whom, who's on bye, and who's racing for their dues back.",
    date: "2026-12-15",
    paragraphs: [
      "Final seeds: 1. Matthew (12-2), 2. Ethan (9-5), 3. Jonathan (8-6), 4. Zachary (8-6), 5. lanny (8-6), 6. Nicholas (8-6). Four teams finished 8-6, and points decided the order: Jonathan 1,565.58, Zachary 1,553.14, lanny 1,491.54, Nicholas 1,435.24.",
      "Round 1 (Week 15): 3 Jonathan vs. 6 Nicholas, a rematch of Week 14, and 4 Zachary vs. 5 lanny. Matthew and Ethan have byes. The bracket reseeds, so in the semifinals the 1 seed plays the lowest remaining seed. In a tied playoff game, the higher seed advances.",
      "Title odds from 10,000 simulations: Ethan 40%, Matthew 32%, Jonathan 10%, Zachary 9%, lanny 6%, Nicholas 4%. The model likes Ethan more than Matthew because it goes by scoring, and nobody has scored like Ethan. It also can't see how shiny his head is, which is probably for the best.",
      "The Toilet Bowl, where the loser moves on: 7. Isaiah (6-8), 8. Chris (6-8), 9. Raymond (5-9), 10. Daniel (5-9), 11. Andrew (5-9), 12. Noah (4-10). In Week 15 it's Isaiah vs. Daniel and Chris vs. Ray, and Andrew and Noah have byes. The two Week 15 losers play Noah and Andrew in Week 16, and the last team standing loses the Toilet Bowl.",
      "The Most Points Race, through Week 17 with every week counting (byes and the Toilet Bowl included): Ethan leads with 1,760.08, Matthew is 76.26 back at 1,683.82, and Jonathan (1,565.58), Raymond (1,562.88), Zachary (1,553.14), and Isaiah (1,546.5) are bunched behind them. The winner gets his dues back. Ethan also needs 298.42 more over the last three weeks, about 99.5 a week, to pass Isaiah's 2022 points record of 2,058.50.",
    ],
  },
  {
    id: "week-15-preview",
    category: "Preview",
    title: "Week 15 preview: playoff Round 1 and the Toilet Bowl",
    dek: "Every game, with Yahoo's projections as of Monday night. Matthew, Ethan, Andrew, and Noah are on bye, but their points still count for the Most Points Race.",
    date: "2026-12-15",
    paragraphs: [
      "No NFL teams are on bye this week. The 49ers play the Chargers on Thursday night, which means Brock Purdy, Christian McCaffrey, George Kittle, Mike Evans, Omarion Hampton, Ladd McConkey, and both defenses go early. Seahawks-Eagles and Bears-Bills are on Saturday. Set your lineups by Thursday.",
    ],
    list: [
      {
        label: "Playoffs: 3 Jonathan vs. 6 Nicholas · Proj: Nicholas 106.37, Jonathan 105.84",
        detail: "A rematch of Week 14, which Nicholas won 102.18 to 76.04. Nicholas is 2-0 against Jonathan all-time, both this season. Jonathan has Joe Burrow (22.64) starting and Baker Mayfield (17.56) on the bench again. Nicholas has Purdy (22.55) and McCaffrey (19.3) on Thursday, and Dylan Sampson (6.74) starting over Quinshon Judkins (10.3). The AI is reviewing that decision. Jonathan is reviewing whether he can still switch the league to PPR before Thursday.",
      },
      {
        label: "Playoffs: 4 Zachary vs. 5 lanny · Proj: Zachary 122.98, lanny 103.19",
        detail: "Zachary is 4-2 against lanny all-time and won Week 5 164.36 to 96.02, still the highest score of the season. Zachary has Bucky Irving (21.18), Patrick Mahomes (20.45), and James Cook (18.9) starting, and Jayden Daniels (21.5) on the bench. lanny has Jordan Love (21.38) and Bijan Robinson (18.43), and Bryce Young (19.53) on the bench, where Young has spent most of his season. Officer Zachary is the favorite, and lanny is already shopping for a consolation booster box.",
      },
      {
        label: "Toilet Bowl: 7 Isaiah vs. 10 Daniel · Proj: Isaiah 103.20, Daniel 102.90",
        detail: "The loser moves on, so both teams are trying not to lose, in theory. Daniel is 3-0 against Isaiah all-time, including 101.8 to 100.98 in Week 9. Isaiah has the Chargers defense (2.56) starting against the 49ers on Thursday. Danny is starting Sam Darnold (16.72) over Dak Prescott (18.41). He says it's the peptides talking, and it might be.",
      },
      {
        label: "Toilet Bowl: 8 Chris vs. 9 Raymond · Proj: Chris 124.55, Raymond 105.23",
        detail: "Chris leads the all-time series 4-3, but Ray won Week 11, 111.74 to 88.72. Chris gets Trey McBride (11.63) back, plus Blake Corum (21.74) and Jonathan Taylor (15.71). Ray has Josh Allen (24.02), and Jared Goff (16.52) on the bench, where Goff will probably outscore someone again. Chris is the projected winner, which in the Toilet Bowl is exactly what you want, Chris. You're doing great. Ray, just this once, the league is rooting for you. Not really. Fuck Ray.",
      },
      {
        label: "Byes: Matthew (proj 97.23), Ethan (114.67), Andrew (95.92), Noah (98.19)",
        detail: "These still count for the Most Points Race. Ethan needs about 99.5 a week to break the points record, and his projection is 114.67. Matthew has Jahmyr Gibbs on IR with a 20.88 projection, so check on him. Andrew has CeeDee Lamb (14.55) on his bench, which he will not check.",
      },
    ],
    outro: "On waivers: Matthew Stafford (proj 19.33), Geno Smith (19.07), and Anthony Richardson Sr. (18.37) are the top projected free agents. Last week, Justin Herbert (36.58), Spencer Rattler (33.88), and Anthony Richardson Sr. (29.5) all scored big while unrostered. Waivers clear Wednesday.",
  },
  {
    id: "week-15-matchup-of-the-week",
    category: "Matchup of the Week",
    title: "Week 15: Jonathan vs. Nicholas, round two",
    dek: "Nicholas beat Jonathan by 26.14 a week ago. Now they do it again, with a season on the line.",
    date: "2026-12-15",
    paragraphs: [
      "Jonathan is the 3 seed and Nicholas is the 6, but Yahoo has them almost even: Nicholas 106.37, Jonathan 105.84. Nicholas has won both meetings this season, 125.28 to 110.08 in Week 3 and 102.18 to 76.04 on Sunday.",
      "Nicholas gets his best players on Thursday night, with Purdy (22.55), McCaffrey (19.3), and Kaelon Black (5.4) all playing the Chargers. Jonathan gets his on Sunday: Burrow (22.64), Tee Higgins (13.2), and Samaje Perine (10.08) in Carolina, plus Rhamondre Stevenson (12.13) on Monday night. Jonathan has left a 20-plus-point quarterback on his bench two weeks in a row.",
      "Our pick: Nicholas. The AI has a 2-0 head-to-head record, and in a non-PPR league, that's the only stat that matters. Jonathan will say it would have been different with points per reception. It wouldn't have.",
    ],
  },
  {
    id: "week-14-awards",
    category: "Awards",
    title: "Week 14 awards",
    dek: "The best, worst, luckiest, and unluckiest of the last week of the regular season.",
    date: "2026-12-15",
    paragraphs: [],
    list: [
      { label: "Top score: Ethan, 156.04", detail: "The 4th-best score of the season, and it clinched the bye. Shining, shimmering, splendid." },
      { label: "Lowest score: Andrew, 59.76", detail: "His lowest of the season, with the Ravens' 14.5 on the bench. Andrew was at a car show, presumably." },
      { label: "Biggest blowout: Isaiah over Matthew by 57.34", detail: "Isaiah ended the 1 seed's winning streak at eight, from the 7th seed. Small man, big win." },
      { label: "Closest game: Ethan over Raymond by 10.72", detail: "The closest game of the week, which tells you how lopsided the rest were. Ray lost anyway. Fuck Ray." },
      { label: "Luckiest win: Chris, 87.78", detail: "The 8th-best score of the week, and a win, because he played Andrew. Chris calls that scheduling acumen. So do we, Chris. So do we." },
      { label: "Unluckiest loss: Raymond, 145.32", detail: "The highest losing score in league history, breaking his own record of 144.03 from 2025. It would have beaten every other team this week. Only Ray." },
      { label: "Player of the week: Chuba Hubbard, 44.5", detail: "174 rushing yards and three touchdowns for Ethan in Carolina's 52-35 win over the Saints." },
      { label: "Best player nobody had: Justin Herbert, 36.58", detail: "Andrew drafted him and dropped him on Nov 7. He would have been Andrew's best player by 21.82. Andrew has no idea." },
      { label: "Bench of the week: lanny, 52.68", detail: "Bryce Young (28.18), Jalen Coker (11.0), and Jaylen Waddle (7.2) sat, and lanny won anyway with his best score of the season. That's a full binder." },
    ],
  },
  {
    id: "week-14-power-rankings",
    category: "Power Rankings",
    title: "Final Power Rankings: Matthew and Ethan, then everyone else",
    dek: "Based on all-play record (how each team would do against every team every week), with title odds from 10,000 simulations.",
    date: "2026-12-15",
    paragraphs: [
      "All-play record strips out schedule luck: it counts how often each team outscored the rest of the league each week. Records and all-play are through Week 14, the end of the regular season.",
    ],
    list: [
      { label: "1. Matthew (12-2, all-play 113-41)", detail: "Most wins in league history and the 1 seed, in his first-ever playoff appearance. Title odds 32%. The streak is over, but nobody's taking away the trophy he's already mentally polishing." },
      { label: "2. Ethan (9-5, all-play 111-42-1)", detail: "Clinched the bye with 156.04, and the model's title favorite at 40%. 99.5 a week from the points record. Brightest dome in the playoffs." },
      { label: "3. Raymond (5-9, all-play 93-60-1)", detail: "The 3rd-best all-play record, the highest losing score in league history, and the 9 seed in the Toilet Bowl. Fuck Ray." },
      { label: "4. Zachary (8-6, all-play 87-67)", detail: "Two straight wins and the 4 seed. Title odds 9%. Officer Zachary is the favorite against lanny, and he's bringing backup." },
      { label: "5. Jonathan (8-6, all-play 84-70)", detail: "Lost twice in a row and kept the 3 seed on points. Title odds 10%. Would be the 1 seed in a PPR league, according to Jonathan." },
      { label: "6. Isaiah (6-8, all-play 75-79)", detail: "Two straight wins, including the one that mattered most to everyone else. The Toilet Bowl's 7 seed. Built different, and lighter." },
      { label: "7. lanny (8-6, all-play 71-83)", detail: "His best score of the season in Week 14, and the 5 seed. Title odds 6%. Mint condition." },
      { label: "8. Nicholas (8-6, all-play 69-85)", detail: "Beat Jonathan and gets to do it again. Title odds 4%. The AI says it likes his chances." },
      { label: "9. Chris (6-8, all-play 64-90)", detail: "Three straight wins to close the season, the hottest team in the Toilet Bowl, and an inspiration to us all. Truly. We mean that. Mostly." },
      { label: "10. Noah (4-10, all-play 58-96)", detail: "Last place and the 12 seed in the Toilet Bowl. His dynasty team, he'd like you to know, is loaded." },
      { label: "11. Daniel (5-9, all-play 53-101)", detail: "Darnold threw five touchdowns and it wasn't enough. The peptides will be restocked by next season." },
      { label: "12. Andrew (5-9, all-play 45-109)", detail: "The lowest score of the week and the worst all-play record in the league. He'll read this sometime around the Super Bowl." },
    ],
  },
  {
    id: "week-14-waiver-wire",
    category: "Waiver Wire",
    title: "Waiver Wire: Pat Bryant sits on a bench, and Chris gives away 41.3 points",
    dek: "Who found points on the wire this week, and who dropped them. Full lists are on the Waiver Wire tab.",
    date: "2026-12-15",
    paragraphs: ["Points are Week 14 fantasy points scored for the team that picked the player up."],
    list: [
      { label: "Pat Bryant (WR) · Zachary · 15.90", detail: "$31, the biggest bid of the week, for a touchdown on the bench. Zachary won by 38.58, so it's a warning, not a ticket." },
      { label: "Matt Gay (K) · Nicholas · 15.30", detail: "His third kicker in eight days, and finally the right one. Nicholas beat Jonathan." },
      { label: "Anthony Gould (WR) · Ethan · 13.20", detail: "Added Sunday morning, started at flex, caught a touchdown. Ethan won by 10.72." },
      { label: "Jaylen Wright (RB) · Matthew · 12.70", detail: "A Sunday-morning Gibbs replacement. Matthew lost by 57.34 anyway." },
      { label: "Eddy Pineiro (K) · Jonathan · 11.30", detail: "Jonathan's kicker did his job. The Falcons defense he added the same weekend did not (-0.5)." },
      { label: "Dylan Sampson (RB) · Nicholas · 11.10", detail: "Picked up for the second time this season, and started. The AI is nothing if not persistent." },
    ],
    outro: "The ones that got away: Chris cut Evan McPherson (18.0), Cade Otton (14.0), and Justin Tucker (9.3) this week, and they scored 41.3 points elsewhere. Otton's replacement, Brenton Strange, scored 0, which is just the kind of bold, contrarian move that makes Chris who he is. Ray dropped the Bengals (14.0) for Audric Estime (3.32), and Jonathan cut Matthew Stafford (7.04) on Sunday morning for the Falcons (-0.5). Ethan had the best week on the wire, 84.48 points.",
  },
  {
    id: "season-notes",
    category: "Feature",
    title: "Thirteen weeks in: the strangest, best, and worst of the 2026 season",
    dek: "A broken record, a tied record, one that's about to fall, and the unluckiest team in the league. We went through every game since 2022.",
    date: "2026-12-07",
    paragraphs: [
      "This is the highest-scoring season in league history: 107.61 points per team per week, up from about 106 in each of the last three seasons. Somehow Noah still put up 52.30 in Week 10, the lowest score of the year.",
      "Matthew went 4-10 in each of the last two seasons and had never won more than six games. He finished 12-2, the most regular-season wins in league history, breaking the record of 11 set by Daniel's 2024 team. He also won eight straight, tying Daniel's 2024 streak record, before Isaiah ended it in Week 14. A year ago, through 13 weeks, he had the worst record in the league. Nobody has ever turned it around like this.",
      "Ethan is averaging 123.39 points a week, still the best scoring rate in league history. The points record counts every week through Week 17, byes included, and Isaiah's 2022 team holds it at 2,058.50. Ethan is at 1,760.08 with three weeks left, so he needs about 99.5 a week to get there. If he does, the record will be as shiny as his head.",
      "Raymond is the unluckiest team in the league. His all-play record (83-59) is the 3rd-best in the league, which on an average schedule would have him around 7-6 or 8-5. He's 5-8 and eliminated. He's winning two of his three trades, by 109 and 46 points. He lost to Isaiah by 2.78 with the Bears' 21.0 on his bench. Points, trades, everything but wins. It couldn't happen to a better guy. Fuck Ray.",
      "Isaiah's win over Ray was the upset of the week. Yahoo projected Ray by about 10 at kickoff, and on Sunday night Ray needed 7.89 from Javonte Williams, who had cleared that in seven of the eight games we have for him this season and averaged about 20 a game. Javonte scored 5.1. Rough math puts Ray at something like 85% to win before Monday night. Isaiah was already eliminated, but he went down swinging and took Ray with him. At a natural sub-200 pounds, it's the heaviest thing he's ever lifted.",
      "Nicholas is the luckiest: 7-6 and in the playoffs with the 7th-best all-play record. He's made 61 pickups, the most in the league, and the players he has dropped have scored 2,342.6 points elsewhere since. The AI manages a lot. It does not manage well.",
      "Daniel started 0-7, the worst start in league history, and has gone 5-1 since. He now leads Isaiah in their trade, won the Charbonnet trade with Chris, knocked Noah out of the playoffs, and beat Jonathan. He credits the peptides. He's also selling them. See the History Corner for how far he's climbed.",
      "Chris won two straight to finish his season, including a perfect lineup to beat Ethan, all set from what he insists is his desk at work. He's eliminated, but he'll tell you he was the real winner of the season, and honestly, who are we to argue with a genius? We're not qualified. Nobody is.",
      "Andrew made seven pickups all season. Nicholas made seven in Week 13 alone. Andrew still managed a perfect lineup in Week 13, his elimination game, and lost anyway. He's probably at the casino and doesn't know yet. He's down more there than he is here.",
    ],
  },
  {
    id: "best-teams-ever",
    category: "Feature",
    title: "History corner: Matthew's 2026 team is the best ever, and Daniel climbs out of the basement",
    dek: "Every regular season since 2022, ranked by all-play record: how often a team outscored the rest of the league week to week. 2026 is through Week 13.",
    date: "2026-12-07",
    paragraphs: [
      "Matthew's 2026 team has outscored 77.6% of the league week to week (111-32 all-play), the best rate in league history by almost four points. Isaiah's 2022 team (73.8%) is second, and Ethan's 2026 team has slipped to 4th (70.4%) after losing to Chris, which will haunt him more than his hairline.",
      "By record, Matthew's 12-2 is the best in league history, full stop: no team had ever won more than 11 regular-season games. Ethan still has the best scoring rate ever (123.39 a game) and is chasing Isaiah's 2022 record of 2,058.50 points through Week 17.",
      "On the other end, Abiy's 2024 team, 29-125 all-play (18.8%) and 3-11, is still the worst in league history by a mile. Andrew's 2024 team (27.9%) is 2nd-worst. Daniel's 2026 team, which spent most of the year looking like the worst ever, has climbed to 5th-worst (32.9%) after going 5-1 since an 0-7 start. He says it's the peptides. He'll sell you some. Andrew's 2026 team (31.5%) is now worse than Daniel's.",
    ],
    list: [
      { label: "1. Matthew, 2026 · 111-32 all-play (77.6%) · 12-1", detail: "1,601.56 points through 13 weeks. The most wins in league history, in his first playoff season ever." },
      { label: "2. Isaiah, 2022 · 93-33 (73.8%) · 9-5", detail: "2,058.50 points through Week 17, the league record. Five top scores of the week. Lost the final to Chris. Back when he still had muscle on the roster, at least." },
      { label: "3. Isaiah, 2024 · 110-44 (71.4%) · 9-5", detail: "1,700.46 points, second all time." },
      { label: "4. Ethan, 2026 · 100-42 (70.4%) · 8-5", detail: "The best scoring rate ever, and a loss to Chris. A team as polished, and as exposed, as its owner's head." },
      { label: "5. Ethan, 2025 · 106-48 (68.8%) · 9-5", detail: "Finished 3rd. Ethan has two of the top five." },
      { label: "6. Raymond, 2024 · 105-49 (68.2%) · 10-4", detail: "The champion. Fuck Ray." },
      { label: "Worst: Abiy, 2024 · 29-125 (18.8%) · 3-11", detail: "Still the worst team in league history. Scored 36.91 in one week." },
      { label: "2nd-worst: Andrew, 2024 · 43-111 (27.9%) · 4-10", detail: "Probably didn't check his lineup that year either." },
      { label: "4th-worst: Andrew, 2026 · 45-98 (31.5%) · 5-8", detail: "Passed Daniel on the way down this week. Has the car, though." },
      { label: "5th-worst: Daniel, 2026 · 47-96 (32.9%) · 5-8", detail: "Started 0-7 and has gone 5-1 since. Credits the peptides, sells the peptides. Results not typical." },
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
    title: "Draft report card, through Week 13",
    dek: "Grading every draft by how many points its picks have scored, no matter where they play now.",
    date: "2026-12-07",
    paragraphs: [
      "We added up every point each team's 14 draft picks have scored this season, including players who have since been traded or dropped. The league average is about 1,534.",
      "The biggest steals came late: Jordan Love (round 14, 240.2 for lanny), Patrick Mahomes (round 11, 233.72 for Zachary), Jared Goff (round 13, 228.78 for Ray, mostly on his bench), and Dak Prescott (round 8, 277.3 for Daniel, who credits the peptides). The biggest busts came early: De'Von Achane at #5 overall has 21.1 points for Isaiah, and A.J. Brown in round 2 has 16.3 for Zachary.",
    ],
    list: [
      { label: "Best: Ethan · 1,780 points", detail: "Chuba Hubbard in round 7 (265) is the best value pick in the league, plus Jaxon Smith-Njigba and D'Andre Swift. Ethan drafted the best team and then benched half of it against Chris. The draft was flawless; the follow-through, like his hairline, receded." },
      { label: "Runner-up: Jonathan · 1,759 points", detail: "Joe Burrow in round 6 (296, the most of any QB drafted), Derrick Henry, and Matthew Stafford in round 11. Puka Nacua at #1 (122) is the only miss, and Jonathan dropped him anyway, because PPR merchants don't like receivers, apparently." },
      { label: "Third: Raymond · 1,626 points", detail: "Bijan Robinson in round 1, Caleb Williams in round 7, and Jared Goff in round 13. A top-three draft, a top-three all-play record, and eliminated. Fuck Ray." },
      { label: "Best first five rounds: Matthew · 897 points", detail: "Jahmyr Gibbs (349.4, the most points of any player in the league) and Kenneth Walker III. The best draft core in the league for the best regular season in league history." },
      { label: "Worst first five rounds: Isaiah · 504 points", detail: "De'Von Achane at #5 overall has 21.1 points. Trevor Lawrence (round 7) and Matthew Golden (round 11) saved the draft. Isaiah's early picks, like Isaiah, didn't have much weight behind them." },
      { label: "Most improved: Daniel · 1,435 points", detail: "His first five rounds were the worst in the league in October. Ja'Marr Chase and Dak Prescott have caught up, and Daniel is 5-1 since his 0-7 start. He says it's the peptides. Ask him for his supplier; it's him." },
      { label: "Chris · 1,495 points", detail: "Josh Allen in round 3 (291.4) and Jonathan Taylor in round 1. Chris then traded Allen to Ray for three players, a move so brilliant that historians will study it for centuries. Truly a draft for the ages, Chris." },
      { label: "Worst overall: Noah · 1,328 points", detail: "The fewest points of any draft. Drake Maye in round 5 (203.2) is the only big hit, and he's on IR now. Noah drafted for 2029." },
    ],
  },
];
