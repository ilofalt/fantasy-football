import type { NewsArticle } from "./news";

// The recaps on League → Previous Seasons, newest first. The numbers under each one (standings, lineups,
// draft, trades) come from public/seasons/<year>.json; the ones quoted here were worked out from it.
// When a season ends: add its file and its recap here.

export interface SeasonRecap {
  year: number;
  recap: NewsArticle;
}

export const seasonRecaps: readonly SeasonRecap[] = [
  {
    year: 2025,
    recap: {
      id: "season-2025",
      category: "Recap",
      title: "2025: Jonathan wins everything",
      dek: "The title, the points race and the 1 seed. lanny pulled off the biggest fleece in league history and still finished 2nd.",
      date: "2025-12-29",
      paragraphs: [
        "Jonathan went 9-5, took the 1 seed, and then had the highest score in the league three weeks in a row. The first one, 155.93, came on his bye. He needed the next one: Noah scored 148.01 in the semifinal, the most anyone has ever scored in a loss, and Jonathan put up 162.10, with 39.25 from Puka Nacua and 31.05 from Chris Olave. In the final he beat lanny 145.27 to 118.24. Derrick Henry ran for 216 yards and four touchdowns (49.10) and Brock Purdy scored 38.67. He's the only champion who also won the points race. A catch was still worth a quarter point that year. The PPR merchant takes quarters.",
        "lanny got to the final on one trade. On Sep 16 he sent Lamar Jackson to Zachary for Drake Maye, Javonte Williams, and Brock Bowers. Maye alone scored 308.89 for him, and Lamar started nine games for Zachary and scored 144.54. Zachary had drafted Maye in the 8th round, held him for two weeks, and gave him away. Officer Zachary was present at the robbery and helped load the car.",
        "Ethan had the best team for 14 weeks: the most points (1,661.49), a 106-48 all-play record, and a 157.93 in Week 5. Then he scored 87.78 in the semifinal and lost to lanny. He beat Noah by 1.53 for 3rd, and Noah had 27.80 more on his bench. Noah hasn't stopped talking about his dynasty team since.",
        "Chris had the best team that didn't make it. He led the league in scoring five different weeks, had Josh Allen (386.12) and Christian McCaffrey (362.40), the top two scorers in anyone's lineup, and finished 7-7. He was 2nd in all-play and 3rd in regular-season points, and he watched the playoffs from home. He's mentioned it once or twice.",
        "At the bottom, Abiy lost all three Toilet Bowl games, to Chris, Matthew, and Andrew, and finished last for the second year in a row. He and Andrew ended the season with all $100 of their FAAB. Abiy made eight pickups and Andrew made 11. Zachary made 61.",
      ],
      list: [
        {
          label: "Champion: Jonathan",
          detail: "Beat lanny 145.27 to 118.24. Also won the Most Points race with 2,042.47.",
        },
        {
          label: "Last place: Abiy",
          detail: "Lost the Toilet Bowl to Andrew, 92.72 to 73.23. He scored 43.21 in Week 3, too.",
        },
        {
          label: "Most valuable player: Josh Allen, Chris",
          detail:
            "386.12 points in 16 starts, for a team that missed the playoffs. A wonderful gift from Chris to the rest of us.",
        },
        {
          label: "Best single week: Jonathan Taylor, 50.60",
          detail: "Week 10 for Noah: 244 rushing yards and three touchdowns.",
        },
        {
          label: "Best pickup: Matthew Stafford, Ethan",
          detail: "195.28 points in nine starts, none of which required Ethan to post about it. He did anyway.",
        },
        {
          label: "Worst bid: $68 on Tez Johnson, Daniel",
          detail: "The biggest waiver bid of the season, on a player he never started. That's a lot of peptides.",
        },
        {
          label: "Worst drop: Jared Goff, lanny",
          detail:
            "Cut in August for a kicker, and he scored 290.07. Chris, Zachary, and Isaiah each had him and cut him, too, before Raymond kept him.",
        },
        {
          label: "Worst early pick: Calvin Ridley, Daniel",
          detail: "A 2nd-rounder who scored 36.00 all year. No peptide for that.",
        },
        {
          label: "Worst benching: Caleb Williams, Jonathan",
          detail: "38.20 on the bench in Week 9. He won the league, so nobody's allowed to bring it up.",
        },
        {
          label: "Closest game: Isaiah over Andrew by 0.04",
          detail: "Week 3, 95.59 to 95.55. Andrew's best lineup scored 120.40. He'd have to have looked at it.",
        },
        {
          label: "Toughest loss: Raymond, 144.03",
          detail: "Week 4. Chris scored 144.46. Fuck Ray.",
        },
        {
          label: "Biggest blowout: Chris over Matthew by 97.54",
          detail:
            "Week 9, 167.17 to 69.63, still the biggest in league history. Matthew's had shorter relationships, but not many worse ones.",
        },
        {
          label: "Best lineup setter: lanny",
          detail:
            "He got 95% of the points his roster could have scored. Raymond got 86%, the worst in the league. Hard to set a lineup when you've already left.",
        },
      ],
      outro:
        "Scoring was a little different in 2025: a catch was worth 0.25 and a first down 0.25. Now a catch is worth nothing and a first down 0.5.",
    },
  },
  {
    year: 2024,
    recap: {
      id: "season-2024",
      category: "Recap",
      title: "2024: Raymond wins it. Fuck Ray",
      dek: "The league grew to 12, Zachary won a semifinal by 0.12, and Isaiah set the points record and won nothing.",
      date: "2024-12-30",
      paragraphs: [
        "Raymond went 10-4, and nobody got close to him in the playoffs. Josh Allen scored 398.04 for him, including 53.38 in Week 14, the best game anyone's player had all season. He beat Varron 130.61 to 76.78 in the semifinal and Zachary 134.73 to 69.46 in the final, where Adam Thielen, of all people, led him with 25.25. It was the first time Raymond stayed until the end of anything.",
        "Zachary got there by 0.12. He beat Daniel 117.39 to 117.27 in the semifinal with Jalen Hurts scoring 4.79. Daniel had the best record in the league at 11-3 after an eight-game winning streak, and he had Kareem Hunt's 15.90 on the bench behind Kenneth Walker III's 8.65. Then Zachary scored 69.46 in the final, with a Colts defense that got him -4.00. The officer did not have backup.",
        "Isaiah scored 2,094.91 points, still the league record, and went out in the first round. He put up 135.29, with 37.55 from Davante Adams, and Zachary scored 144.85. It was his second points title and his second year of having the best all-play record and no trophy. Unemployed people have time to set a good lineup.",
        "The trade of the year was Oct 30: Isaiah sent Bijan Robinson, Bucky Irving, and Cedric Tillman to Chris for Saquon Barkley. Barkley scored 213.85 for Isaiah. Robinson and Irving scored 288.75 for Chris, who went 5-9 anyway and then had the top score in the league in Weeks 16 and 17, with nothing to play for. He was very gracious about it, allegedly.",
        "On Sep 15 Jonathan traded Jayden Daniels and Marvin Harrison Jr. to lanny for A.J. Brown and Khalil Shakir. On Sep 16 they traded them all back. Daniels then scored 251.93 in Jonathan's lineup. lanny has made longer commitments to a pack of cards.",
        "Abiy had the worst season in league history: 3-11, 29-125 all-play, and 36.91 points in Week 6, the lowest score ever. He made five pickups all year. He lost the Toilet Bowl to Andrew, 127.33 to 87.94.",
      ],
      list: [
        { label: "Champion: Raymond", detail: "Beat Zachary 134.73 to 69.46. Fuck Ray." },
        { label: "Last place: Abiy", detail: "3-11, and 65.78 or worse twice before Halloween. We miss him." },
        {
          label: "Most points: Isaiah, 2,094.91",
          detail: "The most anyone has ever scored in a season. He finished 5th.",
        },
        {
          label: "Most valuable player: Lamar Jackson, Varron",
          detail: "422.40 points in 16 starts, the most by any player in anyone's lineup that year.",
        },
        {
          label: "Best single week: Josh Allen, 53.38",
          detail: "Week 14 for Raymond: 342 passing yards, 82 rushing yards, and six touchdowns.",
        },
        {
          label: "Best pickup: Chase Brown, Varron",
          detail:
            "Zachary drafted him in the 9th round and let him go after two weeks. He scored 217.70 for Varron. A year later Zachary did the same thing with Drake Maye.",
        },
        {
          label: "Worst drops: Sam Darnold and Chuba Hubbard, lanny",
          detail: "Cut a day apart in September. Raymond got 496.88 points from the two of them, bench included.",
        },
        {
          label: "Best late pick: Kyren Williams, Isaiah",
          detail: "A 13th-rounder who scored 269.35.",
        },
        {
          label: "Worst early pick: Christian McCaffrey, Andrew",
          detail:
            "41.05 points in four games. He'd won Andrew the title the year before, and Andrew may not have noticed the difference.",
        },
        {
          label: "Worst benching: Jerry Jeudy, Varron",
          detail: "36.00 on the bench in Week 13. Varron lost to Daniel by 39.12 and could have won.",
        },
        {
          label: "Toughest loss: Isaiah, 135.26",
          detail: "Week 13. Zachary scored 135.72.",
        },
        {
          label: "Worst lineup setter: Jonathan",
          detail:
            "He left 256.3 points on the bench, the most in the league. The bench is the one lift he does besides deadlifts.",
        },
      ],
      outro:
        "Scoring in 2024: a catch was worth 0.25 and a first down 0.25, and field goals were worth 3 to 5 points by distance.",
    },
  },
  {
    year: 2023,
    recap: {
      id: "season-2023",
      category: "Recap",
      title: "2023: Andrew wins the league at 7-7",
      dek: "The worst record ever to win a title, two benchings nobody should forget, and a quarterback trade Matthew would like back.",
      date: "2023-12-31",
      paragraphs: [
        "Andrew had the 1st pick, took Christian McCaffrey, and let him drive. McCaffrey scored 369.55 in 16 starts. Andrew made 16 pickups, finished 7-7, squeezed into the playoffs, and won three straight: 125.24 to 119.01 over Raymond with 40.45 from McCaffrey, 122.80 to 116.63 over Varron, and 132.82 to 104.80 over Jonathan in the final, with 32.20 from CeeDee Lamb. In the first of those he started Josh Jacobs, who didn't play. He won the league without checking his lineup, and he has seen no reason to start since.",
        "Jonathan won the points race with 1,970.61, had 174.23 in Week 3, and had the final sitting on his bench. His best possible lineup scored 133.44, which would have won by 0.62. The Texans defense had 21.00 and Khalil Herbert had 20.40, both on the bench.",
        "Abiy scored 50.55 in Week 3 with De'Von Achane, who was on his bench. He won anyway. In Week 16 he benched Amari Cooper for 46.00 and started Jordan Addison for 0.45, and that one he lost to Matthew, 90.60 to 67.87. Those were two of the three best games by any player all season. He got 81% of the points he could have, the worst in the league.",
        "On Nov 1 Matthew traded Mike Evans and Derek Carr to Chris for Will Levis. Evans scored 139.85 the rest of the way. Levis started twice for Matthew, scored 16.64, and was gone. Matthew's longest relationship that fall was two weeks.",
        "One trade didn't make it. On Sep 19 Isaiah and Jonathan agreed on Justin Jefferson and Dalvin Cook for Ja'Marr Chase and Bijan Robinson, and it was vetoed. lanny went 5-9 and lost the Toilet Bowl to Abiy, 120.20 to 106.18, while James Conner scored 28.05 for him. lanny would like you to know he pulled a good card that week.",
      ],
      list: [
        { label: "Champion: Andrew", detail: "7-7, the worst record of any champion. Beat Jonathan 132.82 to 104.80." },
        { label: "Last place: lanny", detail: "5-9, and lost the Toilet Bowl to Abiy by 14.02. All smoke, all vape." },
        {
          label: "Most points: Jonathan, 1,970.61",
          detail: "Led the league in four different weeks and lost the final. Always the deadlift, never the podium.",
        },
        {
          label: "Best team that didn't win: Varron",
          detail: "The best all-play record in the league, 81-45. Finished 3rd.",
        },
        {
          label: "Most valuable player: Jalen Hurts, Chris",
          detail:
            "386.97 points in 16 starts. Chris finished 8th. A generous man, giving everyone else a chance like that.",
        },
        {
          label: "Best single week: De'Von Achane, 50.55",
          detail: "Week 3 for Abiy: 203 rushing yards and four touchdowns, on the bench.",
        },
        {
          label: "Best pickups: Kyren Williams, Isaiah, and Puka Nacua, Raymond",
          detail: "Williams scored 204.85 in 10 starts and Nacua 199.50 in 14. Good for Isaiah. Fuck Ray.",
        },
        {
          label: "Best player nobody had: Gardner Minshew",
          detail: "198.41 points. Nobody drafted him or picked him up all year, a season after he won Chris the title.",
        },
        {
          label: "Best late pick: Dak Prescott, Abiy",
          detail: "An 8th-rounder who scored 310.83.",
        },
        {
          label: "Worst early pick: Nick Chubb, Matthew",
          detail: "The 3rd pick. He got hurt in Week 2 and scored 22.35.",
        },
        {
          label: "Closest game: Matthew over Chris by 0.02",
          detail:
            "Week 17, 99.15 to 99.13, for 7th place. Still the closest game in league history, and Chris has filed a complaint.",
        },
        {
          label: "Biggest blowout: Jonathan over Raymond by 85.78",
          detail: "Week 13, 155.87 to 70.09. Raymond left early.",
        },
      ],
      outro:
        "Scoring in 2023: a catch was worth 0.25 and a first down 0.25, and field goals were worth 3 to 5 points by distance.",
    },
  },
  {
    year: 2022,
    recap: {
      id: "season-2022",
      category: "Recap",
      title: "2022: Chris wins the first one",
      dek: "Isaiah had the best team in league history and picked the final for his worst week. Raymond tried to trade Josh Allen for Geno Smith, twice.",
      date: "2023-01-02",
      paragraphs: [
        "Chris went 10-4, took the 1 seed, and won the league's first title with 14 pickups. Jalen Hurts was out for the playoffs, so he won both games with Gardner Minshew: 129.10 to 112.16 over lanny, then 130.66 to 74.20 over Isaiah, with 28.30 from Christian McCaffrey and 25.70 from D'Andre Swift. It was a wonderful season by a wonderful manager, and if you ask, he'll tell you about it until you leave.",
        "Isaiah went 93-33 in all-play, still the best ever. He scored 2,058.50, had the league's top score in seven different weeks, and beat Chris 161.04 to 89.52 in Week 9. The final was his lowest score of the season. The Bills and Bengals game was called off that week, which left Joe Burrow and Tee Higgins at 0, and Justin Jefferson scored 2.00. His best possible lineup had 80.80. A champion's body of work, minus the body.",
        "Raymond agreed to trade Josh Allen away twice in three days. On Oct 26 it was a three-way deal that got him Geno Smith and Devin Duvernay. On Oct 28 it was Geno Smith and Diontae Johnson. The commissioner vetoed both, and Allen scored 386.76 for Raymond that year. He did get one through: in September he sent Rhamondre Stevenson to Chris for a kicker, and Stevenson started 12 games for the champion. Isaiah saved this man's season, and look how he repaid us in 2024. Fuck Ray.",
        "In Week 8 Matthew scored 178.92, still the most anyone has ever scored: 38.30 from Alvin Kamara, 36.60 from A.J. Brown, and 31.80 from D'Onta Foreman. The next week he scored 67.90, the lowest in the league. He couldn't commit to being good.",
        "Andrew had Patrick Mahomes, whose 413.92 was the most by any player that year, and finished last. In the Toilet Bowl, Abiy set a perfect lineup, scored 158.18, the week's best, and beat him by 72.56. Abiy made six pickups all season and saved his best work for the game to not be last.",
      ],
      list: [
        { label: "Champion: Chris", detail: "10-4, and beat Isaiah 130.66 to 74.20. Truly, an honor for all of us." },
        {
          label: "Last place: Andrew",
          detail: "6-8, with the best quarterback in the league. He won it all a year later.",
        },
        {
          label: "Most points: Isaiah, 2,058.50",
          detail: "The top score in Weeks 1, 4, 6, 7, 9, 15, and 16. Not 17.",
        },
        {
          label: "Best single week: Joe Mixon, 53.10",
          detail: "Week 9 for Raymond: 211 yards and five touchdowns.",
        },
        {
          label: "Best pickup: Justin Fields, lanny",
          detail:
            "178.62 points in seven starts, with 42.72 and 40.38 in back-to-back weeks. Chris drafted him and let him go.",
        },
        {
          label: "Worst-timed drop: Mike Evans, Isaiah",
          detail: "Cut four days before the final for a defense. Evans scored 43.70 that week, for nobody.",
        },
        {
          label: "Best late pick: Miles Sanders, Abiy",
          detail: "A 9th-rounder who scored 203.40.",
        },
        {
          label: "Worst early pick: Jonathan Taylor, Zachary",
          detail: "The 1st pick of the draft scored 132.40. Officer Zachary's first big arrest was his own season.",
        },
        {
          label: "Best bench: Tua Tagovailoa, Varron",
          detail: "40.86 on the bench in Week 2. For once it was fine: Lamar Jackson scored 42.62 in his spot.",
        },
        {
          label: "Worst use of the scoring: Jonathan",
          detail: "A catch was worth a half point, the most it's ever been here, and the PPR merchant went 5-9.",
        },
        {
          label: "Worst good season: lanny",
          detail:
            "4th in points at 6-8, made the playoffs, then lost 3rd place to Raymond 63.40 to 63.10. Neither of them deserved it.",
        },
      ],
      outro:
        "Scoring in 2022: a catch was worth 0.5, first downs were worth nothing, and field goals were worth 3 to 5 points by distance.",
    },
  },
];
