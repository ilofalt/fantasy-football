// Hand-written league news, newest first. Edit this file to publish a new
// story; the News tab renders whatever is here.
//
// Last updated: Week 14 in progress, Sunday afternoon (Dec 13, 2026).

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
    id: "week-14-sunday",
    category: "Recap",
    title: "Week 14, Sunday afternoon: Isaiah might end Matthew's streak, and Ethan is two points from history",
    dek: "The early games are done and the late games are in the second quarter. Matthew's lineup fell apart before it started, Chuba Hubbard dropped 44.5 for Ethan, and the bald man is closing in on the record.",
    date: "2026-12-13",
    paragraphs: [
      "Matthew leads Isaiah 76.06 to 46.60, and he's in trouble anyway. Jahmyr Gibbs is on his IR and didn't play. Joe Milton scored 2.96 in the Eagles' 27-0 home loss to the Colts, and DeVonta Smith scored a flat zero in the same game. Matthew has only Tucker Kraft left on Sunday night. Isaiah still has Hampton and Kittle playing now, Jacobs and Golden on Sunday night, and Lawrence and Boswell on Monday. Yahoo projects Isaiah to win 112.10 to 83.43 and gives him a 91% chance. If it holds, the league's resident sub-200-pound victim-weight ends the best team in the league's nine-game dream at eight, and he does it from 5-8. Matthew, a first-time playoff team, is still the 1 seed either way. He'll just have to go back to being a regular guy for a week.",
      "Ethan leads Ray 106.84 to 103.98, and he needs 108.86 to break Isaiah's 2022 season points record of 1,712.90. That's 2.02 points. Chuba Hubbard ran for 174 yards and three touchdowns (44.50), Cam Ward added 23.54, and Jaxon Smith-Njigba (2.20, playing now) and Christian Watson (Sunday night) are still to come. The record is a formality. The shine coming off his head is visible from space.",
      "Ray isn't dead in that one, which is the only reason anyone is still watching. Chris Olave caught 146 yards and a score (23.60), Fairbairn kicked 15.00, and Josh Allen hasn't played yet. Jared Goff scored 27.34 on Ray's bench, because of course he did. Ray has no playoffs to play for, just the chance to knock Ethan out of the bye. Fuck Ray.",
      "That bye matters, because Jonathan is the one who takes it if Ethan loses and he wins. Right now he's losing 77.04 to 61.94 to Nicholas. Baker Mayfield threw for four touchdowns (28.24) on Jonathan's bench while Joe Burrow scored 15.18 in his lineup, and the Falcons defense scored -0.50. Drake London (22.60) is carrying him. Jonathan has Kincaid and Pineiro left, and Nicholas has Purdy, McCaffrey, Bowers and Gay all playing now. Nicholas says the AI saw this coming. It did not see Mayfield on Jonathan's bench, because nobody could.",
      "lanny leads Danny 98.50 to 66.78. Jameson Williams scored 28.00, Chase Brown 20.50, Kelce 19.00 and Justice Hill 13.60, and Bryce Young threw four touchdowns (28.18) on his bench. He still has Jordan Love and Cam Little. That's a lot of points from a guy who spends his free time pulling cardboard Charizards. Danny's Seahawks stack (Darnold, Charbonnet, Shaheed, the defense) is playing now and needs a big second half, which, to be fair, is exactly what Danny tells everyone the peptides are for.",
      "Zachary leads Noah 65.22 to 57.14. Tony Pollard scored 23.80 and Mahomes 16.92, and Officer Zachary left Jayden Daniels (16.16) and Pat Bryant (15.90) on the bench. James Cook goes Sunday night. Noah's Travis Etienne scored 13.90 and Jonah Coleman 10.40, but he's waiting on his kicker and the Jaguars defense, and his attention is reportedly on his dynasty rookie picks. Chris leads Andrew 62.88 to 48.06 behind Jonathan Taylor (23.50) and some truly visionary roster management: the Raiders defense at -3.00 and Jacory Croskey-Merritt's 17.40 on the bench. Andrew started the Eagles defense (0.50) over the Ravens (16.50), and Mike Evans has zero so far. Andrew was presumably out in the garage when he set that one.",
    ],
    list: [
      { label: "Ethan 106.84 · Raymond 103.98", detail: "Hubbard 44.50. Ethan is 2.02 from the season record. Ray still has Josh Allen" },
      { label: "lanny 98.50 · Daniel 66.78", detail: "J. Williams 28.00, Brown 20.50, Kelce 19.00. Bryce Young's 28.18 on the bench" },
      { label: "Nicholas 77.04 · Jonathan 61.94", detail: "Mayfield's 28.24 on Jonathan's bench. Jonathan's bye hopes fading" },
      { label: "Matthew 76.06 · Isaiah 46.60", detail: "Gibbs out, Milton 2.96, Smith 0. Isaiah has six players left and a 91% chance" },
      { label: "Zachary 65.22 · Noah 57.14", detail: "Pollard 23.80. Cook, Bass and both defenses still to play" },
      { label: "Chris 62.88 · Andrew 48.06", detail: "Taylor 23.50. Andrew benched the Ravens' 16.50 for the Eagles' 0.50" },
    ],
    outro: "Late games are in the second quarter. Bills-Packers is Sunday night, and Steelers-Jaguars closes the regular season Monday. Final seeds, the Toilet Bowl bracket, and the full weekly update come after Monday night.",
  },
  {
    id: "week-14-thursday",
    category: "Recap",
    title: "Week 14, Thursday night: the Vikings defense gets Ethan off to a start, and Stevenson gives Jonathan nothing",
    dek: "Minnesota beat New England 10-9 in a game nobody will remember, except the managers who started people in it.",
    date: "2026-12-11",
    paragraphs: [
      "Ethan leads Ray 12.00 to 11.00 after one game. The Vikings defense put up 12.00 in a game where New England scored nine points, and Ethan needs a win to lock up the bye and 108.86 points to break Isaiah's 2022 season scoring record. Aaron Jones scored 7.70 on his bench, because Ethan can't help himself, and Ethan's projection is still 122.66. The record looks safe. If he gets it, expect an Instagram post about it, sandwiched between two more videos of a bench press nobody asked to see.",
      "Ray got 11.00 from Jordan Mason, who found the end zone, and that was all he had going Thursday. Ray is eliminated and playing for spite, and if history is any guide he'll check out early on Sunday the way he leaves every function: before anything good happens. Fuck Ray.",
      "Rhamondre Stevenson gave Jonathan 3.50, and Jonathan probably needs a win over Nicholas and an Ethan loss to steal the bye. He watched from the couch with an ice pack on the leg he hurt playing flag football, a sport for people half his age. At least he kept his pants on this time. We think.",
      "The Brother Bowl is on, and Noah leads Zachary 17.34 to 6.70. Justin Jefferson has 10.80, and Kirk Cousins threw two interceptions, lost a fumble, and still scored 6.54. Zachary is the 4th seed and has Will Reichard's 6.70 in. The brothers are 1-1 all-time, so this one settles it, at least until Christmas dinner. Officer Zachary has a long Sunday ahead and has asked his own brother to step out of the vehicle. Losing to a 4-9 sibling is the kind of thing that gets brought up at every family event until somebody dies. Their mom says she isn't taking sides. Their mom is lying.",
      "Daniel got 5.30 from T.J. Hockenson and is starting Sam Darnold at quarterback with Dak Prescott on bye. Danny says the peptides will cover the difference. Elsewhere, Chris started Spencer Shrader at kicker and Cade Otton at tight end with Trey McBride on bye, two moves so bold that football historians are already writing them down. He made both during what he calls work hours, which as far as anyone can tell is the only work that happens during them. Nicholas swapped in Matt Gay at kicker, presumably after asking a chatbot to rank every kicker in the league by vibes.",
    ],
    list: [
      { label: "Noah 17.34 · Zachary 6.70", detail: "The Brother Bowl. Jefferson 10.80, Cousins 6.54 with three turnovers. Zachary has everyone left and a family reputation to protect" },
      { label: "Ethan 12.00 · Raymond 11.00", detail: "Vikings defense 12.00, Mason 11.00. Ethan's record chase is on" },
      { label: "Daniel 5.30 · lanny 0.00", detail: "Hockenson 5.30. Danny starts Sam Darnold. Peptides pending" },
      { label: "Jonathan 3.50 · Nicholas 0.00", detail: "Stevenson 3.50. Jonathan needs this one and an Ethan loss for the bye" },
      { label: "Isaiah 0.00 · Matthew 0.00", detail: "Nobody played Thursday. Matthew goes for a record ninth straight on Sunday. Isaiah has nothing else on his calendar" },
      { label: "Andrew 0.00 · Chris 0.00", detail: "Romeo Doubs scored 7.40 on Andrew's bench while Andrew was at the blackjack table. Chris's genius lineup kicks off Sunday" },
    ],
    outro: "Sunday is the last full day of the regular season, and Steelers-Jaguars closes it out on Monday night. Seeds, the Toilet Bowl bracket, and the personal recaps update after Monday's game.",
  },
  {
    id: "week-13-recap",
    category: "Recap",
    title: "Week 13 final: Isaiah stuns Ray, Matthew sets the wins record, and the playoff field is set",
    dek: "Javonte Williams scored 5.1 when Ray needed 7.89, and Ray is eliminated. Chris beat Ethan. Danny says it's the peptides.",
    date: "2026-12-07",
    recapWeek: 13,
    paragraphs: [
      "Isaiah 101.86, Raymond 99.08. This one shouldn't have happened. Yahoo projected Ray by about 10 at kickoff, and on Sunday night Ray needed just 7.89 points from Javonte Williams on Monday night. Javonte had cleared that in seven of the eight games we have for him this season and was averaging about 20 a game. He ran for 32 yards in a 36-10 loss at Seattle and scored 5.1. Ray also left the Bears defense (21.0) on his bench and started the Bengals (3.5); that swap alone would have won by 14.72. Isaiah had a perfect lineup, led by Matthew Golden (21.6) and Tetairoa McMillan (19.4), and snapped a four-game losing streak. Isaiah was already eliminated, but Ray needed this one, and Isaiah took him down with him. Fuck Ray.",
      "Matthew 120.60, lanny 74.46. Matthew's 12th win is the most in a regular season in league history, breaking Daniel's 2024 record of 11, and it's eight straight, tying Daniel's streak record from that same season. Carnell Tate caught 187 yards (27.20). lanny scored the fewest points of the week, with Kyren Williams at 1.50, and still clinched a playoff spot thanks to Isaiah. Somewhere, a booster pack was opened in celebration. Matthew celebrated a record night the way he celebrates everything, by finding the thickest woman at the bar and buying her a drink.",
      "Chris 103.58, Ethan 98.42. Chris started a perfect lineup, which he'd like everyone to know was the result of years of study and natural genius. Caleb Williams threw 3 touchdowns (21.16) and the Packers defense, a Wednesday pickup, scored 13.50. Ethan left Saquon Barkley (25.80) and Cam Ward (26.60) on his bench, and Jaxon Smith-Njigba needed 9.87 on Monday night and caught 32 yards (4.20). Ethan lost to Chris. He coped by posting a deadlift to his Instagram story within the hour. It got four views, and one of them was his.",
      "Daniel 119.52, Jonathan 94.24. Daniel trailed by 23 going into Monday night with four players left to Jonathan's one, and Zach Charbonnet ran for 111 yards and two touchdowns (28.00) to finish it. Tyler Allgeier added 26.30 and Ja'Marr Chase 21.20. Danny has won five of six since his 0-7 start and credits the peptides, which he'd also like to sell you. Jonathan left Baker Mayfield (21.86) on his bench while Joe Burrow scored 11.24, but he's still the 3rd seed. Jonathan getting caught with his pants down is nothing new; this time it was just his lineup.",
      "Noah 120.58, Nicholas 95.42. Justin Jefferson caught 219 yards (32.40), the best game of the week, and Noah, eliminated a week ago, finished 0.02 points behind Matthew for the top score. Nicholas got 29.82 from Brock Purdy and 0.00 from Sam Roush, a tight end the AI picked up on Tuesday. Nicholas clinched a playoff spot anyway when Ray lost. He's in the playoffs and still doesn't lift, which makes him the only person in this league who has never been asked about his max.",
      "Zachary 109.00, Andrew 95.12. Bucky Irving (20.30) and Mahomes (15.70) led Zachary, who started the right defense this time and kept Jayden Daniels (0.40) on the bench. Andrew needed 31.78 from CeeDee Lamb on Monday night and got 17.90. Andrew started a perfect lineup and is eliminated anyway, and he took the news the only way he knows how: double or nothing at the craps table. Officer Zachary clinched a playoff spot and moved up to the 4th seed.",
    ],
    list: [
      { label: "Matthew 120.60 · lanny 74.46", detail: "12 wins, a league record. Eight straight, tying the record. lanny clinched anyway" },
      { label: "Noah 120.58 · Nicholas 95.42", detail: "Jefferson 32.40. Eliminated Noah misses the top score by 0.02. Nicholas clinches anyway" },
      { label: "Daniel 119.52 · Jonathan 94.24", detail: "Charbonnet 28.00 on Monday night. Danny thanks the peptides" },
      { label: "Zachary 109.00 · Andrew 95.12", detail: "Zachary clinches and takes the 4th seed. Andrew's perfect lineup wasn't enough" },
      { label: "Chris 103.58 · Ethan 98.42", detail: "A perfect lineup from a perfect man. Ethan benched 52.4 points and is shining with shame" },
      { label: "Isaiah 101.86 · Raymond 99.08", detail: "Javonte 5.1 when Ray needed 7.89. The Bears' 21.0 on Ray's bench. Ray is eliminated. Fuck Ray" },
    ],
    outro: "Standings: Matthew 12-1; Ethan and Jonathan 8-5; Zachary, lanny, and Nicholas 7-6; Raymond, Isaiah, Chris, Daniel, and Andrew 5-8; Noah 4-9. The playoff field is set: Matthew, Ethan, Jonathan, Zachary, lanny, and Nicholas. Only the seeds are left to decide. See the Postseason tab for both brackets.",
  },
  {
    id: "week-14-playoff-picture",
    category: "Preview",
    title: "The playoff picture: the field is set, and Week 14 decides the seeds",
    dek: "Six teams are in, six are in the Toilet Bowl. Here's what each team is playing for in the final week of the regular season.",
    date: "2026-12-07",
    paragraphs: [
      "Ray's loss to Isaiah locked in the six playoff teams with a week to spare: Matthew, Ethan, Jonathan, Zachary, lanny, and Nicholas. The top two seeds get a first-round bye. In round 1, the 3rd seed plays the 6th and the 4th plays the 5th.",
      "Matthew (12-1) is the 1st seed no matter what. A win over Isaiah gives him nine straight, breaking Daniel's 2024 streak record, and 13 wins.",
      "The last bye is Ethan's to lose. Ethan and Jonathan are both 8-5, but Ethan has 114.5 more points, so he wins any tie. If Ethan beats Ray, he's the 2nd seed. If Ethan loses and Jonathan beats Nicholas, Jonathan gets the bye. Our model gives Ethan a 79% chance. One more thing on the line for Ethan: 108.86 points breaks Isaiah's 2022 season scoring record. Ray, eliminated and bitter, would love nothing more than to ruin both.",
      "Zachary, lanny, and Nicholas are all 7-6 and will finish 4th, 5th, and 6th in some order. Wins come first, then points: Zachary leads with 1,430.42, lanny has 1,355.26, and Nicholas 1,333.56. Nicholas plays Jonathan, lanny plays Daniel, and Zachary plays Noah. Whoever finishes 4th gets the 5th seed in round 1 instead of the 3rd seed, which is the closest thing left to a reward.",
      "The Toilet Bowl: Raymond, Isaiah, Chris, Daniel, and Andrew are all 5-8 and Noah is 4-9. Seeds 7 and 8 play seeds 10 and 9, and the bottom two seeds get a first-week bye. As of now, Ray is 7th and Noah is 12th. Ray, in last place's bracket with the 3rd-best all-play record in the league. Fuck Ray.",
    ],
  },
  {
    id: "week-14-preview",
    category: "Preview",
    title: "Week 14 preview: the last week of the regular season",
    dek: "What to watch in every matchup. Projections are Yahoo's as of Monday night. The Cowboys and Cardinals are on bye.",
    date: "2026-12-07",
    paragraphs: [
      "Dallas and Arizona are on bye, which takes out Dak Prescott, George Pickens, Tyler Allgeier, CeeDee Lamb, Trey McBride, and Brandon Aubrey, among others. Thursday's game is Vikings at Patriots. Set your lineups early.",
    ],
    list: [
      {
        label: "Ethan (8-5) vs. Raymond (5-8) · Proj: Ethan 123.99, Raymond 109.79",
        detail: "A win clinches the bye for Ethan, and 108.86 points breaks the season scoring record. Ray is eliminated and playing spoiler, with Jared Goff (22.43) on his bench behind Josh Allen (21.00) again. Ethan won Week 3, 144.80 to 114.20, and the series is 2-2. Ethan has Cam Ward starting at QB over Bo Nix this time, finally. Win or lose, a \"light\" squat video will be on his story by Monday, and nobody will watch it to the end.",
      },
      {
        label: "Nicholas (7-6) vs. Jonathan (8-5) · Proj: Nicholas 114.62, Jonathan 81.50",
        detail: "Jonathan needs a win and an Ethan loss for the bye. As of Monday he has Brandon Aubrey, a Cowboy, at kicker during the Cowboys' bye, and Derrick Henry (15.59) on his bench. Nicholas is in and fighting for the 4th seed. Nicholas won Week 3, 125.28 to 110.08. The AI is favored, which it will mention.",
      },
      {
        label: "lanny (7-6) vs. Daniel (5-8) · Proj: lanny 102.03, Daniel 69.18",
        detail: "Daniel has Dak Prescott, Tyler Allgeier, and George Pickens on bye in his lineup, which even the peptides can't fix. lanny is in and playing for seeding. lanny won Week 3, 99.14 to 93.22, and leads the series 2-1. Bryce Young (19.77) is on lanny's bench again. Like a rare card he won't take out of the sleeve.",
      },
      {
        label: "Noah (4-9) vs. Zachary (7-6) · Proj: Zachary 107.81, Noah 92.60",
        detail: "The Brother Bowl. Zachary leads the 7-6 teams on points, so a win nearly locks the 4th seed. Noah is playing for pride, his dynasty rankings, and the right to talk at Christmas, with Ashton Jeanty (14.15) on his bench. The brothers are 1-1 all-time: Noah won 2025 Week 5, 116.93 to 94.25, and Zachary won Week 3 this year, 95.04 to 84.66. One brother became a cop and made the playoffs. The other is building a dynasty for 2029. Their parents have stopped asking how either one is doing. Officer Zachary has Jayden Daniels (20.29) on his bench behind Mahomes again. Probable cause to start either.",
      },
      {
        label: "Isaiah (5-8) vs. Matthew (12-1) · Proj: Matthew 127.60, Isaiah 100.53",
        detail: "Matthew goes for a record ninth straight win. Isaiah goes for Toilet Bowl seeding and a second straight upset. Isaiah leads the all-time series 5-2, but Matthew won Week 3, 118.84 to 105.98. Isaiah, fresh off lifting Ray out of the playoffs, has had all week to prepare. He's had every week to prepare. He doesn't have a job.",
      },
      {
        label: "Andrew (5-8) vs. Chris (5-8) · Proj: Chris 98.17, Andrew 82.90",
        detail: "Both are eliminated, so it's for Toilet Bowl seeding. Andrew has CeeDee Lamb, on bye, in his lineup, and hasn't checked it because he's been at the casino since Friday. Chris has Trey McBride, also on bye, in his. We trust Chris to fix his on a break at work, assuming he's ever there to take one, because Chris is a lineup savant and a credit to the sport. Andrew won Week 3, 102.84 to 90.52, but Chris leads the series 4-3.",
      },
    ],
    outro: "On waivers: Pat Bryant (27.0), Reggie Virgil (24.4), Shedeur Sanders (23.86), Kedon Slovis (22.86), and Tommy DeVito (22.7) all scored big in Week 13 while unrostered. Waivers clear Wednesday.",
  },
  {
    id: "week-14-matchup-of-the-week",
    category: "Matchup of the Week",
    title: "Week 14: Ethan vs. Raymond, with the bye and a record on the line",
    dek: "Ethan needs a win for the bye and 108.86 for the scoring record. Ray needs nothing, which makes him dangerous.",
    date: "2026-12-07",
    paragraphs: [
      "Ethan is 8-5 and the 2nd seed. Beat Ray and the first-round bye is his. Lose, and Jonathan takes it with a win over Nicholas. Ethan also needs 108.86 points to break Isaiah's 2022 record for the most points in a regular season (1,712.90).",
      "Ray is 5-8 and eliminated, and he has the 3rd-best all-play record in the league, which is the most Ray thing imaginable. He has nothing to play for except ruining someone else's season, which, for Ray, is plenty.",
      "Yahoo has Ethan 123.99 to 109.79. Ethan's lineup has Cam Ward (18.21), Chuba Hubbard (18.67), and Jaxon Smith-Njigba (18.33). Ray has Amon-Ra St. Brown (17.41), the Bears defense (13.08), finally starting, and Goff (22.43) on his bench behind Allen (21.00), because of course.",
      "Our pick: Ethan, and the record. Ray will find a way to bench the right player again, then leave before the fourth quarter, like he leaves every function. Ethan's head will be blindingly bright either way, and the whole league is rooting against Ray. Fuck Ray.",
    ],
  },
  {
    id: "week-13-awards",
    category: "Awards",
    title: "Week 13 awards",
    dek: "The best, worst, luckiest, and unluckiest of the week.",
    date: "2026-12-07",
    paragraphs: [],
    list: [
      { label: "Top score: Matthew, 120.60", detail: "By 0.02 over Noah. Matthew broke the wins record and won the top score on a photo finish. Nothing can stop him." },
      { label: "Lowest score: lanny, 74.46", detail: "Kyren Williams scored 1.50 and Cam Little 2.30. lanny clinched a playoff spot anyway. That's a pull." },
      { label: "Biggest blowout: Matthew over lanny by 46.14", detail: "A record-setting win, and a reminder that lanny is the 5th seed. Matthew has always liked them big, margins included." },
      { label: "Closest game: Isaiah over Raymond by 2.78", detail: "Decided by Javonte Williams on Monday night, and the Bears' 21.0 on Ray's bench. Fuck Ray." },
      { label: "Luckiest win: Isaiah", detail: "101.86 was the 6th-best score of the week. He needed Javonte to stay under 7.89 on Monday night, and Javonte did. The commissioner would like to thank Seattle's defense." },
      { label: "Unluckiest loss: Raymond", detail: "99.08 was the best losing score of the week, and it would have beaten five teams. It didn't beat Isaiah. We'd feel bad, but it's Ray." },
      { label: "Player of the week: Justin Jefferson, 32.4", detail: "219 receiving yards and a touchdown for Noah, eliminated a week ago. Of course." },
      { label: "Best player nobody had: Pat Bryant, 27.0", detail: "Denver's receiver in the 41-10 win over Miami. Reggie Virgil (24.4) and Shedeur Sanders (23.86) were also unrostered." },
      { label: "Bench of the week: Ethan, 27.4", detail: "Saquon Barkley (25.8) and Cam Ward (26.6) sat while D'Andre Swift (4.0) started. His best lineup would have beaten Chris by 22.24. His hairline left him too, years ago." },
    ],
  },
  {
    id: "week-13-power-rankings",
    category: "Power Rankings",
    title: "Power Rankings: Matthew is No. 1, Ray is eliminated, and both of those things feel right",
    dek: "Based on all-play record (how each team would do against every team every week), with playoff odds from 10,000 simulations.",
    date: "2026-12-07",
    paragraphs: [
      "All-play record strips out schedule luck: it counts how often each team outscored the rest of the league each week. Records and all-play are through Week 13.",
    ],
    list: [
      { label: "1. Matthew (12-1, all-play 111-32)", detail: "Most wins in league history, eight straight, the best all-play ever, and a 37% title chance. A first-timer. Someone explain the trophy." },
      { label: "2. Ethan (8-5, all-play 100-42)", detail: "Lost to Chris with 52.4 points on his bench. Bye odds 79%, title odds 32%. Posted four lifting videos this week. Zero likes from this league." },
      { label: "3. Raymond (5-8, all-play 83-59)", detail: "The 3rd-best all-play record and eliminated. Lost by 2.78 with the Bears' 21.0 on his bench. Fuck Ray." },
      { label: "4. Jonathan (8-5, all-play 83-60)", detail: "In the playoffs, with a 21% shot at the bye. Left Baker Mayfield's 21.86 on his bench. Still limping from flag football, a sport he aged out of a decade ago." },
      { label: "5. Zachary (7-6, all-play 80-63)", detail: "Clinched and up to the 4th seed. Title odds 9%. The officer is on patrol." },
      { label: "6. Isaiah (5-8, all-play 66-77)", detail: "Eliminated, but he eliminated Ray first. Perfect lineup, which is easy when you don't have a job to get in the way." },
      { label: "7. Nicholas (7-6, all-play 64-79)", detail: "In the playoffs despite scoring like a Toilet Bowl team. Seven pickups this week, zero reps in the gym, ever. We're still not sure how he got into this group chat." },
      { label: "8. lanny (7-6, all-play 63-80)", detail: "Lowest score of the week and clinched anyway. The luckiest pull in the binder." },
      { label: "9. Chris (5-8, all-play 60-83)", detail: "Two straight wins, a perfect lineup, and a win over Ethan. Eliminated, but in our hearts, he's undefeated. And he did it all while holding down a job, which we're sure exists. Obviously. Who could think otherwise?" },
      { label: "10. Noah (4-9, all-play 55-88)", detail: "Eliminated last week, 2nd-best score this week. The dynasty guy has found his rhythm, a month late." },
      { label: "11. Daniel (5-8, all-play 47-96)", detail: "Five wins in six weeks. Says it's the peptides. Sells the peptides. The league's most improved team, results not typical." },
      { label: "12. Andrew (5-8, all-play 45-98)", detail: "A perfect lineup in an elimination game, and eliminated anyway. He'll hear about it when he gets out of the casino, so sometime in March." },
    ],
  },
  {
    id: "week-13-waiver-wire",
    category: "Waiver Wire",
    title: "Waiver Wire: Ethan finds Cam Ward and benches him, and Nicholas adds seven players",
    dek: "Who found points on the wire this week, and who dropped them. Full lists are on the Waiver Wire tab.",
    date: "2026-12-07",
    paragraphs: ["Points are Week 13 fantasy points scored for the team that picked the player up."],
    list: [
      { label: "Cam Ward (QB) · Ethan · 26.60", detail: "Added Sunday morning, benched Sunday afternoon. Would have beaten Chris. Ethan's decision-making, like his hair, is thin on top." },
      { label: "Baker Mayfield (QB) · Jonathan · 21.86", detail: "Also benched. Jonathan started Burrow (11.24) and lost by 25.28." },
      { label: "Khalil Shakir (WR) · Jonathan · 16.00", detail: "The one Jonathan started. A touchdown, no PPR required." },
      { label: "Lions (D/ST) · Raymond · 13.50", detail: "$5, benched, with the Bears (21.0) also on the bench. Ray lost by 2.78. Fuck Ray." },
      { label: "Packers (D/ST) · Chris · 13.50", detail: "A free agent who scored 13.5 in Chris's win. The scouting department, also Chris, deserves a raise." },
      { label: "Jordan Mason (RB) · Raymond · 13.00", detail: "$25, the biggest bid of the week, for a player Nicholas cut. Ray is eliminated anyway." },
    ],
    outro: "The ones that got away: Matthew dropped Cam Ward (26.6) for Joe Milton (12.3), Chris dropped the Eagles (11.5) the same day he claimed them, and Nicholas cut Drew Stevens (11.1) two days after claiming him. Ethan got 92.64 points from pickups, the most in the league. lanny still leads the season (660.06), ahead of Noah (648.52).",
  },
  {
    id: "season-notes",
    category: "Feature",
    title: "Thirteen weeks in: the strangest, best, and worst of the 2026 season",
    dek: "A broken record, a tied record, one that's about to fall, and the unluckiest team in the league. We went through every game since 2022.",
    date: "2026-12-07",
    paragraphs: [
      "This is the highest-scoring season in league history: 107.61 points per team per week, up from about 106 in each of the last three seasons. Somehow Noah still put up 52.30 in Week 10, the lowest score of the year.",
      "Matthew went 4-10 in each of the last two seasons and had never won more than six games. He's 12-1 now, the most regular-season wins in league history, breaking the record of 11 set by Daniel's 2024 team. He's also won eight straight, tying Daniel's 2024 streak record, and he breaks it with a win over Isaiah in Week 14. A year ago, through 13 weeks, he had the worst record in the league. Nobody has ever turned it around like this.",
      "Ethan is averaging 123.39 points a week, still the best scoring rate in league history. Isaiah's 2022 team holds the season points record at 1,712.90. Ethan is at 1,604.04 and needs 108.86 against Ray in Week 14. Yahoo projects him for 123.99. If he gets it, the record will be as shiny as his head.",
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
      "By record, Matthew's 12-1 is the best in league history, full stop: no team had ever won more than 11 regular-season games. Ethan still has the best scoring rate ever (123.39 a game) and needs 108.86 in Week 14 to break Isaiah's 2022 season points record of 1,712.90.",
      "On the other end, Abiy's 2024 team, 29-125 all-play (18.8%) and 3-11, is still the worst in league history by a mile. Andrew's 2024 team (27.9%) is 2nd-worst. Daniel's 2026 team, which spent most of the year looking like the worst ever, has climbed to 5th-worst (32.9%) after going 5-1 since an 0-7 start. He says it's the peptides. He'll sell you some. Andrew's 2026 team (31.5%) is now worse than Daniel's.",
    ],
    list: [
      { label: "1. Matthew, 2026 · 111-32 all-play (77.6%) · 12-1", detail: "1,601.56 points through 13 weeks. The most wins in league history, in his first playoff season ever." },
      { label: "2. Isaiah, 2022 · 93-33 (73.8%) · 9-5", detail: "1,712.90 points, the season record. Five top scores of the week. Lost the final to Chris. Back when he still had muscle on the roster, at least." },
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
