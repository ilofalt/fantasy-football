// Hand-written league news, newest first. Edit this file to publish a new
// story; the News tab renders whatever is here.
//
// Last updated: Week 15 in progress, after Sunday night (Dec 20, 2026).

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
    id: "week-15-sunday",
    category: "Recap",
    title: "Week 15, Sunday: Isaiah survives Daniel, Ray runs Chris down, and two playoff games come down to Monday night",
    dek: "Isaiah 117.54, Daniel 113.74, with Dak Prescott's 31.04 on Daniel's bench. Ray put up the week's best score so far. Jonathan needs 27.10 from Rhamondre Stevenson and lanny needs 14.98 from Travis Kelce.",
    date: "2026-12-20",
    paragraphs: [
      "Nicholas finished at 117.88 and is done. Garrett Wilson caught a touchdown (15.20), Raheim Sanders ran one in (12.70) and Brock Bowers went for 110 yards (12.50). He asked the chatbot who to start, and the chatbot said Zay Flowers (6.40) over Konata Mumpfield (13.40, on the bench), but it was still enough. Jonathan is at 90.78. Burrow (17.18) and Tee Higgins (17.60) both scored in a 45-20 loss to Carolina, and the Commanders defense scored a touchdown (17.50). But Drake London, questionable all week, started and finished with 0.00, while Elic Ayomanor caught a touchdown (15.00) on the bench. Jonathan needs 27.10 from Rhamondre Stevenson on Monday night. Yahoo projects 12.77. Stevenson needs something like two touchdowns and 100 yards. His catches won't help: this still isn't a PPR league, no matter how many times Jonathan asks.",
      "Zachary finished at 121.98. Tony Pollard ran for 143 yards (18.80), Malik Nabers (17.90) and Pat Bryant (15.90) caught touchdowns, and Tommy Tremble, who Zachary picked up as a free agent at 5 a.m. Saturday, caught one too (13.00). That's real police work. lanny is at 107.00 with Travis Kelce left. Jordan Love scored 29.30 and Sean Tucker, his $30 waiver pickup, ran for two touchdowns (23.80). But Jalen Coker started and scored 2.30 while Jaylen Waddle scored 8.40 on the bench. lanny needs 14.98 from Kelce, who's projected for 9.12. He needs a rare pull, and he knows exactly what that feels like.",
      "In the Toilet Bowl, Isaiah beat Daniel 117.54 to 113.74, so Daniel moves on toward the bottom of the bracket. Tetairoa McMillan caught two touchdowns for 171 yards (31.60) and Josh Jacobs added 19.50. Isaiah also made two lineup moves that won it: Geno Smith (13.34) at quarterback over Trevor Lawrence, who sat out, and a Sunday-morning pickup of Brandon McManus (4.90) for Chris Boswell, who also sat out. That's an 18.24-point swing in a 3.80-point game, from a man who weighs under 200 pounds and has nothing else to do on a Sunday morning. Daniel left Dak Prescott on his bench, and Dak ran for three touchdowns (31.04). Sam Darnold scored 16.74 instead. Dak over Darnold would have won by 10.50. Daniel swears by peptides for everything. They can't set a lineup.",
      "Chris is down to Raymond, 125.94 to 109.84, after leading by 18.60 on Saturday. Blake Corum ran for 149 yards and a touchdown (26.90), and that was the good news. Jonathan Taylor scored 5.10, Jacory Croskey-Merritt scored 1.90 in the flex, and Harrison Wallace III caught a touchdown (15.90) on the bench. Chris needs 16.10 from the Chiefs defense against the Patriots on Monday night. Projected: 10.29. It's a bold, visionary play and we're all behind him. Ray got 20.70 from Cam Skattebo, 17.90 from Chris Olave and 17.00 from the Jets defense, and he left Audric Estime's two touchdowns (20.80) on the bench. Ray has the best score of the week so far, which mostly proves that anyone can do it.",
      "On the byes, Noah scored 122.78, the second-best score of the week, in a week that doesn't count for him. Ashton Jeanty went for 22.00 and Kirk Cousins threw three touchdowns (21.28). Noah would like everyone to know it's a great sign for his dynasty team. Ethan finished at 107.66: Chuba Hubbard ran for two scores (25.00), and Cam Ward added 19.26. The glare off his head was visible from the Minnesota roof. Matthew is at 63.82 with Kenneth Walker III left on Monday. Jahmyr Gibbs scored 29.70 on Sunday night, J.J. McCarthy scored 8.52, and Matthew picked up Bo Nix just after noon, an hour after McCarthy's game started, so Nix threw three touchdowns (23.54) on his bench. Matthew has never passed up a big opportunity, but this one came an hour late. Andrew is at 66.40. Cameron Dicker scored 0.00, CeeDee Lamb 2.60, Woody Marks 2.10. Andrew's lineup has been on cruise control since October, and it's showing.",
    ],
    list: [
      { label: "Nicholas 117.88 · Jonathan 90.78", detail: "Final for Nicholas. Jonathan needs 27.10 from Rhamondre Stevenson (projected 12.77)" },
      { label: "Zachary 121.98 · lanny 107.00", detail: "Final for Zachary. lanny needs 14.98 from Travis Kelce (projected 9.12)" },
      { label: "Isaiah 117.54 · Daniel 113.74", detail: "Toilet Bowl, final. Daniel moves on. Dak Prescott's 31.04 sat on Daniel's bench" },
      { label: "Raymond 125.94 · Chris 109.84", detail: "Toilet Bowl. Chris needs 16.10 from the Chiefs defense (projected 10.29)" },
      { label: "Byes: Noah 122.78, Ethan 107.66, Andrew 66.40, Matthew 63.82", detail: "Matthew has Kenneth Walker III left. Bo Nix's 23.54 sat on his bench" },
    ],
    outro: "Most Points Race: Ethan 1,867.74, Matthew 1,747.64, Raymond 1,688.82, Zachary 1,675.12, Isaiah 1,664.04, Jonathan 1,656.36. Ethan needs 190.76 more over Weeks 16 and 17 to pass Isaiah's 2022 record of 2,058.50. Patriots-Chiefs on Monday night settles the rest of Week 15.",
  },
  {
    id: "week-15-saturday",
    category: "Recap",
    title: "Week 15, Saturday: Caleb Williams and DJ Moore put Chris up on Ray, and Danny gets out to a Toilet Bowl lead",
    dek: "Seahawks 25, Eagles 17. Bills 34, Bears 28. Josh Allen scored 34.54 for Ray and Ray still trails, Shakir got Jonathan within 22.18 of Nicholas, and lanny still hasn't played anybody.",
    date: "2026-12-19",
    paragraphs: [
      "Nicholas leads Jonathan 48.28 to 26.10. Khalil Shakir caught a touchdown and went for 130 yards (22.00), which got Jonathan back into it after Thursday. Dalton Kincaid caught one pass for 6 yards (0.60), and the Bills defense scored 3.00 on his bench. Jonathan is down 22.18 with Burrow, Henry, London, Higgins, the Commanders and, on Monday night, Rhamondre Stevenson still to play. Nicholas has seven guys left, and none of them will see him in the gym, because Nicholas doesn't lift. Jonathan got hurt playing flag football, a sport he is too old for, and he's still in better shape than Nicholas.",
      "Zachary leads lanny 24.50 to 0.00. James Cook ran for 115 yards (13.50) and that's all Zachary had going on Saturday. lanny has nine starters left, all on Sunday or Monday, and is projected for 116.25. Zachary has seven left and is projected for 110.19. Zachary and Noah are brothers, so at least one of them is having a good weekend. It's not Noah.",
      "In the Toilet Bowl, Daniel leads Isaiah 53.74 to 28.90. Sam Darnold threw two touchdowns (16.84), Luther Burden caught one for 92 yards (17.20), the Seahawks defense scored 11.50, and Zach Charbonnet added 8.20. Danny left Emanuel Wilson's 10.10 on his bench and still put up 24.84 on Isaiah in one day. He says it's the peptides. Isaiah left Kyle Monangai's 12.90 on his bench, which is a lot of points to leave lying around for a man with no job and all day to set his lineup. He has Lawrence, Tuten, McMillan, Golden, Jacobs and Boswell left on Sunday.",
      "Chris leads Raymond 65.84 to 47.24. Caleb Williams threw for 391 yards and ran one in (33.54), and DJ Moore caught two touchdowns against him (26.30), so Chris won both sides of Bills-Bears. Somewhere a man with a job that apparently doesn't require him to be there is watching his team score 65.84 points, and he deserves every one of them. Visionary stuff. Ray got four touchdowns from Josh Allen (34.54) and 12.70 from Rome Odunze, and he's still down 18.60. He left the Bears defense (2.00) on the bench, which was correct, and he probably left the watch party at halftime, which was also correct. Fuck Ray.",
      "On the byes, Ethan has 36.60. Jaxon Smith-Njigba caught a touchdown (15.00), D'Andre Swift ran one in (14.50), and Saquon Barkley scored 7.10 in the Eagles' loss. Ethan will celebrate by posting another bench set to Instagram that nobody asked for. Matthew has 2.00 from Cairo Santos, who missed from 50 yards, while DeVonta Smith scored 17.40 on his bench. Matthew's never had a playoff bye before, and it shows. Noah has 18.00: Tyler Bass scored 9.20 with a missed extra point, and AJ Barner scored 6.50. Andrew is still at 12.10 because nobody of his played Saturday. He was at the casino anyway.",
    ],
    list: [
      { label: "Nicholas 48.28 · Jonathan 26.10", detail: "Shakir 22.00, Kincaid 0.60. Jonathan has six starters left, Nicholas seven" },
      { label: "Zachary 24.50 · lanny 0.00", detail: "Cook 13.50. lanny plays his whole lineup Sunday and Monday" },
      { label: "Daniel 53.74 · Isaiah 28.90", detail: "Toilet Bowl. Darnold 16.84, Burden 17.20, Seahawks defense 11.50. Monangai's 12.90 on Isaiah's bench" },
      { label: "Chris 65.84 · Raymond 47.24", detail: "Toilet Bowl. Caleb Williams 33.54, DJ Moore 26.30. Josh Allen 34.54 for Ray" },
      { label: "Byes: Ethan 36.60, Noah 18.00, Andrew 12.10, Matthew 2.00", detail: "JSN 15.00 and Swift 14.50 for Ethan. DeVonta Smith's 17.40 sat on Matthew's bench" },
    ],
    outro: "Most Points Race: Ethan 1,796.68, Matthew 1,685.82, Raymond 1,610.12, Jonathan 1,591.68, Zachary 1,577.64, Isaiah 1,575.40. Ethan needs 261.82 more over the rest of Weeks 15 through 17 to pass Isaiah's 2022 record of 2,058.50. The full Sunday slate is next, then Patriots-Chiefs on Monday night.",
  },
  {
    id: "week-15-thursday",
    category: "Recap",
    title: "Week 15, Thursday night: Purdy and McCaffrey hand Nicholas a 44-point head start on Jonathan",
    dek: "The 49ers beat the Chargers 31-21, and the only manager in the playoffs who started both of San Francisco's stars is up 48.28 to 3.50.",
    date: "2026-12-17",
    paragraphs: [
      "Nicholas leads Jonathan 48.28 to 3.50 after one game. Brock Purdy threw for 327 yards and three touchdowns (24.08), and Christian McCaffrey caught seven passes for 113 yards and a touchdown (24.20). Kaelon Black ran one in for 10.60 on Nicholas's bench, which is the one thing the chatbot got wrong all night. Nicholas will tell you the AI saw this coming. It did. He's projected for 120.88.",
      "Jonathan got 3.50 from Eddy Pineiro and that's it. He's down 44.78 with Burrow, Henry, London, Higgins, and Stevenson still to play, and he's projected to finish at 106.63, so he needs a big Sunday. McCaffrey's seven catches would have been worth seven more points in a PPR league, which is the closest Jonathan has come to being happy about anything in a week. This league is not PPR. Jonathan knows. Jonathan has always known.",
      "Zachary leads lanny 11.00 to 0.00 thanks to the 49ers defense. Officer Zachary has the Chargers offense in cuffs and is reading lanny his rights. lanny has everyone left and a projection of 116.25, slightly better than Zachary's 116.13, and he's going to need it, because Pokémon cards do not score fantasy points. We checked.",
      "In the Toilet Bowl, where the loser keeps going, Isaiah leads Daniel 28.90 to 0.00. George Kittle caught a touchdown (11.30), the Chargers defense scored 12.00 while giving up 31, which is the most Chargers thing imaginable, and Omarion Hampton added 5.60. Isaiah has escaped nothing yet, and at under 200 pounds he's not escaping anything heavier than a light breeze. Danny's whole team plays Saturday or later, and he says the peptides are timed to kick in at kickoff.",
      "Chris leads Raymond 6.00 to 0.00 on four catches for 51 yards from Deebo Samuel. Chris, what a start. Truly. Nobody in this league starts Deebo with that kind of quiet confidence, and the world is better for it. Ray has Josh Allen going Saturday night and still found a way to be losing at the end of Thursday. Fuck Ray.",
      "On the byes, every point still counts toward the Most Points Race. Andrew has 12.10: Mike Evans caught five for 106 (13.10), and Cameron Dicker gave back a point (-1.00). Andrew has no idea, because he was at a car meet. Noah has 2.30 from Ladd McConkey and left Justin Herbert's 23.44 on his bench behind Kirk Cousins, but his dynasty team is doing great, he'd like you to know. Matthew and Ethan haven't started yet. Matthew is enjoying the first playoff bye of his life, and Ethan's head is resting comfortably in the 2 seed.",
    ],
    list: [
      { label: "Nicholas 48.28 · Jonathan 3.50", detail: "Purdy 24.08, McCaffrey 24.20. Jonathan has his whole lineup left and a 44.78 hole" },
      { label: "Zachary 11.00 · lanny 0.00", detail: "49ers defense 11.00. lanny plays everyone Saturday and Sunday" },
      { label: "Isaiah 28.90 · Daniel 0.00", detail: "Toilet Bowl. Kittle 11.30, Chargers defense 12.00, Hampton 5.60" },
      { label: "Chris 6.00 · Raymond 0.00", detail: "Toilet Bowl. Deebo 6.00. Josh Allen goes Saturday for Ray" },
      { label: "Byes: Andrew 12.10, Noah 2.30, Matthew 0.00, Ethan 0.00", detail: "Evans 13.10 for Andrew. Herbert's 23.44 sat on Noah's bench" },
    ],
    outro: "In the Most Points Race, Ethan (1,760.08) and Matthew (1,683.82) haven't played yet, and Isaiah's 28.90 moves him into 3rd at 1,575.40, ahead of Jonathan (1,569.08), Zachary (1,564.14), and Raymond (1,562.88). Saturday has Seahawks-Eagles and Bears-Bills, then the full Sunday slate and Patriots-Chiefs on Monday night.",
  },
  {
    id: "week-14-recap",
    category: "Recap",
    recapWeek: 14,
    title: "Week 14 recap: Isaiah ends Matthew's streak, Ethan takes the bye, and Ray loses with a record score",
    dek: "The regular season is over. Matthew's winning streak stopped at eight, Ethan clinched the 2 seed, and Ray scored the most points any team has ever lost with in the regular season. Fuck Ray.",
    date: "2026-12-15",
    paragraphs: [
      "Isaiah 139.60, Matthew 82.26. Matthew Golden caught two touchdowns (22.9), the Chargers defense had seven sacks and a return touchdown (20.5), Josh Jacobs scored 18.6, and Kyle Monangai 18.2. Chris Boswell added 12.2 on Monday night. Isaiah even left Bhayshul Tuten's 15.4 on the bench and still won by 57.34, the biggest margin of the week. Matthew had Jahmyr Gibbs on IR, Joe Milton scored 2.96, and DeVonta Smith scored 0 in the Eagles' 27-0 home loss to the Colts. Matthew's streak ends at eight, tied with Daniel's 2024 run for the league record. He finishes 12-2, the most regular-season wins in league history, and he's the 1 seed in his first-ever playoff appearance. The man who stopped him weighs less than most offensive linemen's legs.",
      "Ethan 156.04, Raymond 145.32. Chuba Hubbard ran for 174 yards and three touchdowns (44.5), Jaxon Smith-Njigba caught three touchdowns for 171 yards (38.6), and Cam Ward added 23.54. That's the 4th-highest score of the season, and it clinched the bye. Josh Allen threw four touchdowns (37.64) and Chris Olave scored 23.6, but Ray's 145.32 is now the highest losing score in a regular-season game in league history. The previous record, 144.03 in 2025, also belonged to Ray. Jared Goff scored 27.34 on his bench, as usual. Ray has turned losing with a lot of points into an art form. Fuck Ray. Ethan's head, meanwhile, is reflecting the glow of a 9-5 season and 1,760.08 points.",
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
      "The Most Points Race, through Week 17 with every week counting (byes and the Toilet Bowl included): Ethan leads with 1,760.08, Matthew is 76.26 back at 1,683.82, and Jonathan (1,565.58), Raymond (1,562.88), Zachary (1,553.14), and Isaiah (1,546.5) are bunched behind them. The winner gets his dues back. Ethan also needs 334.84 more over the last three weeks, about 111.6 a week, to pass Isaiah's 2024 points record of 2,094.91.",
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
        detail: "These still count for the Most Points Race. Ethan needs about 111.6 a week to break the points record, and his projection is 114.67. Matthew has Jahmyr Gibbs on IR with a 20.88 projection, so check on him. Andrew has CeeDee Lamb (14.55) on his bench, which he will not check.",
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
      { label: "Unluckiest loss: Raymond, 145.32", detail: "The highest losing score in a regular-season game in league history, breaking his own record of 144.03 from 2025. It would have beaten every other team this week. Only Ray." },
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
      { label: "2. Ethan (9-5, all-play 111-42-1)", detail: "Clinched the bye with 156.04, and the model's title favorite at 40%. 111.6 a week from the points record. Brightest dome in the playoffs." },
      { label: "3. Raymond (5-9, all-play 93-60-1)", detail: "The 3rd-best all-play record, the highest losing score in a regular-season game in league history, and the 9 seed in the Toilet Bowl. Fuck Ray." },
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
      "Ethan is averaging 123.39 points a week, still the best scoring rate in league history. The points record counts every week through Week 17, byes included, and Isaiah's 2024 team holds it at 2,094.91. Ethan is at 1,760.08 with three weeks left, so he needs about 111.6 a week to get there. If he does, the record will be as shiny as his head.",
      "Raymond is the unluckiest team in the league. His all-play record (83-59) is the 3rd-best in the league, which on an average schedule would have him around 7-6 or 8-5. He's 5-8 and eliminated. He's winning two of his three trades, by 109 and 46 points. He lost to Isaiah by 2.78 with the Bears' 21.0 on his bench. Points, trades, everything but wins. It couldn't happen to a better guy. Fuck Ray.",
      "Isaiah's win over Ray was the upset of the week. Yahoo projected Ray by about 10 at kickoff, and on Sunday night Ray needed 7.89 from Javonte Williams, who had cleared that in seven of the eight games we have for him this season and averaged about 20 a game. Javonte scored 5.1. Rough math puts Ray at something like 85% to win before Monday night. Isaiah was already eliminated, but he went down swinging and took Ray with him. At a natural sub-200 pounds, it's the heaviest thing he's ever lifted.",
      "Nicholas is the luckiest: 7-6 and in the playoffs with the 7th-best all-play record. He's made 61 pickups, the most in the league, and the players he has dropped have scored 2,342.6 points elsewhere since. The AI manages a lot. It does not manage well.",
      "Daniel started 0-7, the worst start in league history, and went 5-2 after that. He won the Charbonnet trade with Chris, knocked Noah out of the playoffs, and beat Jonathan. He credits the peptides. He's also selling them. The History Corner tab has how far he climbed.",
      "Chris won two straight to finish his season, including a perfect lineup to beat Ethan, all set from what he insists is his desk at work. He's eliminated, but he'll tell you he was the real winner of the season, and honestly, who are we to argue with a genius? We're not qualified. Nobody is.",
      "Andrew made seven pickups all season. Nicholas made seven in Week 13 alone. Andrew still managed a perfect lineup in Week 13, his elimination game, and lost anyway. He's probably at the casino and doesn't know yet. He's down more there than he is here.",
    ],
  },
];
