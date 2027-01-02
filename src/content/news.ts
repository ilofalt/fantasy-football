// Hand-written league news, newest first. Edit this file to publish a new
// story; the News tab renders whatever is here.
//
// Last updated: Week 17 in progress, after Thursday night (Jan 1, 2027).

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
  /** A GIF under the title: a GIPHY link, or a direct link to an image. */
  gif?: string;
  /** Optional closing paragraph shown after the list. */
  outro?: string;
  /** Set on a week's final recap to link to that week's personalized manager recaps. */
  recapWeek?: number;
}

export const news: NewsArticle[] = [
  {
    id: "week-17-thursday",
    category: "Recap",
    title: "Week 17, Thursday night: Andrew's kicker puts him up 18.20 to 0.00 in the Toilet Bowl, and Matthew loses two receivers",
    dek: "Evan McPherson hit from 53, 45, and 54 in the Bengals' 37-30 overtime win. Chris is still projected to win, DJ Moore and CeeDee Lamb probably won't play, and Matthew lost Carnell Tate and DeVonta Smith on the same afternoon.",
    date: "2027-01-01",
    paragraphs: [
      "In the Toilet Bowl, where the loser does the drunk NFL combine, Andrew leads Chris 18.20 to 0.00. Evan McPherson made field goals from 53, 45, and 54 yards and all four extra points in the Bengals' 37-30 overtime win over the Ravens. He also missed a 50-yarder wide right with the Bengals down four in the fourth quarter, and that one cost Andrew 6.00: the 5.00 a make pays, plus the point for missing. McPherson is done for the week, so the projection is now Chris 116.78, Andrew 112.76. Chris has nobody playing until Saturday, so he spent New Year's Day at 0.00, doing nothing, which is also what his boss sees most days.",
      "The injury report did more than the game did. Chris's DJ Moore (11.65) was ruled out Friday with a knee injury, and Andrew's CeeDee Lamb (15.37) is doubtful with a concussion. Chris's best fill-ins are Harrison Wallace III (7.99) and Keenan Allen (7.47), and Allen should get a lot more of the ball now that the 49ers have ruled out Deebo Samuel and Mike Evans. Samuel is on Chris's bench and Evans is on Andrew's, so the Toilet Bowl lost two 49ers receivers in one afternoon and Chris has the one who's left. Andrew's are DK Metcalf (8.02) and Jordyn Tyson (7.72). Allen for Moore and Metcalf for Lamb makes it Chris 112.60, Andrew 105.41. Leave Lamb in and let him sit, and Andrew is down to 97.39.",
      "So it's on Andrew. Doubtful means he probably isn't playing, and autopilot doesn't read the injury report. Andrew has taken worse odds than that at a blackjack table, but never with a beer and a 40-yard dash riding on it. Check the lineup, Andrew.",
      "The championship hasn't started, but Matthew had a bad Friday. Carnell Tate, one of his starting receivers, was ruled out with an ankle injury, and then DeVonta Smith, the receiver on his bench who would have replaced him, was ruled out with a calf injury. That leaves Nico Collins (9.46) on Monday night as the only healthy receiver on his bench, and Collins for Tate makes it Ethan 118.08, Matthew 116.48, so Ethan is ahead on paper now. Jahmyr Gibbs is also questionable for Sunday at Chicago with an ankle injury, and if he's a game-time call Matthew has a problem: his bench running backs, Emmett Johnson and Rachaad White, both play Saturday, a day before anyone knows. Matthew can't keep a receiver any better than he keeps a girlfriend. Two of them left him this week, days before the biggest night of his life.",
      "None of Ethan's starters is on the injury report. He has a healthy lineup, the lead on paper, and the season points record in reach (he needs 112.32), so for once he gets to walk into a big night without asking anyone for chips.",
    ],
    outro:
      "Saturday: Commanders-Jaguars at 2:30 PM and Chiefs-Chargers at 6:00 PM (Mountain). Jacory Croskey-Merritt, the running back Chris cut on Christmas, starts for Andrew in the first one, against Chris's Parker Washington. Chris, a patient man who has never once complained about anything, will be watching calmly. Brenton Strange (Ethan) plays in that one too, and Kenneth Walker III (Matthew) and Andrew's Chiefs defense play Saturday night.",
  },
  {
    id: "week-17-championship",
    category: "Matchup of the Week",
    title: "The Championship: Matthew vs. Ethan, and two giants fight for the title",
    dek: "Two of the tallest men in the league, 6'2\" and up, and the two best teams in it. Yahoo has it at 1.30 points.",
    date: "2026-12-28",
    gif: "https://giphy.com/gifs/ZksjHBF1LF6o3ryqO1",
    paragraphs: [
      "The 1 seed against the 2 seed, and it's as close as a title game gets: Yahoo projects Matthew 119.38, Ethan 118.08. The model likes Ethan a little more, 57% to 43%, because he's averaged more points all season. All-time Ethan leads the series 2-1, and he won the only meeting this season, 137.20 to 87.52 in Week 5. Matthew won the one before that, 149.17 to 115.07 in Week 7 of 2025.",
      "Matthew has Jahmyr Gibbs (23.77) in Chicago, Kenneth Walker III (20.19) on Saturday night against the Chargers, and the Browns defense, which just scored 22.50 in a loss. He's also changed five starters since Monday. Spencer Rattler (18.08), a $1 claim on Wednesday, is in at quarterback over Bo Nix (16.68), who scored 18.44 in the semifinal, and J.J. McCarthy got cut to make room. Juwan Johnson ($2) and Andre Szmyt ($1) are the new tight end and kicker, and Carnell Tate (12.36) and Konata Mumpfield (9.89) are starting over DeVonta Smith (10.09) and Nico Collins (9.46). Matthew went 4-10 the last two years and never made the playoffs. This is his first final, and he showed up with a quarterback he met on Wednesday.",
      "Ethan is starting Shedeur Sanders (19.15) over Cam Ward (16.90) after Ward's 10.00 in the semifinal, with Jaxon Smith-Njigba (19.08), Chuba Hubbard (16.94), and D'Andre Swift (16.84). He cut Sam LaPorta for Brenton Strange (6.19) at tight end. Christian Watson (12.69) plays Monday night, so this one could come down to the last game of the season. Ethan also needs 112.32 this week to break Isaiah's season record of 2,094.91 points, and Yahoo projects him for 118.08, just enough. A title and a record in the same week, if he gets there, and you'll hear about both on Instagram, right after the deadlift.",
      "Our pick: Ethan, by about a point, with the record on top. Matthew has the better running backs and Ethan has the better week of film. Whoever wins, the other one gets to say he lost to the only guy in the league who could look him in the eye.",
    ],
  },
  {
    id: "week-17-toilet-bowl",
    category: "Preview",
    title: "The Toilet Bowl: Chris vs. Andrew, and the loser does the drunk NFL combine",
    dek: "Both lost their way here in Week 16, Chris by 0.14. The loser finishes last, drinks a beer, and runs the combine.",
    date: "2026-12-28",
    gif: "https://giphy.com/gifs/c4t11obaChpu0",
    paragraphs: [
      "This is the one that matters. The loser finishes 12th and does the drunk NFL combine: a beer, then every event, starting with the 40. Yahoo projects Chris 116.78, Andrew 104.93, and the model gives Andrew a 62% chance of doing it. Chris leads the series 5-3. He won Week 14 this season, 89.78 to 59.76, and Andrew won Week 3, 102.84 to 91.52.",
      "Chris has Caleb Williams (20.78) against the Lions, Blake Corum (18.79), Parker Washington (13.03), Jonathan Taylor (12.58), and Trey McBride (10.52), and he's starting Ollie Gordon II (11.58) at flex. He added the Rams defense on Wednesday morning and the Steelers (8.04) that night, and he's starting the Steelers. He got here by 0.14 points, on a missed 41-yard field goal and a receiver who caught one pass for 4 yards. He'll complain about both of them, at length, all week. If anyone in this league has the drive to turn a 0.14-point loss into a title run in the Toilet Bowl, it's Chris. Visionary stuff.",
      "Andrew has C.J. Stroud (15.76) on Monday night, CeeDee Lamb (15.37), Jaylen Warren (12.70), and Jeremiyah Love (12.32), and Evan McPherson (10.37) on Thursday. He also went shopping: $20 for Jacory Croskey-Merritt (10.00), who's starting at flex, and $15 for the Chiefs defense (8.95). Chris dropped both of them last week, so he could end up running the 40 because of his own cuts. He's 62% to lose it, which, for a man who lives at the blackjack table, is a number he should understand. He has $35 of FAAB left, which is $35 more than he usually leaves the casino with.",
      "Our pick: Chris. Andrew, the 40 is 40 yards. Start training, or at least start setting a lineup.",
    ],
  },
  {
    id: "week-16-recap",
    category: "Recap",
    recapWeek: 16,
    title: "Week 16 recap: Matthew and Ethan reach the final, lanny posts a perfect lineup, and Chris loses by 0.14",
    dek: "Gibbs finished it for Matthew, Ethan held off Zachary on Monday night, and Chris and Andrew are in the Toilet Bowl. lanny took 5th with the week's top score, Ray took 7th from Isaiah.",
    date: "2026-12-28",
    paragraphs: [
      "Matthew 100.06, Nicholas 88.04. Matthew needed 11.39 from Jahmyr Gibbs on Monday night and got 23.40, with two touchdowns. The Browns defense (22.50), Bo Nix (18.44), and Kenneth Walker III (17.60) did the rest. Nicholas set a lineup 0.80 from perfect and still scored 88.04, the lowest score of the week: Brock Purdy threw two interceptions and lost a fumble (4.64), and Christian McCaffrey scored 5.20. Garrett Wilson (21.10) was the only one who showed up. The AI did everything right except pick a good team. Matthew, who had never made the playoffs before this season, is in the championship game.",
      "Ethan 111.86, Zachary 100.54. D'Andre Swift ran in two touchdowns (23.00), Jaxon Smith-Njigba caught 121 yards and one (21.70), and Chase McLaughlin kicked 161 yards of field goals (18.10). Chuba Hubbard lost two fumbles and still scored 18.20. Zachary needed Malik Nabers to outscore Sam LaPorta by 12.43 on Monday night, and he didn't. He also left 62.16 points on his bench: Antonio Williams (17.80), Patrick Mahomes (14.84), Jayden Daniels (13.92), and Jakobi Meyers (13.10) all outscored the starters they sat behind. Start Mahomes and Williams and Zachary is in the final. Instead he plays Nicholas for 3rd, and hears about it from his brother Noah, who won his game by 0.14.",
      'lanny 126.20, Jonathan 103.18. A perfect lineup, the best score of the week, 11-0 against the league, for 5th place. Sean Tucker (20.40), Justice Hill (19.30), and Cam Little (18.90) led it, and Jameson Williams added 94 yards on Monday night (12.00). Jonathan left Samaje Perine\'s 33.10, the best score of anyone in the league this week, on his bench while Derrick Henry ran for 24 yards and lost a fumble (0.90). Perine for Henry and Jonathan wins by 9.18. He named his team "Need a rhamondre miracle," and Rhamondre Stevenson scored 5.90. The defending champion finishes 6th. Like his flag football career, it ended on the bench, with something pulled.',
      "In the Toilet Bowl, where the loser moves on, Noah beat Chris 92.14 to 92.00. Matt Gay missed a 41-yarder, which costs a point, and Parker Washington caught one pass for 4 yards. Chris dropped Jacory Croskey-Merritt on Christmas for Keenan Allen. Croskey-Merritt ran for 128 yards and a touchdown (24.20) on waivers, and Allen scored 9.90 on Chris's bench. Either one in the lineup and Chris isn't in the Toilet Bowl. Chris has a lot to say about it, and for once nobody can tell him he's wrong. Noah left 57.72 on his bench and won anyway. He's calling it a rebuilding year that went perfectly.",
      "Daniel beat Andrew 103.68 to 101.26, and he did it with nobody at kicker. Jake Bates scored 4.70 on his bench. Daniel finally started Dak Prescott (21.88), and George Pickens caught two of his touchdowns (24.30). Danny's been telling everyone Dak is on the peptide stack. Andrew got 180 yards from Caleb Douglas (21.50), his Christmas pickup, and then left Denzel Boston (15.90), Jeremiyah Love (12.80), and Jordyn Tyson (11.10) on the bench behind Jaylen Warren (4.10) and CeeDee Lamb (8.20). His best lineup scores 119.76. Autopilot set that lineup, and autopilot doesn't check the bench.",
      "Raymond beat Isaiah 113.34 to 98.14 for 7th. Josh Allen threw three touchdowns (26.64), Audric Estime ran in two (24.20), and Isaiah Likely caught 96 yards and a touchdown on Monday night (17.10). Isaiah left Braelon Allen's 22.50 on his bench with Josh Jacobs (4.60) at flex. Allen for Jacobs wins it. Isaiah has no job and all day to set a lineup, and he still benched the guy. Ray finishes 7th, which for Ray is leaving early with something to show for it.",
    ],
    outro:
      "Week 17: Matthew vs. Ethan for the title, Nicholas vs. Zachary for 3rd, Noah vs. Daniel for 9th, and Chris vs. Andrew in the Toilet Bowl, where the loser finishes last and does the drunk NFL combine. lanny (5th), Jonathan (6th), Raymond (7th), and Isaiah (8th) are done, but their scores still count in the Most Points Race: Ethan 1,982.60, Matthew 1,878.00, Raymond 1,804.16, Zachary 1,779.66, Jonathan 1,779.44, Isaiah 1,763.18. Your personal recap of Week 16 is waiting for you.",
  },
  {
    id: "week-17-preview",
    category: "Preview",
    title: "Week 17 preview: the 3rd and 9th place games, the points record, and the last week of the season",
    dek: "Every game that isn't the final or the Toilet Bowl, with Yahoo's lineups and projections as of Wednesday night. Thursday has Ravens-Bengals, and Saturday has two games.",
    date: "2026-12-28",
    paragraphs: [
      "No NFL teams are on bye. Ravens-Bengals is Thursday night (Joe Burrow, Ja'Marr Chase, Derrick Henry, Zay Flowers, Evan McPherson). Saturday has Commanders-Jaguars and Chiefs-Chargers, which covers Trevor Lawrence, Kenneth Walker III, Travis Kelce, Rashee Rice, and Patrick Mahomes, on Zachary's bench. Texans-Packers closes the season Monday night with C.J. Stroud, Jordan Love, Christian Watson, Josh Jacobs, and Nico Collins.",
    ],
    list: [
      {
        label: "Championship: 1 Matthew vs. 2 Ethan · Proj: Matthew 119.38, Ethan 118.08",
        detail: "It has its own preview. Ethan also needs 112.32 for the season points record.",
      },
      {
        label: "The Toilet Bowl: Chris vs. Andrew · Proj: Chris 116.78, Andrew 104.93",
        detail: "The loser finishes last and does the drunk NFL combine. It has its own preview.",
      },
      {
        label: "3rd place: Nicholas vs. Zachary · Proj: Nicholas 115.27, Zachary 112.93",
        detail:
          "They've played once: Zachary won 121.20 to 84.42 in Week 7. Zachary is starting Fernando Mendoza (21.44) again with Patrick Mahomes (20.25) and Jayden Daniels (19.10) on his bench, a week after the bench cost him the semifinal. Nicholas has Brock Purdy (22.04) and Christian McCaffrey (20.69) at home against the Eagles, and Wednesday's $0 claims, Dylan Sampson (9.55) and the Bengals defense (8.78), are both starting. Sampson is at flex over his own Browns teammate Quinshon Judkins (10.95). Expect a trade offer to Zachary on Tuesday that no human being would accept.",
      },
      {
        label: "9th place: Noah vs. Daniel · Proj: Noah 101.83, Daniel 93.39",
        detail:
          "2-2 all-time, and they split this season. Daniel has Dak Prescott (22.25) and Ja'Marr Chase (16.42), and still nobody at kicker: Jake Bates (8.09) is on his bench and the K spot is empty. Zach Charbonnet (15.11) is on the bench too. Danny has a peptide for everything except remembering to set a kicker. Noah is starting Kirk Cousins (15.37) with Justin Herbert (16.09) on the bench, again.",
      },
      {
        label:
          "Just for fun: Isaiah vs. Jonathan, Raymond vs. lanny · Proj: Isaiah 107.76, Jonathan 104.52; Raymond 111.14, lanny 103.71",
        detail:
          "Their places are set (lanny 5th, Jonathan 6th, Raymond 7th, Isaiah 8th), so these don't count for records or the brackets, but every lineup still counts for the Most Points Race.",
      },
      {
        label: "Most Points Race: Ethan 1,982.60, Matthew 1,878.00",
        detail:
          "Ethan leads by 104.10 with a week left, so Matthew needs to outscore him by more than that in the final to take it. Ray is 3rd at 1,804.16. The season record is Isaiah's 2,094.91 from 2024, and Ethan needs 112.32 to pass it.",
      },
    ],
    outro:
      "Waivers cleared Wednesday. Andrew paid $20 for Jacory Croskey-Merritt and $15 for the Chiefs defense. Matthew got Juwan Johnson for $2 and Spencer Rattler and Andre Szmyt for $1 each, then added Konata Mumpfield as a free agent. Nicholas claimed Dylan Sampson and the Bengals defense for $0, Ethan claimed Brenton Strange for $0, and Chris added Tyrone Tracy Jr., the Rams defense, and the Steelers defense. FAAB left: Andrew $35, Jonathan $35, lanny $20, Matthew $2, and $0 for everyone else.",
  },
  {
    id: "week-16-awards",
    category: "Awards",
    title: "Week 16 awards",
    dek: "The best, worst, luckiest, and unluckiest of the semifinals week.",
    date: "2026-12-28",
    paragraphs: [],
    list: [
      {
        label: "Top score: lanny, 126.20",
        detail: "11-0 against the league, with a perfect lineup, in the game for 5th place.",
      },
      {
        label: "Lowest score: Nicholas, 88.04",
        detail:
          "0-11 against the league, in a semifinal, with a lineup only 0.80 from perfect. The AI made every right call with the wrong players.",
      },
      {
        label: "Biggest blowout: lanny over Jonathan by 23.02",
        detail: "Last season's championship game, replayed for 5th place, and reversed.",
      },
      {
        label: "Closest game: Noah over Chris by 0.14",
        detail:
          "One missed field goal, one 4-yard catch, and a running back Chris dropped on Christmas. Chris goes to the Toilet Bowl.",
      },
      {
        label: "Luckiest win: Noah, 92.14",
        detail:
          "The 3rd-lowest score of the week, a win, and out of the Toilet Bowl. He left 57.72 on his bench and won by 0.14.",
      },
      {
        label: "Unluckiest loss: Jonathan, 103.18",
        detail:
          "7-4 against the league, the 5th-best score of the week, and a loss, because lanny picked this week to set a perfect lineup. Jonathan finishes 6th.",
      },
      {
        label: "Player of the week: Samaje Perine, 33.10",
        detail:
          "137 rushing yards and two touchdowns for the Bengals on Saturday, on Jonathan's bench. The best score in the league, and it didn't count.",
      },
      {
        label: "Best player nobody had: Spencer Rattler, 24.52",
        detail:
          "Three touchdown passes for the Saints. Jacory Croskey-Merritt (24.20), who Chris dropped on Christmas, was 0.32 behind him.",
      },
      {
        label: "Bench of the week: Zachary, 62.16",
        detail:
          "Antonio Williams (17.80), Patrick Mahomes (14.84), Jayden Daniels (13.92), and Jakobi Meyers (13.10), in a semifinal loss. He had the evidence the whole time and never used it.",
      },
    ],
  },
  {
    id: "week-16-power-rankings",
    category: "Power Rankings",
    title: "Power Rankings: Ethan and Matthew, the two teams left, are still the top two",
    dek: "Based on all-play record (how each team would do against every team every week), with title and Toilet Bowl odds for Week 17.",
    date: "2026-12-28",
    paragraphs: [
      "All-play record strips out schedule luck: it counts how often each team outscored the rest of the league each week. These are through Week 16, byes included. Title odds are for the two teams left. Toilet Bowl odds are the chance of losing it.",
    ],
    list: [
      {
        label: "1. Ethan (9-5, all-play 123-52-1)",
        detail:
          "In the final, title odds 57%, and 112.32 from the points record. The best team in the league all season. The head's still the shiniest thing in it.",
      },
      {
        label: "2. Matthew (12-2, all-play 118-58)",
        detail:
          "Gibbs got him to his first final. Title odds 43%. Two years at 4-10, and now he's one win from a title.",
      },
      {
        label: "3. Raymond (5-9, all-play 114-61-1)",
        detail:
          "Took 7th from Isaiah. The 3rd-best team in the league by all-play, and he finished 7th. All the points, none of the wins.",
      },
      {
        label: "4. Zachary (8-6, all-play 101-75)",
        detail: "Lost the semifinal with 62.16 on his bench. Plays Nicholas for 3rd. Case closed, wrong suspect.",
      },
      {
        label: "5. Jonathan (8-6, all-play 93-83)",
        detail: "Finished 6th with the best player of Week 16 on his bench. The defending champion, retired.",
      },
      {
        label: "6. lanny (8-6, all-play 87-89)",
        detail: "A perfect lineup and the week's top score, for 5th place. A rare card, graded a 10, worth nothing.",
      },
      {
        label: "7. Isaiah (6-8, all-play 85-91)",
        detail: "Finished 8th with Braelon Allen on his bench. Victim weight, victim week.",
      },
      {
        label: "8. Nicholas (8-6, all-play 77-99)",
        detail:
          "The lowest score of the week, in a semifinal. Plays Zachary for 3rd. Ask the chatbot for a better team.",
      },
      {
        label: "9. Chris (6-8, all-play 70-106)",
        detail:
          "Lost by 0.14 and plays Andrew in the Toilet Bowl. Toilet Bowl odds 38%. A true leader, and the 40 is his to lose.",
      },
      {
        label: "10. Noah (4-10, all-play 70-106)",
        detail: "Survived by 0.14 and plays Daniel for 9th. The dynasty team lives.",
      },
      {
        label: "11. Daniel (5-9, all-play 66-110)",
        detail: "Out of the Toilet Bowl and into the 9th place game, with no kicker in his lineup.",
      },
      {
        label: "12. Andrew (5-9, all-play 51-125)",
        detail:
          "Plays Chris in the Toilet Bowl. Toilet Bowl odds 62%. The worst all-play record in the league. He picked up three players this week, and his bench still outscored his lineup.",
      },
    ],
  },
  {
    id: "week-16-waiver-wire",
    category: "Waiver Wire",
    title: "Waiver Wire: Andrew's Christmas pickup goes for 180 yards, and Chris's drop goes for 128",
    dek: "Who found points on the wire in Week 16, and who dropped them. Full lists are on the Waiver Wire tab.",
    date: "2026-12-28",
    paragraphs: ["Points are Week 16 fantasy points scored for the team that picked the player up."],
    list: [
      {
        label: "Caleb Douglas (WR) · Andrew · 21.50",
        detail:
          "A free agent on Christmas, then 180 yards on Saturday. Nicholas dropped him a week earlier. Andrew lost anyway.",
      },
      {
        label: "Panthers (DEF) · Jonathan · 19.00",
        detail:
          "Added Saturday for the Commanders, and had five interceptions. Jonathan lost the 5th place game anyway.",
      },
      {
        label: "Saints (DEF) · Chris · 17.50",
        detail: "A $0 claim with three interceptions, in a 0.14-point loss.",
      },
      {
        label: "Evan McPherson (K) · Andrew · 14.10",
        detail: "Picked up on Christmas, and Andrew cut Cameron Dicker the next day. McPherson outscored him by 5.80.",
      },
      {
        label: "Tank Bigsby (RB) · Nicholas · 13.20",
        detail: "Added Wednesday and ran one in. The best thing the AI did all week.",
      },
      {
        label: "Fernando Mendoza (QB) · Zachary · 11.74",
        detail:
          "$2 for the quarterback Noah dropped, and he started over Patrick Mahomes (14.84) and Jayden Daniels (13.92) in a semifinal loss.",
      },
    ],
    outro:
      "The ones that got away: Chris dropped Jacory Croskey-Merritt (24.20) on Christmas for Keenan Allen (9.90 on his bench) and lost by 0.14. Nicholas dropped Caleb Douglas (21.50), who scored for Andrew, and Chris dropped the Chiefs defense (16.00).",
  },
  {
    id: "season-notes",
    category: "Feature",
    title: "Sixteen weeks in: the strangest, best, and worst of the 2026 season",
    dek: "A broken record, one that's 112.32 points from falling, the unluckiest team in the league, and a Toilet Bowl decided by 0.14. We went through every game since 2022.",
    date: "2026-12-28",
    paragraphs: [
      "This was the highest-scoring regular season in league history: 107.72 points per team per week, up from about 106 in each of the last three seasons. Somehow Noah still put up 52.30 in Week 10, the lowest score of the year.",
      "Matthew went 4-10 in each of the last two seasons and had never won more than six games. He finished 12-2, the most regular-season wins in league history, breaking the record of 11 set by Daniel's 2024 team. He also won eight straight, tying Daniel's 2024 streak record. A year ago, through 13 weeks, he had the worst record in the league. Now he's in the championship game, his first playoff run ever, against Ethan.",
      "Ethan has 1,982.60 points through 16 weeks, 123.91 a week, still the best scoring rate in league history. The points record counts every week through Week 17, byes included, and Isaiah's 2024 team holds it at 2,094.91. Ethan needs 112.32 in the final, and Yahoo projects him for 115.67. If he gets it, it's his, and the IG post writes itself.",
      "Raymond is the unluckiest team in the league. His all-play record (114-61-1) is the 3rd-best in the league, and he went 5-9 and missed the playoffs. He's winning two of his three trades and losing the third to Chris by about 104. Then he beat Isaiah for 7th, 113.34 to 98.14, two weeks after posting the best score of Week 15 in the Toilet Bowl. Points, trades, everything but wins. It couldn't happen to a better guy. Fuck Ray.",
      "Isaiah knocked Ray out in Week 13, by 2.78, when Javonte Williams came up short on Monday night. Ray got him back in the 7th place game while Isaiah left Braelon Allen's 22.50 on his bench. Isaiah can't carry a grudge or a lineup.",
      "Nicholas is the luckiest: 8-6 and into the semifinals with the 8th-best all-play record. Then he scored 88.04 there, the lowest score of Week 16, with a lineup 0.80 from perfect. He's made 73 pickups, the most in the league, and the players he has dropped have scored more than 2,800 points for other teams. The AI manages a lot. It does not manage well.",
      "Daniel started 0-7, the worst start in league history, and went 5-2 after that, then beat Andrew to get out of the Toilet Bowl. The Charbonnet trade with Chris is down to 0.80 points in Daniel's favor. He credits the peptides for all of it. He's also selling them.",
      "Chris won three straight to finish the regular season, including a perfect lineup to beat Ethan. Then he lost his Toilet Bowl game by 0.14, on a missed 41-yard field goal, with Jacory Croskey-Merritt's 24.20 sitting on waivers, where Chris had put him on Christmas. He plays Andrew for last place. He's taken it with the quiet grace we've all come to expect from him.",
      "Andrew has made 10 pickups all season, three of them this week. Nicholas made seven in Week 13 alone. Andrew's bench outscored three of his starters in Week 16, he lost to Daniel by 2.42, and now he plays Chris in the Toilet Bowl, 62% to lose it and do the drunk NFL combine. He'll find out when he gets back from the car show, if he checks.",
    ],
  },
];
