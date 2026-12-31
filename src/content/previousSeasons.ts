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
        "Jonathan went 9-5, took the 1 seed, and then had the highest score in the league three weeks in a row. The first one, 155.93, came on his bye. He needed the next one: Noah scored 148.01 in the semifinal, the most anyone has ever scored in a loss, and Jonathan put up 162.10, with 39.25 from Puka Nacua and 31.05 from Chris Olave. In the final he beat lanny 145.27 to 118.24. Derrick Henry ran for 216 yards and four touchdowns (49.10) and Brock Purdy scored 38.67. He's the only champion who also won the points race. A catch was worth a quarter point that year, so the PPR merchant finally got paid, a quarter at a time.",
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
];
