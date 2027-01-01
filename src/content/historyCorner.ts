import type { NewsArticle } from "./news";

// The History Corner tab: league history features, rendered like news stories.
// Career records (the all-time standings table) are computed from history.json.
// Draft numbers come from Yahoo's draft results and each player's season total
// (2026 is through Week 15, as each draft story says). Pickup and trade counts come from Yahoo's
// league Managers page for each season. The luck, lineup, benching, pickup and player-record stories come from
// public/seasons/*.json and the 2026 weekly files, through src/lib/seasons/stats.ts.
// The worst drops and the players nobody had come from `npm run weekly:drops`, and cuts.test.ts checks them.
//
// Last updated: Week 16 final (Dec 28, 2026): the points race, the trade margins and the pickup counts. The draft
// stories are still through Week 15.

export const historyArticles: NewsArticle[] = [
  {
    id: "best-teams-ever",
    category: "Feature",
    title: "Best and worst teams ever: Isaiah's 2022 team takes the top spot back",
    dek: "Every regular season since 2022, ranked by all-play record: how often a team outscored the rest of the league week to week.",
    date: "2026-12-24",
    paragraphs: [
      "All-play record strips out schedule luck: every week, each team gets a win for every team it outscored and a loss for every team that outscored it. Through 13 weeks, Matthew's 2026 team had the best all-play rate ever. Then Isaiah beat him by 57.34 in Week 14, Matthew scored the 3rd-lowest score of the week, and Isaiah's 2022 team took the top spot back (73.8% to Matthew's 73.4%). Isaiah knocked his own record back into first place with his own two little hands.",
      "By record, Matthew's 12-2 is still the best in league history: no team had ever won more than 11 regular-season games. Ethan's 2026 team is 3rd by all-play and is chasing Isaiah's 2024 record of 2,094.91 points through Week 17.",
      "On the other end, Abiy's 2024 team, 29-125 all-play (18.8%) and 3-11, is still the worst in league history by a mile. Andrew owns three of the six worst seasons ever, including this one (29.2%), the 3rd-worst. Daniel's 2026 team, which started 0-7, finished 8th-worst (35.1%). He says it's the peptides. He'll sell you some.",
    ],
    list: [
      {
        label: "1. Isaiah, 2022 · 93-33 all-play (73.8%) · 9-5",
        detail:
          "2,058.50 points through Week 17, 2nd-most ever. Lost the final to Chris. Back when he still had muscle on the roster, at least.",
      },
      {
        label: "2. Matthew, 2026 · 113-41 (73.4%) · 12-2",
        detail:
          "The most wins in league history, in his first playoff season ever. One bad week away from the top spot.",
      },
      {
        label: "3. Ethan, 2026 · 111-42-1 (72.4%) · 9-5",
        detail: "1,763.08 points, the most ever through 14 weeks. A team as polished as its owner's head.",
      },
      {
        label: "4. Isaiah, 2024 · 110-44 (71.4%) · 9-5",
        detail:
          "2,094.91 points through Week 17, the league record, and still no title. Isaiah has two of the top four.",
      },
      { label: "5. Ethan, 2025 · 106-48 (68.8%) · 9-5", detail: "Finished 3rd. Ethan has two of the top five, too." },
      { label: "6. Raymond, 2024 · 105-49 (68.2%) · 10-4", detail: "The champion. Fuck Ray." },
      {
        label: "Worst: Abiy, 2024 · 29-125 (18.8%) · 3-11",
        detail: "Still the worst team in league history. Scored 36.91 in one week.",
      },
      {
        label: "2nd-worst: Andrew, 2024 · 43-111 (27.9%) · 4-10",
        detail: "Probably didn't check his lineup that year either.",
      },
      {
        label: "3rd-worst: Andrew, 2026 · 45-109 (29.2%) · 5-9",
        detail: "The worst team this year, by a lot. Has the car, though.",
      },
      {
        label: "4th-worst: Abiy, 2025 · 48-106 (31.2%) · 6-8",
        detail: "Abiy has three of the seven worst, and he lost the Toilet Bowl in 2024 and 2025.",
      },
      {
        label: "8th-worst: Daniel, 2026 · 54-100 (35.1%) · 5-9",
        detail: "Started 0-7 and went 5-2 after that. Credits the peptides, sells the peptides. Results not typical.",
      },
    ],
  },
  {
    id: "record-book",
    category: "Feature",
    title: "The league record book",
    dek: "The highs, lows, streaks, and near-misses from every game since 2022.",
    date: "2026-12-24",
    paragraphs: [
      "Four seasons, four different champions: Chris (2022), Andrew (2023), Raymond (2024), and Jonathan (2025). Nobody has repeated. The Toilet Bowl has been lost by Andrew (2022), lanny (2023), and Abiy (2024 and 2025), the only manager to finish last twice. We miss him.",
      "Raymond made the playoffs in each of the first four seasons, the only manager to do it, and then missed them this year with the 3rd-best all-play record in the league. Matthew made them for the first time ever this year, and he did it as the 1 seed.",
    ],
    list: [
      {
        label: "Highest score: Matthew, 178.92",
        detail: "Week 8, 2022, against lanny. Nobody has scored more in a single week.",
      },
      {
        label: "Lowest regular-season score: Abiy, 36.91",
        detail: "Week 6, 2024. It's also the lowest score in any game, playoffs and Toilet Bowl included.",
      },
      {
        label: "Biggest blowout: Chris over Matthew by 97.54",
        detail: "Week 9, 2025: 167.17 to 69.63. Chris has never let anyone forget it, and why would he? A legend.",
      },
      {
        label: "Closest game: Matthew over Chris by 0.02",
        detail:
          "Week 17, 2023, in a consolation game: 99.15 to 99.13. The closest regular-season game is Isaiah over Andrew by 0.04 in Week 3, 2025.",
      },
      {
        label: "Highest losing score: Noah, 148.01",
        detail:
          "In a 2025 semifinal against Jonathan (162.10). The regular-season record is Ray's 145.32 from Week 14 this year, which broke Ray's own record of 144.03. Fuck Ray.",
      },
      {
        label: "Lowest winning score: Raymond, 63.40",
        detail:
          "Over lanny (63.10) in the 2022 3rd-place game. The regular-season record is Varron's 69.50 over lanny in Week 7, 2022. lanny lost both.",
      },
      {
        label: "Longest winning streak: 8",
        detail:
          "Daniel (Weeks 3–10, 2024) and Matthew (Weeks 6–13, 2026) in a single season. Raymond also won eight straight from Week 14 of 2023 into 2024.",
      },
      {
        label: "Longest losing streak: 8",
        detail:
          "Matthew (Weeks 2–9, 2024) and Daniel (Week 14 of 2025 through Week 7 of 2026). Both turned it around: Matthew went 12-2 this year, and Daniel went 5-2 after his.",
      },
      {
        label: "Most weekly high scores: Ethan, 10",
        detail: "In only three seasons. Isaiah has 9, and Raymond and Chris have 8 each.",
      },
      {
        label: "Most weekly low scores: Andrew, 11",
        detail: "Abiy has 9 and lanny has 8. Andrew is still in the lead and doesn't know it.",
      },
      {
        label: "Most points in a season: Isaiah, 2,094.91",
        detail:
          "2024, through Week 17. Ethan needs 226.17 more over the last two weeks, about 113.1 a week, to pass it.",
      },
    ],
  },
  {
    id: "luck",
    category: "Feature",
    title: "The luckiest and unluckiest managers in league history",
    dek: "Everybody blames the schedule. We checked. Raymond is right this year, which is the worst part.",
    date: "2026-12-31",
    paragraphs: [
      "Every week, a team that outscores most of the league should win and a team that doesn't should lose. Add up what each team's scores deserved over a season, compare it to its real record, and the difference is luck. This covers every regular-season game from 2022 through 2026.",
      "Raymond's 2026 season is the unluckiest ever: he won 3.5 fewer games than his scores deserved, had the 3rd-best all-play record in the league, and missed the playoffs at 5-9. It couldn't have happened to a nicer guy. Fuck Ray.",
      "For a career, nobody has had it worse than lanny, at 3.0 wins under with 7,990.46 points scored against him, the most of anyone. The luckiest are Abiy and Varron, both 4.0 wins over, and both gone. Get out while you're ahead.",
    ],
    list: [
      {
        label: "Unluckiest season: Raymond, 2026 · −3.5 wins",
        detail: "Outscored most of the league most weeks and finished 5-9.",
      },
      {
        label: "2nd: lanny, 2022 · −2.2 wins",
        detail: "4th in the league in points and 6-8. He made the playoffs anyway.",
      },
      {
        label: "3rd: Matthew, 2024 and 2025, and Chris, 2025 · −2.0 wins",
        detail:
          "Matthew went 4-10 both years. Chris had the 2nd-best all-play record of 2025 and missed the playoffs. For once, the complaint is valid.",
      },
      {
        label: "Luckiest season: Varron, 2024 · +2.5 wins",
        detail: "9-5 with a losing all-play record. He was +2.4 in 2022, too, and then he retired.",
      },
      {
        label: "Next luckiest: Daniel, 2024 · +2.0 wins",
        detail: "11-3 and the best record in the league. It went to his bloodstream.",
      },
      {
        label: "This year's luckiest: Matthew and Nicholas · +1.7 wins",
        detail:
          "Matthew was the best team anyway. Nicholas went 8-6 with a losing all-play record, which the AI will describe as a strategy.",
      },
      {
        label: "Career, luckiest first",
        detail:
          "Abiy and Varron +4.0, Daniel +3.4, Nicholas +1.7, Jonathan −0.2, Andrew −0.7, Ethan and Chris −0.9, Raymond −1.0, Isaiah −1.1, Matthew −1.6, Zachary −1.8, Noah −1.9, lanny −3.0.",
      },
    ],
  },
  {
    id: "lineup-setters",
    category: "Feature",
    title: "Who can set a lineup, and who has the most perfect ones? Andrew?",
    dek: "Every regular-season lineup since 2022, against the best one that manager could have set.",
    date: "2026-12-31",
    paragraphs: [
      "For every team and every week, we worked out the most points that roster could have scored and compared it to what the lineup did score. The league average is about 89%.",
      "Andrew has set 11 perfect lineups, the most in league history, three more than anyone else. Four of them came this year, when he went 5-9. He doesn't check his lineup, and there is now evidence that he shouldn't.",
      "Matthew's 2026 team got 93.6% of its points and never lost a regular-season game that his bench would have won. For four years his problem was commitment, and it turns out he just needed the right nine guys.",
    ],
    list: [
      {
        label: "Best season: lanny, 2025 · 94.9%",
        detail: "Left 83.18 points on the bench all year, the fewest ever.",
      },
      { label: "2nd: Matthew, 2026 · 93.6%", detail: "12-2, and zero losses he could blame on himself." },
      {
        label: "Worst season: Varron, 2022 · 80.9%",
        detail: "Left 329.42 points on the bench, the most ever, and still went 8-6. See: luck.",
      },
      { label: "2nd-worst: Abiy, 2023 · 80.9%", detail: "Left 327.39, with 50.55 of them from one man." },
      {
        label: "Worst this year: Raymond · 86.3%",
        detail: "He left 248.02 on the bench and lost four games it would have won. So maybe not all luck.",
      },
      {
        label: "Career, best first",
        detail:
          "Nicholas 91.7% (one season), Noah and Ethan 91.4%, lanny 90.7%, Chris 89.2%, Daniel 89.0%, Isaiah and Matthew 88.8%, Jonathan 88.6%, Raymond 88.1%, Andrew 87.8%, Zachary 87.7%, Abiy 86.1%, Varron 85.5%.",
      },
      {
        label: "Most losses his bench would have won: Isaiah, Jonathan, and Matthew, 14 each",
        detail: "Isaiah has nothing but time to look at his lineup. That's what makes it impressive.",
      },
      {
        label: "Most starters who scored nothing: Abiy, 24",
        detail:
          "Empty spots included. Andrew is 2nd with 19, and he's the perfect-lineup king. Nobody can explain him.",
      },
    ],
  },
  {
    id: "worst-benchings",
    category: "Feature",
    title: "The worst benchings ever: one swap would have won it",
    dek: "Games that were lost because one man was on the bench, ranked by how much better he was than the man who started.",
    date: "2026-12-31",
    paragraphs: [
      "To make this list, a manager had to lose a game that one single swap would have won. Playoff-bracket, consolation, and Toilet Bowl games count. Each game is listed once, with its worst decision.",
      "Abiy has the worst one ever and two of the top four. Jonathan joined the list in Week 16 this year, when he started Derrick Henry (0.90) and sat Samaje Perine (33.10).",
    ],
    list: [
      {
        label: "1. Abiy, Week 16, 2023 · 45.55",
        detail: "Sat Amari Cooper (46.00), started Jordan Addison (0.45). Lost to Matthew, 90.60 to 67.87.",
      },
      {
        label: "2. Zachary, Week 16, 2022 · 32.80",
        detail: "Sat Cam Akers (33.70), started DeAndre Hopkins (0.90). Lost to Varron, 106.20 to 78.60. Case closed.",
      },
      {
        label: "3. Jonathan, Week 16, 2026 · 32.20",
        detail:
          "Sat Samaje Perine (33.10), started Derrick Henry (0.90). Lost to lanny, 126.20 to 103.18. Henry won him a title a year ago, so it's hard to be mad.",
      },
      {
        label: "4. Abiy, Week 2, 2023 · 29.90",
        detail: "Sat Brian Robinson Jr. (29.90), started Austin Ekeler, who scored 0. Lost to Zachary, 93.45 to 81.50.",
      },
      {
        label: "5. Isaiah, Week 5, 2023 · 28.20",
        detail: "Sat Zack Moss (34.00), started Brian Robinson Jr. (5.80). Lost to Zachary, 101.26 to 90.08.",
      },
      {
        label: "6. Chris, Week 7, 2023 · 26.60",
        detail:
          "Sat D'Onta Foreman (33.00), started Hollywood Brown (6.40). Lost to Matthew, 103.60 to 81.86. A rare gift from a giving man.",
      },
      {
        label: "7. Matthew, Week 11, 2025 · 25.75",
        detail: "Sat Tetairoa McMillan (28.75), started Parker Washington (3.00). Lost to Daniel by 3.33.",
      },
      {
        label: "8. Varron, Week 14, 2022 · 23.50",
        detail: "Sat Jerry Jeudy (29.30), started CeeDee Lamb (5.80). Lost to Zachary by 4.06.",
      },
      {
        label: "9. Raymond, Week 1, 2026 · 22.82",
        detail:
          "Sat Caleb Williams (39.26), started Jared Goff (16.44). Lost to Matthew, 135.52 to 118.34. It set the tone. Fuck Ray.",
      },
    ],
  },
  {
    id: "best-pickups-ever",
    category: "Feature",
    title: "The best pickups ever, and who let them go",
    dek: "Free agents and waiver claims since 2022, ranked by what they scored as starters.",
    date: "2026-12-31",
    paragraphs: [
      "A pickup counts if the manager didn't draft the player or trade for him. The points are only the ones he scored as a starter for that manager, through Week 16 for 2026.",
      "Behind most of these is somebody who already had the guy. Raymond gave up on Ezekiel Elliott after one week to get Darrell Henderson. Zachary signed Matthew Stafford for $3 and cut him the same day. Matthew had both Stafford and Tony Pollard and dropped both, because things were getting serious.",
    ],
    list: [
      {
        label: "1. C.J. Stroud · Andrew, 2026 · 224.78",
        detail:
          "A free agent on Oct 8, for $0. The best pickup in league history belongs to the manager who made the fewest this year.",
      },
      {
        label: "2. Chase Brown · Varron, 2024 · 217.70",
        detail: "Zachary drafted and dropped him, and Raymond had him for two days. Varron got him for free on Sep 29.",
      },
      {
        label: "3. Kyren Williams · Isaiah, 2023 · 204.85",
        detail:
          "Claimed after Week 1 for a kicker, in only 10 starts. Isaiah drafted him the next year and he scored 269.35.",
      },
      {
        label: "4. Puka Nacua · Raymond, 2023 · 199.50",
        detail: "Claimed the same morning as Williams. Raymond dropped Geno Smith to do it, a man he loves. Fuck Ray.",
      },
      {
        label: "5. Matthew Stafford · Ethan, 2025 · 195.28",
        detail: "Zachary and Matthew both had him in October and let him go. Ethan got nine starts out of him.",
      },
      {
        label: "6. Justin Fields · lanny, 2022 · 178.62",
        detail: "Chris dropped him on Oct 12. lanny got him on Nov 3, and he scored 42.72 that week.",
      },
      {
        label: "7. Rico Dowdle · Jonathan, 2025 · 178.45",
        detail: "A $25 bid, and money well spent: he started 12 games for the champion.",
      },
      {
        label: "8. Ezekiel Elliott · Andrew, 2022 · 170.90",
        detail: "Raymond drafted him in the 4th round and dropped him after one week for Darrell Henderson.",
      },
      {
        label: "9. Chuba Hubbard · Raymond, 2024 · 168.60",
        detail: "lanny drafted him in the 9th round and dropped him for Demarcus Robinson. Ray won the title.",
      },
      {
        label: "10. Tony Pollard · Varron, 2022 · 161.90",
        detail: "Matthew drafted him and dropped him, and then Jonathan picked him up and dropped him twice.",
      },
    ],
  },
  {
    id: "worst-drops-ever",
    category: "Feature",
    title: "The worst drops ever, and Jared Goff is three of the top four",
    dek: "Every drop since 2022, ranked by what the player went on to score.",
    date: "2026-12-31",
    paragraphs: [
      "A drop is charged with everything the player scored the rest of the season, on anyone's roster or nobody's, until the same manager got him back. That's through Week 17, or Week 16 for 2026. A free agent dropped the same day he was added doesn't count, because everyone's allowed to panic.",
      "On Sep 14, 2024, lanny cut Chuba Hubbard for Demarcus Robinson. The next day he cut Sam Darnold for Jahan Dotson. Raymond had both of them within a week, got 496.88 points out of them, bench included, and won the league. lanny folded two winning hands in one weekend and slid the chips across the table himself. Fuck Ray.",
      "Somebody cut Jared Goff in four straight seasons: Raymond and Jonathan in 2022, Chris in 2023, Jonathan again in 2024, and lanny, Chris, Zachary, and Isaiah in 2025. This year Raymond drafted him in the 13th round and has kept him ever since. It's the longest Raymond has ever stayed anywhere.",
      "Add up everything every dropped player went on to score, and Matthew has given away the most: about 11,000 points from 235 drops. He isn't a manager, he's a phase. Isaiah is 2nd, with about 9,800. Then there's pace. Andrew has made 73 drops in five seasons. Nicholas has made 73 in one, and the 3,038.62 points they've scored are already the most anyone has given away in a year.",
    ],
    list: [
      {
        label: "1. Sam Darnold · lanny, 2024 · 301.95",
        detail:
          "Signed on a Wednesday and cut that Sunday for Jahan Dotson, who scored 1.10. Raymond got 280.53 from Darnold and started him once.",
      },
      {
        label: "2. Jared Goff · lanny, 2025 · 290.07",
        detail: "Drafted in the 11th round and cut in August for a kicker. Four more managers had him after that.",
      },
      {
        label: "3. Jared Goff · Jonathan, 2024 · 287.50",
        detail:
          "Cut for Elijah Higgins, a tight end who gave him 8.40. Matthew got 260.82 from Goff, with 41.31 in Week 15.",
      },
      {
        label: "4. Jared Goff · Chris, 2023 · 281.55",
        detail:
          "Cut the day before the season for Deon Jackson, who scored 0.30. History will judge it kindly, says Chris.",
      },
      {
        label: "5. Bo Nix · Raymond, 2025 · 279.97",
        detail: "Cut after two weeks for Jordan Love. Then Noah cut him, Chris cut him, and Noah cut him again.",
      },
      {
        label: "6. Jordan Love · Noah, 2026 · 263.22",
        detail:
          "Cut for Emanuel Wilson, and lanny has 223.86 from him since. Noah cut him in 2025, too, for a receiver who never left his IR spot, and that one cost 244.64. This is the dynasty we keep hearing about.",
      },
      {
        label: "7. Matthew Stafford · Zachary, 2025 · 257.56",
        detail:
          "Claimed for $3 and released the same day for Kyler Murray, who started one game for him. Ethan got 195.28 from Stafford.",
      },
      {
        label: "Worst drop of a running back: Chase Brown · Zachary, 2024 · 226.10",
        detail:
          "Drafted in the 9th round and cut after two weeks for Ty Chandler, who scored 7.90 on Zachary's bench. Varron got 217.70 from Brown.",
      },
      {
        label: "2nd: Chuba Hubbard · lanny, 2024 · 225.70",
        detail: "Raymond got 216.35 of it, including 31.50 in Week 16.",
      },
      {
        label: "3rd: Tony Pollard · Matthew, 2022 · 224.20",
        detail: "Cut after one week for Taysom Hill. Varron ended up with 173.80 of it.",
      },
      {
        label: "Most points given away: Matthew, about 11,000",
        detail: "Then Isaiah (about 9,800), Jonathan (9,500), Raymond (9,000), and Chris (8,400).",
      },
    ],
  },
  {
    id: "best-players-nobody-had",
    category: "Feature",
    title: "The best players nobody had",
    dek: "The best seasons and the best weeks since 2022 that didn't count for anyone.",
    date: "2026-12-31",
    paragraphs: [
      "The best week anyone has ever had on nobody's team belongs to Mike Evans, and Isaiah made it possible. On Dec 28, 2022, four days before the final, he dropped Evans for the Jaguars defense. In the final, Evans scored 43.70. Isaiah started Justin Jefferson, who scored 2.00, and Tee Higgins, whose game was called off, and lost to Chris 130.66 to 74.20. The Jaguars spent the day on his bench.",
      "It wouldn't have saved him. Put Evans in Higgins's spot and Isaiah still loses, 130.66 to 117.90. He's had plenty of free time to check.",
      "The best season is Gardner Minshew's in 2023: 198.41 points, never drafted, never picked up. Chris had signed him the December before and won the 2022 title with him at quarterback. Then he let him go without so much as a thank-you, which isn't like Chris at all.",
    ],
    list: [
      {
        label: "1. Gardner Minshew · 2023 · 198.41",
        detail: "The best season nobody had. The eight best are all quarterbacks.",
      },
      {
        label: "2. Geno Smith · 2025 · 194.15",
        detail: "Not even Raymond had him, and Raymond once agreed to trade Josh Allen for him. Twice.",
      },
      {
        label: "3. Desmond Ridder · 2023 · 175.25",
        detail: "He scored 26.88 in Week 14. To be fair, you'd have had to watch the Falcons.",
      },
      {
        label: "4. Jacoby Brissett · 2022 · 174.62",
        detail: "Nearly all of it in the 11 games before the Browns gave his job to Deshaun Watson.",
      },
      {
        label: "5. Davis Mills · 2022 · 172.00",
        detail: "The Texans won three games that year, so nobody checked.",
      },
      {
        label: "Best who wasn't a quarterback or a kicker: Mack Hollins · 2022 · 123.16",
        detail: "He had 25.96 of it in Week 3.",
      },
      {
        label: "Best week: Mike Evans · Week 17, 2022 · 43.70",
        detail: "Four days after Isaiah dropped him.",
      },
      {
        label: "2nd: Tre Tucker · Week 3, 2025 · 36.65",
        detail: "Ethan paid $10 for him that Wednesday and got 20.55 over the next three weeks.",
      },
      {
        label: "3rd: Justin Herbert · Week 14, 2026 · 36.58",
        detail: "Andrew drafted him and cut him in November. Noah claimed him a few days later, for $0.",
      },
      {
        label: "4th: Jameis Winston · Week 13, 2024 · 36.23",
        detail: "lanny claimed him two days later, got 20.92 in two starts, and cut him.",
      },
      {
        label: "5th: Daniel Jones · Week 17, 2022 · 36.18",
        detail:
          "Raymond had cut him 10 days earlier. Then Josh Allen's game was called off, Raymond got a 0 from his quarterback, and he won 3rd place anyway, 63.40 to 63.10.",
      },
    ],
  },
  {
    id: "player-record-book",
    category: "Feature",
    title: "The player record book",
    dek: "The best week and the best season at every position since 2022.",
    date: "2026-12-31",
    paragraphs: [
      "The weeks count anyone on a roster, bench included. The seasons are points as one manager's starter, through Week 16 for 2026. Scoring has changed over the years: a catch was worth a half point in 2022, a quarter point from 2023 through 2025, and nothing now.",
      "Matthew's Jahmyr Gibbs has 402.50 with a week left, already the most by any running back and 3rd among all players. He needs 19.91 in the championship to pass Lamar Jackson's 422.40 for Varron in 2024, the most anyone has ever scored. Ethan's Jaxon Smith-Njigba already has the receiver record at 314.96. They play each other for the title this week.",
    ],
    list: [
      {
        label: "Best week, any position: Josh Allen, 53.38",
        detail: "Raymond, Week 14, 2024. Joe Mixon's 53.10 in Week 9, 2022, was Raymond's, too. Fuck Ray twice.",
      },
      {
        label: "Quarterback",
        detail: "Week: Josh Allen, 53.38 (Raymond, 2024). Season: Lamar Jackson, 422.40 (Varron, 2024).",
      },
      {
        label: "Running back",
        detail: "Week: Joe Mixon, 53.10 (Raymond, 2022). Season: Jahmyr Gibbs, 402.50 and counting (Matthew, 2026).",
      },
      {
        label: "Wide receiver",
        detail:
          "Week: Ja'Marr Chase, 49.90 (Daniel, 2024). Season: Jaxon Smith-Njigba, 314.96 and counting (Ethan, 2026).",
      },
      {
        label: "Tight end",
        detail: "Week: Kyle Pitts, 39.35 (Jonathan, 2025). Season: Travis Kelce, 254.50 (lanny, 2022).",
      },
      {
        label: "Kicker",
        detail: "Week: Jason Myers, 26.30 (Jonathan, 2025). Season: Brandon Aubrey, 191.05 (Andrew, 2025).",
      },
      {
        label: "Defense",
        detail: "Week: Cowboys, 37.00 (Varron, 2023). Season: Seahawks, 211.00 (Daniel, 2025).",
      },
      {
        label: "Worst start ever: Commanders defense, −7.00",
        detail: "Andrew, Week 10, 2025. An empty spot would have been a touchdown better.",
      },
      {
        label: "Beat his projection by the most: Joe Mixon, +37.9",
        detail: "That same Week 9 in 2022: 211 yards and five touchdowns.",
      },
      {
        label: "Best bench ever: Jonathan, 109.09",
        detail: "Week 2, 2023. His starters scored 121.00, and he won by 2.32.",
      },
    ],
    outro: "Every player's game log from 2022 through 2025 is under League → Previous Seasons → Players.",
  },
  {
    id: "champions-and-points-kings",
    category: "Feature",
    title: "Champions and points kings, every season",
    dek: "Who won the league, and who scored the most points through Week 17 and got his dues back.",
    date: "2026-12-24",
    paragraphs: [
      "The points title counts every week from Week 1 through Week 17, byes included, and pays back the winner's dues. Bye-week scores come from Yahoo's matchup pages, since they aren't games.",
      "In four seasons, the points king has won the title once: Jonathan in 2025. Isaiah has the two highest-scoring seasons in league history and zero championships. Big numbers, small trophy case, like everything else about him. Jonathan and Isaiah each have two points titles; nobody has won two championships.",
    ],
    list: [
      {
        label: "2022 · Champion: Chris · Points: Isaiah, 2,058.50",
        detail:
          "Isaiah outscored everybody, then lost the final to Chris. Congratulations to Chris, a true gentleman and an inspiration to us all. Raymond was 2nd in points (1,888.36).",
      },
      {
        label: "2023 · Champion: Andrew · Points: Jonathan, 1,970.61",
        detail:
          "Jonathan won the points title on the strength of his playoff bye (117.35). Varron (1,938.03) and Andrew (1,918.68) were next. Andrew won it all, and to this day nobody is sure he set a lineup.",
      },
      {
        label: "2024 · Champion: Raymond · Points: Isaiah, 2,094.91",
        detail: "The league record. Raymond was 2nd (2,057.09) and won the title anyway. Fuck Ray.",
      },
      {
        label: "2025 · Champion: Jonathan · Points: Jonathan, 2,042.47",
        detail:
          "The only double in league history: title and dues back. Noah was 2nd in points (2,018.29). PPR merchant in a non-PPR league, and he still won everything.",
      },
      {
        label: "2026 · In progress",
        detail:
          "Ethan leads the points race with 1,982.60 through Week 16, 104.10 ahead of Matthew, and they play each other for the title in Week 17: Matthew in his first playoffs ever, Ethan needing 112.32 to break Isaiah's 2024 record.",
      },
    ],
  },
  {
    id: "best-and-worst-drafts",
    category: "Feature",
    title: "Is Noah's 2026 draft the worst ever? Close, but no",
    dek: "Every draft since 2022, graded by how many points the first 14 picks scored, compared to that season's league average.",
    date: "2026-12-24",
    paragraphs: [
      "We added up the points every team's first 14 draft picks scored that season, no matter who ended up rostering them, and compared each class to the league average for that year. That way a 10-team year and a 12-team year can be compared, and so can a full season and this one (2026 is through Week 15).",
      "Noah's 2026 class has scored 1,516.68 points, 85.1% of the league average. That's the worst in the league this year, and after Week 15 it slipped under Jonathan's 2022 class to become the 5th-worst draft in league history. The worst ever is still lanny's 2023 class, at 80.8%.",
      "The twist: the best draft in league history is also Noah's. His 2025 class scored 128.4% of the league average. One year later, he drafted like he was picking for his dynasty team. Which he probably was.",
    ],
    list: [
      {
        label: "1. Noah, 2025 · 2,726.87 points (128.4% of the league average)",
        detail:
          "Jonathan Taylor in round 2 (352.55), Dak Prescott in round 7 (327.53), and Jordan Love in round 14 (244.64). The best draft in league history, by the same man who drafted the worst one this year. He finished 4th.",
      },
      {
        label: "2. Zachary, 2024 · 2,749.65 points (125.8% of the league average)",
        detail:
          "Justin Jefferson, James Cook, and Jalen Hurts with his first three picks, and all three cleared 255. He finished 2nd.",
      },
      {
        label: "3. Chris, 2022 · 2,793.48 points (122.9% of the league average)",
        detail:
          "Jalen Hurts in round 6 (384.04) and Justin Fields in round 12 (306.98). Chris won the title. A genius then, a genius now.",
      },
      {
        label: "4. Varron, 2023 · 2,698.73 points (119.4% of the league average)",
        detail:
          "Lamar Jackson (350.22) and Tyreek Hill (308.4) with his first two picks, and Tua Tagovailoa in round 13. He finished 3rd.",
      },
      {
        label: "5. Jonathan, 2024 · 2,543.84 points (116.4% of the league average)",
        detail:
          "Jared Goff in round 10 (338.21) and Jayden Daniels in round 11 (378.57). Then he finished 9th, which takes real talent.",
      },
      {
        label: "6. Ethan, 2026 · 2,047.64 points (114.9% of the league average)",
        detail:
          "Chuba Hubbard in round 7 (334.5) and Jaxon Smith-Njigba in round 1 (293.26). Through Week 15, the best draft this season, which explains the bye and the shine.",
      },
      {
        label: "Worst 1. lanny, 2023 · 1,824.74 points (80.8% of average)",
        detail:
          "A.J. Brown was fine, Trevor Lawrence (round 10) was great, and almost everything else wasn't: J.K. Dobbins (round 4, 10.45), Dalvin Cook (round 9, 32.2), and Dawson Knox (round 15). lanny finished last. He bought a lot of booster packs that winter.",
      },
      {
        label: "Worst 2. Isaiah, 2023 · 1,836.63 points (81.3% of average)",
        detail:
          "Justin Jefferson in round 2 got hurt (163.95), Cam Akers in round 5 scored 41.95, and Skyy Moore in round 12 scored 41.45. Isaiah finished 6th anyway, punching above his weight as usual.",
      },
      {
        label: "Worst 3. Abiy, 2024 · 1,821.51 points (83.3% of average)",
        detail:
          "Brandon Aiyuk in round 3 (48.4) and Travis Etienne in round 2 (111.95). Abiy finished 3-11, the worst team in league history. It started here.",
      },
      {
        label: "Worst 4. Daniel, 2025 · 1,799.4 points (84.7% of average)",
        detail:
          "Calvin Ridley in round 2 (37.8) and Austin Ekeler in round 10 (10.6). Sam Darnold in round 8 (251.92) saved some face. He finished 6th, before the peptides.",
      },
      {
        label: "Worst 5. Noah, 2026 · 1,516.68 points (85.1% of average)",
        detail:
          "Justin Jefferson in round 1 (159.3), Emeka Egbuka in round 3 (88.4), Jadarian Price in round 6 (46.72), and Brian Thomas Jr. in round 8 (41.6). The worst draft in the league this year, through Week 15. Drake Maye (203.2) is the best thing in it, and Maye's on IR now.",
      },
      {
        label: "Worst 6. Jonathan, 2022 · 1,937.78 points (85.3% of average)",
        detail:
          "Javonte Williams in round 3 (34.0) and Allen Robinson in round 8 (68.4). Austin Ekeler in round 1 (319.2) carried the whole class. He finished 7th.",
      },
    ],
    outro:
      "Points are each player's full-season Yahoo total, so 2022 through 2025 count the whole NFL season and 2026 counts Weeks 1 through 15. Only the first 14 rounds count, since some years had 15.",
  },
  {
    id: "biggest-draft-steals",
    category: "Feature",
    title: "The biggest draft steals in league history",
    dek: "The picks that finished furthest above where they were drafted.",
    date: "2026-12-24",
    paragraphs: [
      "For every draft since 2022, we ranked all the drafted players by points that season and compared each one's finish to the pick he was taken with. Pick 166 finishing 7th is 159 spots of profit.",
      "Late-round quarterbacks own this list. Jordan Love shows up twice, for two different managers, and Jared Goff shows up twice too, both times as a 13th- or 14th-round pick. Raymond drafted Goff this year, then left him on his bench for most of it, which is its own kind of achievement. Fuck Ray.",
    ],
    list: [
      {
        label: "1. Jordan Love · lanny, 2026",
        detail:
          "Drafted with pick 166 (round 14), finished 7th among all 168 drafted players with 299.28 points. 159 spots better than where he was taken.",
      },
      {
        label: "2. Matthew Stafford · Ethan, 2024",
        detail:
          "Drafted with pick 180 (round 15), finished 34th among all 180 drafted players with 225.08 points. 146 spots better than where he was taken.",
      },
      {
        label: "3. Jared Goff · Raymond, 2026",
        detail:
          "Drafted with pick 153 (round 13), finished 11th among all 168 drafted players with 262.7 points. 142 spots better than where he was taken.",
      },
      {
        label: "4. Brian Thomas Jr. · Abiy, 2024",
        detail:
          "Drafted with pick 167 (round 14), finished 29th among all 180 drafted players with 232.75 points. 138 spots better than where he was taken.",
      },
      {
        label: "5. Jordan Love · Noah, 2025",
        detail:
          "Drafted with pick 160 (round 14), finished 24th among all 168 drafted players with 244.64 points. 136 spots better than where he was taken.",
      },
      {
        label: "6. Jared Goff · Chris, 2023",
        detail:
          "Drafted with pick 140 (round 14), finished 9th among all 150 drafted players with 302.35 points. 131 spots better than where he was taken.",
      },
      {
        label: "7. Texans · Raymond, 2025",
        detail:
          "Drafted with pick 168 (round 14), finished 39th among all 168 drafted players with 205 points. 129 spots better than where he was taken.",
      },
      {
        label: "8. Baker Mayfield · Daniel, 2024",
        detail:
          "Drafted with pick 131 (round 11), finished 3rd among all 180 drafted players with 387.8 points. 128 spots better than where he was taken.",
      },
      {
        label: "9. Kyren Williams · Isaiah, 2024",
        detail:
          "Drafted with pick 145 (round 13), finished 18th among all 180 drafted players with 269.35 points. 127 spots better than where he was taken.",
      },
      {
        label: "10. Caleb Williams · Jonathan, 2025",
        detail:
          "Drafted with pick 131 (round 11), finished 6th among all 168 drafted players with 331.68 points. 125 spots better than where he was taken.",
      },
    ],
  },
  {
    id: "worst-draft-picks",
    category: "Feature",
    title: "The worst draft picks ever, injuries included",
    dek: "The early picks that finished furthest below where they were drafted, for any reason.",
    date: "2026-12-24",
    paragraphs: [
      "Same math as the steals, in reverse: the picks that finished furthest below their draft slot. Almost all of these are injuries, which isn't the manager's fault. We're listing them anyway.",
      "Andrew's Christian McCaffrey (7th pick, 2024, four games) is the worst pick in league history. Isaiah's De'Von Achane, the 5th pick this year, is right behind him with 21.1 points in three games, and Zachary's A.J. Brown (round 2, four games) is 3rd. Isaiah blames the trainers. Zachary is opening an investigation.",
    ],
    list: [
      {
        label: "1. Christian McCaffrey · Andrew, 2024",
        detail: "Pick 7 (round 1), finished 163rd of 180 drafted players with 41.05 points in 4 games.",
      },
      {
        label: "2. De'Von Achane · Isaiah, 2026",
        detail: "Pick 5 (round 1), finished 158th of 168 drafted players with 21.1 points in 3 games.",
      },
      {
        label: "3. A.J. Brown · Zachary, 2026",
        detail: "Pick 15 (round 2), finished 160th of 168 drafted players with 16.3 points in 4 games.",
      },
      {
        label: "4. Nick Chubb · Matthew, 2023",
        detail: "Pick 3 (round 1), finished 147th of 150 drafted players with 22.35 points in 2 games.",
      },
      {
        label: "5. Chris Olave · Matthew, 2024",
        detail: "Pick 16 (round 2), finished 154th of 180 drafted players with 58.45 points in 8 games.",
      },
      {
        label: "6. Calvin Ridley · Daniel, 2025",
        detail: "Pick 19 (round 2), finished 156th of 168 drafted players with 37.8 points in 7 games.",
      },
      {
        label: "7. Brandon Aiyuk · Abiy, 2024",
        detail: "Pick 26 (round 3), finished 160th of 180 drafted players with 48.4 points in 7 games.",
      },
      {
        label: "8. Jeremiyah Love · Nicholas, 2026",
        detail: "Pick 19 (round 2), finished 145th of 168 drafted players with 48.4 points in 6 games.",
      },
      {
        label: "9. James Conner · Jonathan, 2025",
        detail: "Pick 38 (round 4), finished 158th of 168 drafted players with 30.05 points in 3 games.",
      },
      {
        label: "10. Tyreek Hill · Zachary, 2025",
        detail: "Pick 39 (round 4), finished 154th of 168 drafted players with 42 points in 4 games.",
      },
    ],
  },
  {
    id: "worst-healthy-draft-picks",
    category: "Feature",
    title: "The worst draft picks ever, no injuries allowed",
    dek: "Players who stayed on the field (at least 80% of the games) and still finished furthest below where they were drafted.",
    date: "2026-12-24",
    paragraphs: [
      "No excuses on this list: every player here played at least 80% of his team's games. They were healthy. They were just bad.",
      "lanny's Rashee Rice (pick 27 this year, 76.5 points in 12 games) is now the worst healthy pick in league history on his own: 97 spots below his draft slot, five worse than Abiy's Travis Etienne (pick 23 in 2024, 111.95 points in 15 games). The worst healthy 1st-round pick ever is lanny's Justin Jefferson in 2025: the 4th overall pick played all 17 games and finished 75th among drafted players. lanny has two of the worst healthy picks in league history and is still playing for 5th. That's a pull.",
      "Chris's Colston Loveland fell off the list after Week 15: he has played 11 of the Bears' 14 games, under the 80% line, so he counts as hurt now. Noah's Emeka Egbuka took the last spot.",
    ],
    list: [
      {
        label: "1. Rashee Rice · lanny, 2026",
        detail: "Pick 27 (round 3), finished 124th of 168 drafted players with 76.5 points, and he played 12 games.",
      },
      {
        label: "2. Travis Etienne Jr. · Abiy, 2024",
        detail: "Pick 23 (round 2), finished 115th of 180 drafted players with 111.95 points, and he played 15 games.",
      },
      {
        label: "3. Dameon Pierce · Abiy, 2023",
        detail: "Pick 42 (round 5), finished 130th of 150 drafted players with 77.2 points, and he played 14 games.",
      },
      {
        label: "4. Miles Sanders · Jonathan, 2023",
        detail: "Pick 44 (round 5), finished 132nd of 150 drafted players with 75.35 points, and he played 16 games.",
      },
      {
        label: "5. Xavier Worthy · Raymond, 2025",
        detail: "Pick 48 (round 4), finished 127th of 168 drafted players with 84.9 points, and he played 14 games.",
      },
      {
        label: "6. Jake Ferguson · Abiy, 2024",
        detail: "Pick 74 (round 7), finished 149th of 180 drafted players with 64.65 points, and he played 14 games.",
      },
      {
        label: "7. Rachaad White · Raymond, 2025",
        detail: "Pick 24 (round 2), finished 98th of 168 drafted players with 124.75 points, and he played 17 games.",
      },
      {
        label: "8. Ladd McConkey · Abiy, 2025",
        detail: "Pick 17 (round 2), finished 89th of 168 drafted players with 140.15 points, and he played 16 games.",
      },
      {
        label: "9. T.J. Hockenson · Noah, 2025",
        detail: "Pick 64 (round 6), finished 136th of 168 drafted players with 80.05 points, and he played 15 games.",
      },
      {
        label: "10. Emeka Egbuka · Noah, 2026",
        detail: "Pick 36 (round 3), finished 108th of 168 drafted players with 88.4 points, and he played 12 games.",
      },
    ],
  },
  {
    id: "draft-report-card",
    category: "Feature",
    title: "2026 draft report card, through Week 15",
    dek: "Every 2026 draft graded by how many points its first 14 picks have scored, no matter where they play now.",
    date: "2026-12-24",
    paragraphs: [
      "We added up every point each team's 14 draft picks have scored through Week 15, including players who have since been traded or dropped. The league average is 1,781.70. Daniel had the big week: his class jumped from 9th to 5th.",
      "The two biggest steals of the year came in the last two rounds: lanny's Jordan Love (round 14, 299.28) and Raymond's Jared Goff (round 13, 262.7). The biggest busts came early: Isaiah's De'Von Achane (5th overall, 21.1 in three games) and Zachary's A.J. Brown (round 2, 16.3 in four games).",
    ],
    list: [
      {
        label: "1. Ethan · 2,047.64 points (114.9% of average)",
        detail: "The best draft in the league, which is the only thing in his life with this much hair on it.",
      },
      {
        label: "2. Jonathan · 1,953.38 points (109.6% of average)",
        detail:
          "Joe Burrow in round 6 (328.44) was a great pick. Puka Nacua at No. 11 has 122.1. A PPR guy who can't draft receivers.",
      },
      {
        label: "3. Raymond · 1,934.84 points (108.6% of average)",
        detail:
          "Jared Goff in round 13 is the best value pick of anyone's draft but lanny's, and Ray benched him for most of it. Fuck Ray.",
      },
      {
        label: "4. Isaiah · 1,841.6 points (103.4% of average)",
        detail:
          "De'Von Achane at No. 5 (21.1) is the worst pick of the year. Isaiah Likely in round 14 (153.8) is the best one, and Isaiah dropped him in September.",
      },
      {
        label: "5. Daniel · 1,810 points (101.6% of average)",
        detail:
          "Up from 9th a week ago. Dak Prescott in round 8 (318.16) and Sam Darnold in round 12 (173.74), while Josh Jacobs in round 2 has 85.1. Danny credits the peptides for the good picks.",
      },
      {
        label: "6. Matthew · 1,799.56 points (101.0% of average)",
        detail:
          "Jahmyr Gibbs (379.1) is the top scorer of any drafted player. The rest of the class was fine. Matthew didn't need fine.",
      },
      {
        label: "7. Zachary · 1,781.44 points (100.0% of average)",
        detail:
          "Dead on the league average, by the book. Patrick Mahomes in round 11 (257.1) is a great pick. A.J. Brown in round 2 (16.3) is the kind of thing that gets you pulled over.",
      },
      {
        label: "8. lanny · 1,703.58 points (95.6% of average)",
        detail:
          "Jordan Love in round 14 (299.28) is the steal of the year and the biggest draft steal in league history. A pull for the binder.",
      },
      {
        label: "9. Nicholas · 1,670.22 points (93.7% of average)",
        detail:
          "Brock Purdy in round 9 (317.54) and Bo Nix in round 12 (222.38), and Nicholas dropped Nix in September. The AI picked well and then overruled itself.",
      },
      {
        label: "10. Chris · 1,665.2 points (93.5% of average)",
        detail:
          "Josh Allen in round 3 (364.08), the 2nd-most points of any drafted player. A visionary draft, and that's not sarcasm, for once. Mostly.",
      },
      {
        label: "11. Andrew · 1,656.24 points (93.0% of average)",
        detail:
          "Justin Herbert in round 9 (203.32), whom he dropped in November. Andrew also hasn't looked at this list.",
      },
      {
        label: "12. Noah · 1,516.68 points (85.1% of average)",
        detail:
          "Last in the league. Drake Maye in round 5 (203.2) is the best of it. Noah says he was drafting for 2028.",
      },
    ],
  },
  {
    id: "most-active-managers",
    category: "Feature",
    title: "Who trades the most, and who never stops picking people up",
    dek: "Every pickup and trade since 2022, from Yahoo's league records.",
    date: "2026-12-24",
    paragraphs: [
      "Matthew has made the most pickups in league history, 239 in five seasons, and Isaiah has made the most trades, 12. Nicholas has made 76 pickups this season, the most anyone has made in a single year, in his first season in the league. The AI does not sleep.",
      "At the other end, Andrew has made 77 pickups in five seasons, one more than Nicholas has made this year alone, three of them on Christmas weekend, and Abiy made 23 in four. Varron, Noah, and (until this year) Andrew never made a trade at all. Andrew finally made two this season, and he's losing one of them.",
    ],
    list: [
      {
        label: "Most pickups: Matthew, 239",
        detail: "47, 45, 53, 50, and 44. The waiver wire is basically his second home.",
      },
      { label: "2. Isaiah, 222", detail: "Also the commissioner, so he sees the wire first. Allegedly." },
      { label: "3. Jonathan, 205", detail: "Including 54 in 2022, the most in the league that year." },
      { label: "4. Zachary, 201", detail: "61 in 2025 was the single-season record until Nicholas came along." },
      {
        label: "5. Raymond, 191 · 6. Chris, 177 · 7. lanny, 128 · 8. Ethan, 123 (3 seasons)",
        detail:
          "Daniel has 103 in three seasons, Andrew 77 in five, Nicholas 76 in one, Noah 55 in two, Varron 41, and Abiy 23.",
      },
      {
        label: "Most in one season: Nicholas, 76 (2026)",
        detail:
          "Zachary's 61 (2025) is 2nd. Nicholas's dropped players have scored over 2,800 points for other teams this season.",
      },
      {
        label: "Most trades: Isaiah, 12",
        detail: "Four in 2023 alone. He's currently winning his only trade this year.",
      },
      {
        label: "2. Chris, 10 · 3. Zachary, 9 · 4. Raymond, 8 · 5. lanny, 7 · 6. Matthew, 6",
        detail:
          "Chris made four this season, the most in the league, all part of a long-term vision we're sure is coming together.",
      },
      {
        label: "Fewest trades: Varron and Noah, 0",
        detail: "Andrew, Abiy, and Daniel have 2 each. Ethan has 3, Jonathan 4, and Nicholas 3 in his first season.",
      },
    ],
  },
  {
    id: "biggest-trade-fleeces",
    category: "Feature",
    title: "The biggest trade fleeces in league history",
    dek: "Every accepted trade since 2022, ranked by how many more points one side got than the other. Zachary and Isaiah are on the wrong end of five of the top eight.",
    date: "2026-12-31",
    paragraphs: [
      "How we counted: each side gets the points its new players scored while on its roster, bench included, from the trade through the end of that season (Week 16 for 2026). Vetoed trades don't count. lanny and Jonathan traded Jayden Daniels and Marvin Harrison Jr. for A.J. Brown and Khalil Shakir on Sep 15, 2024, then traded them right back the next day; only the second one stuck, so that's the one that counts.",
      "lanny's 2025 heist is the biggest fleece in league history by more than 250 points. He sent Lamar Jackson to Zachary for Drake Maye, Javonte Williams and Brock Bowers, and won it 620.89 to 149.28. Zachary is in three of the top eight, on the wrong end of two. Officer Zachary keeps getting robbed in broad daylight. Maybe file a report.",
      "Isaiah got fleeced three times: twice in September 2023, eight days apart, and once in 2022, when he dropped the guy he traded for three days later. Not enough muscle to hold on to anything. No 2026 trade has cracked the list yet: Chris's 103.94 over Ray is the biggest so far. Track Trades, under News, ranks every manager's whole career.",
    ],
    list: [
      {
        label: "1. lanny over Zachary, Sep 16, 2025 · +471.61",
        detail:
          "lanny got Drake Maye (308.89), Javonte Williams (192.90) and Brock Bowers (119.10) for Lamar Jackson (149.28). 620.89 to 149.28. That's a lot of booster boxes.",
      },
      {
        label: "2. Zachary over Matthew, Sep 19, 2025 · +203.57",
        detail:
          "Zachary got Jaylen Waddle and J.K. Dobbins for Tyreek Hill, who scored 22.85 in two weeks for Matthew before his season ended. Zachary's only win on this list.",
      },
      {
        label: "3. lanny over Isaiah, Sep 19, 2023 · +191.76",
        detail:
          "lanny got Derrick Henry, Evan Engram and Khalil Herbert for Travis Kelce and Dalvin Cook. Cook never scored a point on Isaiah's roster.",
      },
      {
        label: "4. Jonathan over lanny, Sep 16, 2024 · +174.35",
        detail:
          "Jonathan got Jayden Daniels (329.75) and Marvin Harrison Jr. for A.J. Brown and Khalil Shakir. 448.55 to 274.20. lanny made this trade twice.",
      },
      {
        label: "5. Raymond over Zachary, Oct 1, 2024 · +173.90",
        detail:
          "Ray got Terry McLaurin and Diontae Johnson for Zack Moss, who scored 16.60 for Zachary. Ray won the title that year. Fuck Ray.",
      },
      {
        label: "6. Abiy over Isaiah, Sep 27, 2023 · +162.40",
        detail:
          "Abiy got Jerome Ford and Sam LaPorta for Brian Robinson Jr. 288.00 to 125.60. Isaiah got bullied by Abiy, which tracks for his weight class.",
      },
      {
        label: "7. Jonathan over Isaiah, Nov 1, 2022 · +159.74",
        detail:
          "Jonathan got Dak Prescott for Diontae Johnson. Isaiah dropped Johnson three days later, and a week after that Jonathan picked him back up. He got both of them.",
      },
      {
        label: "8. Chris over Matthew, Nov 1, 2023 · +145.35",
        detail:
          "Chris got Mike Evans (139.85) and Derek Carr for Will Levis (16.64). Such a kind, selfless trade partner.",
      },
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
];
