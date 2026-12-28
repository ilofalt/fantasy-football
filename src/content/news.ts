// Hand-written league news, newest first. Edit this file to publish a new
// story; the News tab renders whatever is here.
//
// Last updated: Week 16 in progress, after the Sunday games (Dec 27, 2026).

export type NewsCategory =
  "Recap" | "Preview" | "Matchup of the Week" | "Awards" | "Waiver Wire" | "Power Rankings" | "Feature";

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
    id: "week-16-sunday",
    category: "Recap",
    title: "Week 16, Sunday: Chris loses by 0.14 on a field goal off the upright, and Matthew needs 11.39 from Jahmyr Gibbs",
    dek: "Nicholas finished at 88.04, lanny took 5th place from last year's champion, the Browns defense scored 22.50, and Isaiah left Braelon Allen's 22.50 on his bench.",
    date: "2026-12-27",
    paragraphs: [
      "In the semifinals, Nicholas is done at 88.04, and Matthew has 76.66 with Jahmyr Gibbs on Monday night. Gibbs needs 11.39, and Yahoo projects him for 25.97. Nicholas was projected for 119.18 this morning. Then Brock Purdy threw two interceptions and lost a fumble in Kansas City (4.64), Christian McCaffrey had 47 yards (5.20), and Brian Robinson Jr., the flex Nick picked over Quinshon Judkins on Thursday, ran for 29 yards (3.70). Garrett Wilson (21.10: 126 yards and a touchdown) and Brock Bowers (12.50) were good. Nick has spent all season offering people trades nobody would take, and on Monday he'd trade his whole roster for one Gibbs fumble. Matthew got 22.50 from the Browns defense (seven sacks, an interception, and a touchdown, in a loss) and 17.60 from Kenneth Walker III, who caught a 3-yard touchdown with four minutes left. Matthew likes them thick, and he's asking Gibbs for a thick one.",
      "Ethan leads Zachary 108.36 to 95.94, with Sam LaPorta left against Malik Nabers. Nabers has to outscore LaPorta by 12.43. Chuba Hubbard ran for 124 yards and a touchdown and fumbled twice (18.20), and Chase McLaughlin kicked 161 yards of field goals (18.10). Cam Ward threw an interception and scored 10.00, and Tre Tucker, who Ethan started over Anthony Gould, caught one pass for 8 yards (1.30). Ethan will post Hubbard's two fumbles to Instagram as a new PR. For Zachary, Tony Pollard took a direct snap in for a touchdown (18.00), and the 49ers defense had 7.00. Officer Zachary started Fernando Mendoza (11.74) with Patrick Mahomes (14.84) on his bench, and Jakobi Meyers caught a touchdown on the bench too (13.10). His brother survived the Toilet Bowl by 0.14 tonight. Zachary needs a lot more than that, and Monday night he'll be on a stakeout of LaPorta.",
      "lanny won 5th place, 114.20 to 103.18, with Jameson Williams still to play. That's last season's championship game, with the result reversed. Sean Tucker ran for 125 yards and a touchdown (20.40), Justice Hill, who replaced Bijan Robinson on Christmas, ran for 102 and a score (19.30), and Cam Little made field goals from 55, 50, and 54 (18.90). lanny is getting this one graded. Jonathan named his team \"Need a rhamondre miracle,\" and Rhamondre Stevenson scored 5.90. Derrick Henry ran for 24 yards and lost a fumble (0.90). The Panthers defense he picked up Saturday had five interceptions (19.00), and Baker Mayfield scored 14.58 on his bench. Jonathan got hurt playing flag football because he's too old for it, and Derrick Henry looked like he'd been out there with him.",
      "In the Toilet Bowl, where the loser moves on, Noah beat Chris 92.14 to 92.00. Matt Gay hit the left upright from 41 yards in the 1st quarter, and in this league a miss costs a point. Chris lost by 0.14. Parker Washington caught one pass for 4 yards (0.40), and Trevor Lawrence's interception was thrown to him. Keenan Allen (9.90) and Josh Downs (6.20) were on Chris's bench, and either one wins it. The Saints defense had three interceptions (17.50) and Ollie Gordon II scored (13.80). Chris allegedly has a job, and in Week 17 he allegedly has the last-place game. For once he has something real to complain about, and he's going to complain about it until the combine. Noah got 23.70 from Ashton Jeanty and 10.50 from the Jaguars defense, which picked off Dak Prescott twice. Justin Herbert (20.42) and Emeka Egbuka (17.90) were on his bench. The dynasty guy plays for the long term, and tonight he won by 0.14. Yahoo can still correct stats through Thursday.",
      "Daniel leads Andrew 103.68 to 101.26, and Andrew is done. Daniel still has Jake Bates on Monday night, so Andrew needs Bates to score -2.43 or worse. Daniel finally started Dak Prescott, and Dak threw three touchdowns and two interceptions (21.88). George Pickens caught two of the touchdowns (24.30), and Tyler Allgeier scored (15.50). Danny says Dak's been on his peptide stack since Christmas, and he can get you a month of it for $200. Andrew got 180 yards from Caleb Douglas (21.50), the receiver he picked up on Christmas, and then Denzel Boston (15.90), Jeremiyah Love (12.80), and Jordyn Tyson (11.10) all outscored Jaylen Warren (4.10) and CeeDee Lamb (8.20) from his bench. DK Metcalf, his $5 claim, scored 6.20 on the bench. Andrew set his lineup on autopilot, and the autopilot drove him into the last-place game.",
      "For 7th place, Isaiah finished at 98.14, and Raymond has 93.94 with Cam Skattebo and Isaiah Likely on Monday night. Ray needs 4.21 points from them, and they're projected for 21.01. Trevor Lawrence threw two touchdowns and an interception (15.14), Bhayshul Tuten ran in an 18-yarder on the first drive (13.00), and Tetairoa McMillan caught 117 yards (14.70). On Isaiah's bench, Braelon Allen ran for 105 yards and a touchdown (22.50). Isaiah built this entire website and couldn't figure out how to start Braelon Allen. Ray got two touchdowns from Audric Estime (24.20) and one from Chris Olave (14.90), and the Jets shut out the Patriots (9.00). Ray, the paper tiger, is about to beat Isaiah with two Giants. Fuck Ray.",
    ],
    outro:
      "Monday night: Giants-Lions at 6:15 PM (Mountain). Jahmyr Gibbs (Matthew), Sam LaPorta (Ethan), Malik Nabers (Zachary), Jameson Williams (lanny), Jake Bates (Daniel), and Cam Skattebo and Isaiah Likely (Ray) all play. If it holds, the Week 17 last-place game is Chris vs. Andrew, and the loser does the drunk NFL combine.",
  },
  {
    id: "week-16-saturday",
    category: "Recap",
    title: "Week 16, Saturday: Zachary cuts Ethan's lead to 1.56, and Samaje Perine scores 33.10 on Jonathan's bench",
    dek: "Tyler Warren caught a touchdown, the Vikings defense had four sacks for Ethan, Joe Burrow threw four touchdowns on 117 yards, and Andrew spent $5 of his FAAB on a receiver he then benched.",
    date: "2026-12-26",
    paragraphs: [
      "In the semifinals, Ethan leads Zachary 60.76 to 59.20. Zachary got 26.50 on Saturday: Tyler Warren caught 83 yards and a touchdown (16.30), Will Reichard had 6.50, and Jordan Addison had 3.70. He also left Antonio Williams (17.80: 103 yards and a touchdown) and Jayden Daniels (13.92) on his bench, so it could have been a lead. Ethan's only starter on Saturday was the Vikings defense: four sacks and a blocked kick, 8.50. He had benched Anthony Gould (9.14) for Tre Tucker, who plays Sunday, and Aaron Jones Sr. scored 11.00 on his bench too. Ethan still projects to win, 126.38 to 115.40, with Cam Ward, Chuba Hubbard, and Sam LaPorta left. Ethan is a 1.56-point favorite in a game that's going to come down to Sunday night, like a man who walked into the casino with nothing and is up two chips he borrowed from you.",
      "Matthew and Nicholas had nobody starting on Saturday, so it's still Matthew 28.64, Nicholas 13.20, and the projections still say Nicholas, 120.59 to 97.37. Rachaad White scored 6.10 on Matthew's bench, and Stefon Diggs scored 1.20 on Nick's. Matthew has spent the whole season looking for someone to settle down with, and on Sunday he needs Kenneth Walker III and Jahmyr Gibbs to commit.",
      "For 5th place, Jonathan leads lanny 60.68 to 24.20. Joe Burrow threw four touchdowns on 117 yards (21.48), and Tee Higgins turned three yards into a touchdown (6.80). Then there's Samaje Perine: 137 rushing yards and two touchdowns, 33.10, the best score of the day, on Jonathan's bench. Jonathan only deadlifts and has never once worked on his bench, and his bench put up 33.10 without him. He also dropped the Commanders defense for the Panthers before kickoff, and the Commanders scored 6.50. lanny had nobody playing and took Chase Brown, who didn't play, out of his lineup, which is the best move he's made all month. Yahoo also gave the Broncos defense another half point, so lanny is at 24.20. Jonathan projects to win, 117.96 to 96.89. lanny took the news with a long, quiet pull off the vape.",
      "In the Toilet Bowl, where the loser moves on, Chris leads Noah 47.40 to 43.54. Kirk Cousins threw for 231 yards with an interception and ran for a touchdown (14.84), and Justin Jefferson had 59 yards (7.90). Jonathan Taylor ran for a touchdown for Chris (14.00). Yahoo also took half a point back from DJ Moore's Christmas game (12.00 now), and Chris, who doesn't complain, would like a word with Yahoo, the league office, and his congressman. Chris projects to win, 103.65 to 88.90, which would send Noah to the last-place game. Noah's brother is in the semifinals. Noah is in a dynasty league in his head.",
      "Daniel is up on Andrew, 42.00 to 38.56. Ja'Marr Chase caught a touchdown (10.50), and T.J. Hockenson had 54 yards and a lost fumble (4.40). Danny says there's a peptide for ball security, and it's $40 a vial. Evan McPherson, the kicker Andrew picked up on Christmas, made 91 yards of field goals and five extra points (14.10). Overnight, Andrew also put $5 on DK Metcalf, dropped Cameron Dicker, and then put Metcalf on his bench. He has $70 of FAAB left, and he bets it like he plays blackjack. The projections have Andrew winning, 106.47 to 95.02, so the one sending Daniel toward last place is Andrew.",
      "For 7th place, Raymond still leads Isaiah 39.44 to 28.30. Nobody either of them started played on Saturday, and Jordan Mason scored 9.00 on Ray's bench. Isaiah projects to win, 112.00 to 102.53. Ray has taken up running, and when Isaiah's lineup kicks off on Sunday, Ray will be leaving early. Isaiah has no job and plenty of time to watch it happen. Fuck Ray.",
    ],
    outro:
      "Sunday: the early games kick off at 11:00 AM, Titans-Raiders is at 2:05 PM, 49ers-Chiefs at 2:25 PM, and Jaguars-Cowboys at 6:20 PM (Mountain). Giants-Lions is Monday at 6:15 PM, with Jahmyr Gibbs, Jameson Williams, and Cam Skattebo. Any Bengal, Colt, Commander, or Viking nobody owns is on waivers until Tuesday at 11:59 PM, so Anthony Richardson Sr. is a claim, not a pickup.",
  },
  {
    id: "week-16-christmas",
    category: "Recap",
    title: "Week 16, Christmas: Ethan opens a 19-point lead, and Pat Bryant fumbles away Denver's last chance",
    dek: "Jaxon Smith-Njigba and D'Andre Swift combined for 44.70, Josh Allen threw three touchdowns, and Matthew is ahead of Nicholas and a bigger underdog than he was on Thursday.",
    date: "2026-12-25",
    paragraphs: [
      "In the semifinals, Ethan leads Zachary 52.26 to 32.70. D'Andre Swift ran for two touchdowns (23.00) and Jaxon Smith-Njigba caught nine passes for 121 yards and a 29-yard score (21.70). Christian Watson added 7.56, and 0.36 of that was a 9-yard pass he threw. Zachary got 20.60 from Pat Bryant, who caught 131 yards and a touchdown and then lost a fumble at the Buffalo 23 with 35 seconds left and Denver down four. Officer Zachary had the suspect in custody and dropped him. James Cook III had 96 total yards (12.10). It's Ethan 126.63, Zachary 116.68 in the projections, and the glare off that lead is considerable.",
      "Matthew leads Nicholas 28.64 to 13.20, and he's a bigger underdog than he was yesterday: Nicholas 120.52, Matthew 97.52. Bo Nix threw for 311 yards but only one touchdown (18.44), and Cairo Santos never tried a field goal (3.00). Matthew has five starters left to Nicholas's eight, and he needs a lot from Kenneth Walker III on Sunday and Jahmyr Gibbs on Monday night. Nicholas had nobody playing, so he spent Christmas asking the AI whether he was having a nice time.",
      "For 5th place, Jonathan leads lanny 32.40 to 23.70. Khalil Shakir caught 103 yards and a touchdown (19.30) and Dalton Kincaid scored too (13.10). They had seven catches each, which would be 14 more points in PPR, and Jonathan has already done that math. lanny got two touchdowns and two interceptions from Jordan Love (17.70), and the Broncos defense had four sacks and still gave up 24 (6.00). Jonathan is projected to win, 115.56 to 101.70, and that's with Drake London, who is out, still in his lineup. lanny already swapped Bijan Robinson, also out, for Justice Hill. lanny pulled a Jordan Love for Christmas and it wasn't the holo.",
      "In the Toilet Bowl, where the loser moves on, Chris leads Noah 33.90 to 20.80. Blake Corum scored (14.00), and DJ Moore caught the 46-yard winner in Denver with 1:10 left (12.50, after a lost fumble). Caleb Williams was projected for 20.20 and scored 7.40, which takes a special kind of manager to stay calm about, and we are so lucky to have Chris, who has surely not complained to anyone. For Noah, AJ Barner ran in a 1-yard touchdown (7.80), Jonah Coleman had 6.70, and Tyler Bass missed from 39 (6.30). Chris is still projected to win, 102.20 to 98.86. Noah hasn't noticed. His dynasty team was off today.",
      "Daniel is ahead of Andrew 27.10 to 24.46. Emanuel Wilson ran for 113 yards (15.40), the Seahawks defense picked off Matthew Stafford twice (8.50), and Luther Burden III had 3.20. Daniel also finally benched Sam Darnold (11.22) for Dak Prescott, who plays Sunday night. He credits the peptides. The projections have Daniel by 2.06, 105.39 to 103.33. Andrew had nobody playing, but he picked up Caleb Douglas and Evan McPherson and is starting both, with Mike Evans out. Yes, that Andrew. Somebody check on the cars.",
      "For 7th place, Raymond leads Isaiah 39.44 to 28.30. Josh Allen threw three touchdowns (26.64), and Rome Odunze turned two catches and 16 yards into 8.60. Isaiah got 14.50 from Matthew Golden and 9.20 from Brandon McManus, 5.10 of it on a 51-yarder with 18 seconds left. Then there's Josh Jacobs: 16 carries, 29 yards, 4.60, with RJ Harvey (10.20) and Kyle Monangai (9.30) both on the bench. At under 200 pounds, Isaiah would have gone down on first contact too. He's still projected to win, 112.48 to 103.01. Fuck Ray.",
    ],
    outro:
      "Saturday: Bengals-Colts at 2:30 PM and Commanders-Vikings at 6:00 PM (Mountain). Joe Burrow, Tee Higgins, Ja'Marr Chase, Jonathan Taylor, Justin Jefferson, and Kirk Cousins all play, and Andrew has Evan McPherson kicking. Matthew, Nicholas, Isaiah, and Ray are off until Sunday.",
  },
  {
    id: "week-16-thursday",
    category: "Recap",
    title: "Week 16, Thursday night: Tank Bigsby flips the semifinal, and Andrew is up on somebody for once",
    dek: "The Texans won 17-13 in Philadelphia on a C.J. Stroud touchdown with 46 seconds left. Nicholas is now projected to beat the 1 seed, and Ray's kicker missed from 50 and 54.",
    date: "2026-12-24",
    paragraphs: [
      "Nicholas leads Matthew 13.20 to 7.20 after one game, and the projections have flipped: Nicholas 113.71, Matthew 101.95. On Monday Matthew was the favorite by 15. Tank Bigsby ran for 69 yards and a 19-yard touchdown (13.20). Matthew started both Nico Collins (1.80) and DeVonta Smith (5.40) out of the same game, and the two of them caught 52 yards between them. Matthew likes them thick. His receivers came in at 7.20 combined. He has Bo Nix and Cairo Santos on Christmas and Jahmyr Gibbs on Monday night to get it back. Bigsby, meanwhile, is the first thing Nick has ever acquired that anybody else would want.",
      "In the Toilet Bowl, where the loser moves on, Andrew leads Daniel 24.46 to 0.00. C.J. Stroud threw two touchdowns (15.06), the 29-yard game-winner to Marvin Harrison Jr. included, and Woody Marks ran for 68 yards (9.40). The Eagles defense scored 3.00 on Andrew's bench, so he even sat the right one. It's the first time all season Andrew has walked away from a night up money. Daniel is still projected to win, 111.21 to 102.13, and has nobody playing until Christmas, which gives him all day to sell everyone at dinner a peptide for patience.",
      "For 7th place, Raymond leads Isaiah 4.20 to 0.00. Ka'imi Fairbairn made a 42-yarder and missed from 50 (off the upright) and 54 (wide right), for 4.20. Ray has taken up running lately, and his kicker spent the night pulling up short too. Isaiah is still projected to win, 121.05 to 102.67, and he doesn't have anybody playing until Christmas morning, which is fine. He has nowhere to be.",
      "On the benches: Noah left the Texans defense (13.50: three sacks, a fumble recovery, 13 points allowed) out of his lineup and is starting the Jaguars on Sunday night. The dynasty guy is saving his best defense for 2029. Ethan's Jawhar Jordan didn't record a stat on his bench, which still got more attention than Ethan's last bench-press post.",
    ],
    outro:
      "Christmas Day: Packers-Bears at 11:00 AM, Bills-Broncos at 2:30 PM, and Rams-Seahawks at 6:15 PM (Mountain). Caleb Williams, Josh Allen, Bo Nix, Josh Jacobs, and Jaxon Smith-Njigba all play. Ethan-Zachary, Jonathan-lanny, and Noah-Chris haven't started yet.",
  },
  {
    id: "week-15-recap",
    category: "Recap",
    recapWeek: 15,
    title: "Week 15 recap: Nicholas and Zachary move on, Ray posts the week's best score in the Toilet Bowl",
    dek: "The 6 seed beat Jonathan for the third time this season, Zachary held off lanny, and Matthew and Ethan are waiting in the semifinals. In the Toilet Bowl, Daniel and Chris lost, so they move on.",
    date: "2026-12-21",
    paragraphs: [
      "Nicholas 117.88, Jonathan 105.68. Christian McCaffrey caught 113 yards and a touchdown (24.20), Brock Purdy threw three touchdowns (24.08), and Garrett Wilson (15.20) and Raheim Sanders (12.70) both scored. Nicholas left Konata Mumpfield (13.40) and Kaelon Black (10.60) on his bench and still won by 12.20, because the AI only has to be smarter than Jonathan. Jonathan started Drake London, questionable all week, and got 0.00, while Elic Ayomanor caught a touchdown on his bench (15.00), which alone would have won it. Khalil Shakir (22.00), Tee Higgins (17.60), and the Commanders defense (17.50) were good. Rhamondre Stevenson needed 27.10 on Monday night and scored 14.90. Nicholas is 3-0 against Jonathan this season, and last year's champion is done. Jonathan has had wardrobe malfunctions that were less exposed than that lineup.",
      "Zachary 121.98, lanny 114.70. Tony Pollard ran for 143 yards (18.80), Malik Nabers (17.90) and Pat Bryant (15.90) caught touchdowns, and Tommy Tremble, picked up at 5 a.m. Saturday, caught one too (13.00). lanny got 29.30 from Jordan Love and two touchdowns from Sean Tucker (23.80), and then left 60-plus points on his bench: Bryce Young threw four touchdowns (31.00) there, and Jalen Coker started and scored 2.30 while Jaylen Waddle (8.40) and Kyren Williams (12.90) sat. Travis Kelce needed 14.98 on Monday night and scored 7.70. Officer Zachary is in the semifinals, and lanny is going to have to sell some cards to cope.",
      "In the Toilet Bowl, where the loser moves on, Isaiah beat Daniel 117.54 to 113.74. Tetairoa McMillan caught 171 yards and two touchdowns (31.60) and Josh Jacobs scored 19.50. Isaiah's Sunday-morning moves, Geno Smith (13.34) for Trevor Lawrence and Brandon McManus (4.90) for Chris Boswell, were worth 18.24 points in a 3.80-point game, because both of the guys they replaced sat out. Daniel left Dak Prescott's three rushing touchdowns (31.04) on his bench and started Sam Darnold (16.74). Danny sells a peptide for everything. None of them helps you pick a quarterback.",
      "Raymond 125.94, Chris 116.34. Josh Allen threw four touchdowns (35.04), Cam Skattebo ran for 117 yards and a score (20.70), and the Jets defense scored 17.00. Ray's 125.94 was the best score of the week, 11-0 against the league, and it came in a game for the right to play for 7th place. That's Ray: he always leaves the party early, then shows up to the Toilet Bowl in a tux. Chris had the week's three-man highlight reel: Caleb Williams threw for 391 yards (33.54), Blake Corum ran for 149 (26.90), and DJ Moore caught two touchdowns (26.30). Then Jacory Croskey-Merritt scored 1.90 at flex with Harrison Wallace III (15.90) on the bench, and the Chiefs defense scored 6.50 on Monday night. Chris moves on in the Toilet Bowl, which, Chris, is a big opportunity that only a leader of your caliber could handle.",
      "On the byes: Noah scored 122.78, the 2nd-best score of the week, in a week that didn't count for him. Ashton Jeanty went for 22.00 and Kirk Cousins threw three touchdowns (21.28). He also dropped Fernando Mendoza for Justin Herbert, and Mendoza outscored Herbert 29.46 to 23.44. Ethan scored 107.66 with a lineup 0.90 from perfect, the best-set team in the league. Matthew scored 93.12: Jahmyr Gibbs was back with 29.70 and Kenneth Walker III scored 29.30 on Monday night, but Bo Nix threw three touchdowns (23.54) on the bench, added an hour after J.J. McCarthy (8.52) kicked off. Andrew scored 66.40, the lowest of the week, with CeeDee Lamb at 2.60 and Cameron Dicker at 0.00. Andrew lost to all 11 teams this week, which he's calling a hot streak.",
    ],
    outro:
      "Week 16: the semifinals are Matthew vs. Nicholas and Ethan vs. Zachary. Jonathan and lanny play for 5th, a rematch of last season's championship game. In Toilet Bowl Round 2, Noah plays Chris and Andrew plays Daniel, and the two losers meet in Week 17 for last place. The loser of that one does the drunk NFL combine. Isaiah and Ray play for 7th. Most Points Race: Ethan 1,867.74, Matthew 1,776.94, Raymond 1,688.82, Zachary 1,675.12, Jonathan 1,671.26, Isaiah 1,664.04. Your personal recap of Week 15 is waiting for you.",
  },
  {
    id: "week-16-preview",
    category: "Preview",
    title: "Week 16 preview: the semifinals, two place games, and Toilet Bowl Round 2",
    dek: "Every game, with Yahoo's projections as of Monday night. Christmas Day has three NFL games, and Thursday night has Texans-Eagles, so set your lineups early.",
    date: "2026-12-21",
    paragraphs: [
      "No NFL teams are on bye. Texans-Eagles is Thursday night (C.J. Stroud, Woody Marks, Saquon Barkley, Nico Collins, DeVonta Smith, and both defenses). Christmas Day has Packers-Bears, Bills-Broncos, and Rams-Seahawks, which covers Jordan Love, Josh Allen, Caleb Williams, James Cook III, Jaxon Smith-Njigba, Sam Darnold, Bo Nix, and a lot more. Bengals-Colts and Commanders-Vikings are Saturday, and Giants-Lions closes it out Monday night with Jahmyr Gibbs and J.J. McCarthy.",
    ],
    list: [
      {
        label: "Semifinal: 1 Matthew vs. 6 Nicholas · Proj: Matthew 117.55, Nicholas 102.48",
        detail:
          "They've played once: Matthew won 111.02 to 102.66 in Week 6. Matthew has Jahmyr Gibbs (25.56) on Monday night and Kenneth Walker III (18.86) against the 49ers. He's starting J.J. McCarthy (16.49) with Bo Nix (17.34) on the bench, so the quarterback question from Week 15 is back, and this time he has until Christmas to answer it. Nicholas has Brock Purdy (19.84) and Christian McCaffrey (17.00) at Kansas City and Brock Bowers (14.67), and he's starting Raheim Sanders (4.32) over Quinshon Judkins (7.83). The AI is very confident. Matthew is playing in his first playoff game ever, and he has never passed up a big opportunity. Settling down is another story: this playoff run is the longest Matthew has committed to anything. If Nicholas loses, expect a trade offer on Tuesday that no human being would accept.",
      },
      {
        label: "Semifinal: 2 Ethan vs. 4 Zachary · Proj: Ethan 118.62, Zachary 102.16",
        detail:
          "2-2 all-time, and Ethan won both meetings this season, 160.86 to 67.16 in Week 1 and 147.06 to 115.06 in Week 12. Ethan has Cam Ward (20.32), Jaxon Smith-Njigba (17.74) on Christmas, and Chuba Hubbard (17.35). Zachary is starting Jayden Daniels (18.79) with Patrick Mahomes (18.71) on the bench, and Tommy Tremble (5.02) at tight end over Tyler Warren (8.29). James Cook III (17.22) plays in Denver on Christmas. The Matchup of the Week has more.",
      },
      {
        label: "5th place: Jonathan vs. lanny · Proj: Jonathan 110.55, lanny 106.98",
        detail:
          "Last season this was the championship game: Jonathan won it 145.27 to 118.24. This year it's for 5th. They're 4-4 all-time and split this season. Jonathan has Joe Burrow (24.19) and Drake London (12.60) starting again, after London's 0.00. lanny is starting Jordan Love (18.90) with Bryce Young (17.53) on the bench, again, after Young outscored Love on that bench in Week 15. Somebody should tell Jonathan that 5th place doesn't pay more in PPR either. Jonathan's lineup is like Jonathan's workout, all deadlift and no bench. lanny will watch it through a cloud of mango vape.",
      },
      {
        label: "Toilet Bowl Round 2: 12 Noah vs. 8 Chris · Proj: Chris 106.36, Noah 104.86",
        detail:
          "The loser goes to the Toilet Bowl in Week 17. Noah is 2-1 against Chris and won Week 4, 124.66 to 71.34. Noah has Kirk Cousins (17.65) starting with Justin Herbert (18.39) on the bench, plus Ashton Jeanty (15.74) and Justin Jefferson (14.75). Chris has Caleb Williams (20.10) on Christmas, Jonathan Taylor (15.29), Blake Corum (14.68), and Parker Washington (14.22), and he moved Harrison Wallace III (7.06) into the flex. Chris is projected to win, which is exactly the kind of courage this league has come to expect from him. Noah is projected to lose, which he'll call a long-term investment. Whatever happens, Chris has the complaint drafted already.",
      },
      {
        label: "Toilet Bowl Round 2: 11 Andrew vs. 10 Daniel · Proj: Andrew 111.92, Daniel 102.56",
        detail:
          "Daniel leads the series 2-1, but Andrew won Week 11, 107.46 to 88.40. Andrew has C.J. Stroud (19.21) on Thursday night, plus CeeDee Lamb (16.47) and Jaylen Warren (15.79). Daniel is starting Sam Darnold (14.97) with Dak Prescott (20.47) on the bench again, a week after Dak's 31.04 sat there. Andrew probably doesn't know he's playing. Daniel probably doesn't know Dak is on his bench. One of them is going to the Toilet Bowl.",
      },
      {
        label: "7th place: Isaiah vs. Raymond · Proj: Isaiah 115.16, Raymond 113.00",
        detail:
          "Isaiah leads the series 6-3 and won both meetings this season, by 9.64 in Week 2 and 2.78 in Week 13. Isaiah is starting Geno Smith (16.88) with Trevor Lawrence (21.51) back and on the bench. Ray has Josh Allen (22.44) on Christmas, Amon-Ra St. Brown (15.16), and Jared Goff (19.92) on the bench, as usual. Ray just scored the best score of Week 15 in a game that decided nothing. This one decides 7th. Ray has taken up running lately, which mostly helps Ray leave parties faster. Fuck Ray.",
      },
    ],
    outro:
      "On waivers: Fernando Mendoza (proj 21.23), Anthony Richardson Sr. (19.53), and Spencer Rattler (19.21) are the top projected free agents, and Mendoza is the one Noah dropped last week. Evan McPherson (10.83) is the best kicker available and the Saints (9.07) the best defense. Waivers clear Wednesday. Andrew has $75 of FAAB left and Jonathan $35.",
  },
  {
    id: "week-16-matchup-of-the-week",
    category: "Matchup of the Week",
    title: "Week 16: Ethan vs. Zachary, for a spot in the final",
    dek: "Ethan has beaten Zachary twice this season, once by 93.70. Zachary is the 4 seed with a cop's patience and a brother who outscored him on a bye.",
    date: "2026-12-21",
    paragraphs: [
      "Yahoo has Ethan by 16.46: 118.62 to 102.16. Ethan has won both meetings this season, 160.86 to 67.16 in Week 1, Zachary's lowest score of the year, and 147.06 to 115.06 in Week 12. All-time it's 2-2. The model gives Ethan a 64% chance to reach the final and makes him the title favorite at 39%.",
      "Zachary's lineup has two decisions in it. He's starting Jayden Daniels (18.79) over Patrick Mahomes (18.71), basically a coin flip, and Tommy Tremble (5.02), his 5 a.m. pickup, at tight end over Tyler Warren (8.29). James Cook III (17.22) and Pat Bryant (9.65) play in Denver on Christmas. Ethan's top three are Cam Ward (20.32), Jaxon Smith-Njigba (17.74), and Chuba Hubbard (17.35), and he set the best lineup in the league in Week 15.",
      "There's also the points record. Ethan is at 1,867.74 and needs 227.17 over the last two weeks, about 113.6 a week, to pass Isaiah's 2024 record of 2,094.91. His projection this week is 118.62. Our pick: Ethan. Zachary will make it close, and he'll write Ethan up for something afterward, but the glare is just too strong. Win or lose, Ethan's celebrating at the casino afterward, on chips borrowed from friends.",
    ],
  },
  {
    id: "week-15-awards",
    category: "Awards",
    title: "Week 15 awards",
    dek: "The best, worst, luckiest, and unluckiest of the first week of the playoffs.",
    date: "2026-12-21",
    paragraphs: [],
    list: [
      {
        label: "Top score: Raymond, 125.94",
        detail:
          "11-0 against the league, in a Toilet Bowl game. The best score of the week, for 7th place at best. Fuck Ray.",
      },
      {
        label: "Lowest score: Andrew, 66.40",
        detail:
          "0-11 against the league. It was a bye, so it only cost him in the Most Points Race, where he's last. He'll hear about it after the next car show.",
      },
      {
        label: "Biggest blowout: Nicholas over Jonathan by 12.20",
        detail: "The 6 seed's third win over Jonathan this season. The AI is now 3-0 against the defending champion.",
      },
      {
        label: "Closest game: Isaiah over Daniel by 3.80",
        detail:
          "Isaiah's two Sunday-morning lineup fixes were worth 18.24. Daniel's bench had 31.04 from Dak. In the Toilet Bowl, Daniel's loss moves him on.",
      },
      {
        label: "Luckiest win: Isaiah, 117.54",
        detail:
          "The lowest winning score of the week, against a team that benched a three-touchdown quarterback. Small man, small margin.",
      },
      {
        label: "Unluckiest loss: Chris, 116.34",
        detail:
          "Caleb Williams (33.54), Blake Corum (26.90), and DJ Moore (26.30), three of the week's top seven, and a loss, because Ray posted the best score of the week. Unlucky is the only possible explanation, Chris.",
      },
      {
        label: "Player of the week: Josh Allen, 35.04",
        detail:
          "Four touchdown passes, 296 yards, and 47 rushing yards for Ray, in Buffalo's 34-28 win over the Bears. Ray traded three players for him. It finally paid off, in the Toilet Bowl.",
      },
      {
        label: "Best player nobody had: Fernando Mendoza, 29.46",
        detail:
          "Noah dropped him on Wednesday for Justin Herbert, who scored 23.44 on Noah's bench. Mendoza is the top projected free agent for Week 16, too.",
      },
      {
        label: "Bench of the week: lanny, 61.50",
        detail:
          "Bryce Young (31.00), Kyren Williams (12.90), Justice Hill (8.50), and Jaylen Waddle (8.40), in a playoff loss. A full binder, and he never opened it.",
      },
    ],
  },
  {
    id: "week-15-power-rankings",
    category: "Power Rankings",
    title: "Power Rankings: Ethan and Matthew, then Ray, who's playing for 7th",
    dek: "Based on all-play record (how each team would do against every team every week), with title odds from 10,000 simulations.",
    date: "2026-12-21",
    paragraphs: [
      "All-play record strips out schedule luck: it counts how often each team outscored the rest of the league each week. These are through Week 15, byes included. Title odds are for the four teams left. Toilet Bowl odds are the chance of losing it.",
    ],
    list: [
      {
        label: "1. Ethan (9-5, all-play 114-50-1)",
        detail:
          "The best-set lineup of Week 15, the points lead at 1,867.74, and the title favorite at 39%. Next: Zachary. Then maybe a lifting video nobody asked for.",
      },
      {
        label: "2. Matthew (12-2, all-play 114-51)",
        detail:
          "A bye week with Bo Nix on the bench, and the 1 seed's first playoff game ever on deck. Title odds 32%. He's never passed on a big opportunity. He just shows up late.",
      },
      {
        label: "3. Raymond (5-9, all-play 104-60-1)",
        detail:
          "11-0 against the league in Week 15, in the Toilet Bowl. Plays Isaiah for 7th. The 3rd-best team in the league by all-play, and it's not close to mattering. Fuck Ray.",
      },
      {
        label: "4. Zachary (8-6, all-play 96-69)",
        detail:
          "Beat lanny and plays Ethan in the semifinals. Title odds 18%. His brother outscored him on a bye. Officer Zachary has no comment.",
      },
      {
        label: "5. Jonathan (8-6, all-play 86-79)",
        detail:
          "The defending champion is out, after starting a questionable receiver who scored 0.00. Plays lanny for 5th, a rematch of last season's final.",
      },
      {
        label: "6. Isaiah (6-8, all-play 82-83)",
        detail:
          "Won his Toilet Bowl game with two Sunday-morning moves, and plays Ray for 7th. Light on his feet. Light everywhere, really.",
      },
      {
        label: "7. Nicholas (8-6, all-play 77-88)",
        detail:
          "3-0 against Jonathan, and the 6 seed is in the semifinals. Title odds 11%. The AI would like to thank the AI.",
      },
      {
        label: "8. lanny (8-6, all-play 76-89)",
        detail:
          "The most bench points in the league in a playoff loss. Plays Jonathan for 5th. Mint condition, still in the sleeve.",
      },
      {
        label: "9. Chris (6-8, all-play 70-95)",
        detail:
          "Three of the week's best players, a loss, and a trip to Round 2 of the Toilet Bowl. Toilet Bowl odds 17%, the lowest of anyone left. A champion of the Toilet Bowl, in spirit.",
      },
      {
        label: "10. Noah (4-10, all-play 68-97)",
        detail:
          "The 2nd-best score of Week 15, on a bye. Plays Chris in Toilet Bowl Round 2. Toilet Bowl odds 27%. The dynasty team is thriving, he says.",
      },
      {
        label: "11. Daniel (5-9, all-play 57-108)",
        detail:
          "Lost with Dak's 31.04 on the bench, and plays Andrew next. Toilet Bowl odds 21%. He'll be selling peptides in the parking lot.",
      },
      {
        label: "12. Andrew (5-9, all-play 45-120)",
        detail:
          "0-11 against the league in Week 15, and the favorite to lose the Toilet Bowl at 35%. Odds like that, he'd normally bet the other way.",
      },
    ],
  },
  {
    id: "week-15-waiver-wire",
    category: "Waiver Wire",
    title: "Waiver Wire: lanny's $30 back scores twice, and Noah drops the best free agent in the league",
    dek: "Who found points on the wire in Week 15, and who dropped them. Full lists are on the Waiver Wire tab.",
    date: "2026-12-21",
    paragraphs: ["Points are Week 15 fantasy points scored for the team that picked the player up."],
    list: [
      {
        label: "Sean Tucker (RB) · lanny · 23.80",
        detail:
          "$30, the biggest bid of the week, for two touchdowns in a playoff loss. lanny's bench outscored him, but it was a good pull.",
      },
      {
        label: "Justin Herbert (QB) · Noah · 23.44",
        detail:
          "A $0 claim for Fernando Mendoza, and he scored 23.44 on Noah's bench in a bye week. Mendoza scored 29.46 on waivers.",
      },
      {
        label: "Commanders (DEF) · Jonathan · 17.50",
        detail: "Added Thursday for the Falcons and scored a touchdown. Jonathan lost to Nicholas anyway.",
      },
      {
        label: "Jets (DEF) · Raymond · 17.00",
        detail:
          "A $0 claim that started and scored 17.00. The Lions defense he dropped for them scored 22.00. Fuck Ray.",
      },
      {
        label: "Harrison Wallace III (WR) · Chris · 15.90",
        detail:
          "A $0 claim who caught a touchdown on the bench while Jacory Croskey-Merritt scored 1.90 at flex. Chris has started him for Week 16, because Chris learns faster than any of us.",
      },
      {
        label: "Geno Smith (QB) · Isaiah · 13.34",
        detail: "A $0 claim who started for Trevor Lawrence, who sat out, in a 3.80-point win.",
      },
      {
        label: "Tommy Tremble (TE) · Zachary · 13.00",
        detail: "Added at 5:09 a.m. Saturday and caught a touchdown in a playoff win. A cop's hours.",
      },
      {
        label: "Raheim Sanders (RB) · Nicholas · 12.70",
        detail: "A $0 claim who ran one in, in Nicholas's playoff win over Jonathan.",
      },
    ],
    outro:
      "The ones that got away: Noah dropped Fernando Mendoza (29.46), Matthew dropped Joe Milton (23.80) on Tuesday, Ethan dropped Bo Nix (23.54), who scored on Matthew's bench, and Ray dropped the Lions (22.00). Noah had the best week on the wire, 107.52 points from pickups, in a week that didn't count.",
  },
  {
    id: "season-notes",
    category: "Feature",
    title: "Fifteen weeks in: the strangest, best, and worst of the 2026 season",
    dek: "A broken record, a tied record, one that's about to fall, and the unluckiest team in the league. We went through every game since 2022.",
    date: "2026-12-21",
    paragraphs: [
      "This was the highest-scoring regular season in league history: 107.72 points per team per week, up from about 106 in each of the last three seasons. Somehow Noah still put up 52.30 in Week 10, the lowest score of the year.",
      "Matthew went 4-10 in each of the last two seasons and had never won more than six games. He finished 12-2, the most regular-season wins in league history, breaking the record of 11 set by Daniel's 2024 team. He also won eight straight, tying Daniel's 2024 streak record, before Isaiah ended it in Week 14. A year ago, through 13 weeks, he had the worst record in the league. Now he's the 1 seed, and he plays the first playoff game of his life in Week 16, against Nicholas.",
      "Ethan is averaging 124.52 points a week, still the best scoring rate in league history. The points record counts every week through Week 17, byes included, and Isaiah's 2024 team holds it at 2,094.91. Ethan is at 1,867.74 with two weeks left, so he needs about 113.6 a week to get there. If he does, the record will be as shiny as his head.",
      "Raymond is the unluckiest team in the league. His all-play record (104-60-1) is the 3rd-best in the league, and he went 5-9 and missed the playoffs. He's winning two of his three trades, by 88 and 45 points, and losing the third to Chris by 95. Then he posted the best score of Week 15, 125.94, in the Toilet Bowl. Points, trades, everything but wins. It couldn't happen to a better guy. Fuck Ray.",
      "Isaiah is the one who knocked him out. In Week 13 Yahoo projected Ray by about 10 at kickoff, and Ray needed 7.89 from Javonte Williams on Monday night. Javonte scored 5.1, and Isaiah won by 2.78. They play again in Week 16, for 7th. At a natural sub-200 pounds, Ray is still the heaviest thing Isaiah has ever lifted.",
      "Nicholas is the luckiest: 8-6 and in the semifinals with the 7th-best all-play record. He's made 68 pickups, the most in the league, and the players he has dropped have scored 2,458.1 points elsewhere since. The AI manages a lot. It does not manage well.",
      "Daniel started 0-7, the worst start in league history, and went 5-2 after that. He's still ahead in the Charbonnet trade with Chris, by 12.8. Then he lost to Isaiah by 3.80 in the Toilet Bowl with Dak Prescott's 31.04 on his bench. He credits the peptides for the wins. He's also selling them.",
      "Chris won three straight to finish the regular season, including a perfect lineup to beat Ethan, all set from what he insists is his desk at work. Then he scored 116.34 in the Toilet Bowl and lost anyway. He'll tell you he was the real winner of the season, and honestly, who are we to argue with a genius? We're not qualified. Nobody is.",
      "Andrew made seven pickups all season. Nicholas made seven in Week 13 alone. Andrew scored 66.40 on his bye, the lowest score of Week 15, and he plays Daniel next with the best odds of anyone to lose the Toilet Bowl. He'll find out when he gets back from the car show.",
    ],
  },
];
