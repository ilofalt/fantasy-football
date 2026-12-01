// Personalized weekly recap shown to each manager when they log in (the pop-up
// over the page). Scores, ranks, and bench points are computed from the week's
// lineups (src/content/weekly); this file is just the storyline. Keep the roasts
// in the same spirit as the trading cards: harmless.
//
// To publish a new week: set RECAP_WEEK, make sure week-N.json is in
// src/content/weekly, and replace the storylines (see WEEKLY_UPDATE.md). Managers who dismissed last
// week's recap will see the new one on their next visit.

export type MistakeKind = "Bench" | "Lineup" | "Trade" | "Waiver" | "Drop";

export interface Mistake {
  kind: MistakeKind;
  text: string;
}

export interface RecapStory {
  /** One punchy line, shown big. */
  headline: string;
  story: string;
  /** The film room: lineup calls, trades, pickups, and drops that cost them. */
  mistakes: Mistake[];
  /** Overrides the film room heading ("Film room: what went wrong"). */
  filmRoomTitle?: string;
}

export const RECAP_WEEK = 12;

export const recapStories: Record<string, RecapStory> = {
  Matthew: {
    headline: "156.20, the top score of the week. The 1st seed is yours.",
    story:
      "Jahmyr Gibbs ran for 205 yards and 3 touchdowns (48.2), the best game by any player this week, and DeVonta Smith caught 200 yards and 2 touchdowns (35.0) on Thanksgiving. You beat Raymond 156.20 to 120.64, and at 11-1 you've clinched the 1st seed and a first-round bye in the first playoff appearance of your life. A bye means you don't play the first week of the playoffs. You still win if you don't play. It's great.",
    filmRoomTitle: "Film room: nitpicks",
    mistakes: [
      { kind: "Lineup", text: "Tucker Kraft scored 0.4 on a 7.36 projection and lost a fumble. You won by 35.56, so this is the low point of your week." },
      { kind: "Bench", text: "Carnell Tate scored 16.6 on your bench while KC Concepcion Jr. started at flex and scored 7.58." },
      { kind: "Drop", text: "You claimed J.J. McCarthy on Wednesday and dropped him Saturday for Brandon Aiyuk (0.0). McCarthy threw for 13.62 on Sunday." },
    ],
  },
  Ethan: {
    headline: "Chuba Hubbard scored 45.5 on Monday night. The head is blinding.",
    story:
      "Chuba Hubbard ran for 198 yards and 3 touchdowns (45.5) on Monday night, D'Andre Swift added 25.7, and your $1 Vikings defense scored 24.5. 147.06 was the 2nd-best score of the week, and you beat Zachary by 32. You're 8-4, the 2nd seed, you've clinched a playoff spot, and you have a 71% chance at the bye. You also lead the league in points, and your scalp led the league in glare.",
    mistakes: [
      { kind: "Lineup", text: "Bo Nix threw two interceptions and lost a fumble for 3.96 on a 15.23 projection." },
      { kind: "Lineup", text: "Chase McLaughlin kicked for -1 and Saquon Barkley ran for 0.7. Two starters combined for less than zero, which is roughly the hair count." },
      { kind: "Bench", text: "Aaron Jones Sr. scored 12.5 and Myles Price 10.52 on your bench." },
    ],
  },
  Jonathan: {
    headline: "Rhamondre Stevenson scored 42. No PPR required.",
    story:
      "Rhamondre Stevenson scored 4 touchdowns for 42.0, the Commanders defense you picked up Wednesday scored 21.5, and Joe Burrow added 20.64. You beat lanny 122.74 to 101.22, you're 8-4, the 3rd seed, and you've clinched a playoff spot. Stevenson's 31 receiving yards were worth exactly 3.1 points, and we know you checked what they'd be worth in PPR.",
    mistakes: [
      { kind: "Lineup", text: "Dallas Goedert, your Wednesday pickup, started at TE and scored 1.4." },
      { kind: "Waiver", text: "You picked up Xavier Hutchinson an hour before kickoff on Sunday and started him. He scored 1.6." },
      { kind: "Bench", text: "Samaje Perine scored 8.4 on your bench while Kenny Gainwell started at flex and scored 2.8." },
    ],
  },
  lanny: {
    headline: "47.34 points on your bench. You lost by 21.52.",
    story:
      "Bijan Robinson scored 28.8 and Cam Little 16.3, but Jalen Coker (24.7), Bryce Young (20.16), Justice Hill (15.0), and the Rams defense (11.5) all scored on your bench. Your best lineup would have scored 148.56 and beaten Jonathan easily. Instead you lost 122.74 to 101.22, fell to 7-5, and you're the 4th seed. A win clinches a playoff spot, but next week is Matthew. You've pulled worse cards.",
    mistakes: [
      { kind: "Bench", text: "Jalen Coker scored 24.7 on your bench on Monday night while Rashee Rice started and scored 2.4." },
      { kind: "Bench", text: "Bryce Young scored 20.16 on your bench while Jordan Love started and scored 11.12." },
      { kind: "Bench", text: "Justice Hill scored 15.0 on your bench while Chase Brown started at flex and scored 3.0." },
      { kind: "Trade", text: "Javonte Williams scored 33.3 for Ray and Corum 31.0 for Chris. Ray leads the trade 336.3 to 231.0." },
    ],
  },
  Nicholas: {
    headline: "Five pickups, a new quarterback, and a win.",
    story:
      "You picked up Deshaun Watson on Friday to replace Brock Purdy, and he scored 17.4 in his first start. Zay Flowers added 18.5 and Christian McCaffrey 17.6, and you beat Andrew 96.80 to 75.74. It was the 10th-best score of the week, the lowest by any winner, but a win is a win. You're 7-5 and the 5th seed, and one more win clinches a playoff spot. The AI is taking a victory lap.",
    mistakes: [
      { kind: "Drop", text: "You dropped Spencer Shrader for Jason Sanders. Shrader kicked for 16.1 on waivers; Sanders scored 9.9." },
      { kind: "Lineup", text: "The Buccaneers defense scored 0 and gave up 38 points on Monday night." },
      { kind: "Drop", text: "You cut Jordan Mason on Friday for Watson. Mason scored 14.5 on waivers." },
      { kind: "Trade", text: "Stefon Diggs scored 8.1. Ray leads that trade 123.0 to 68.5, even though he's since traded Ollie Gordon away." },
    ],
  },
  Zachary: {
    headline: "The Steelers defense scored 30. It was on your bench.",
    story:
      "Bucky Irving ran for 2 touchdowns (31.7) and James Cook III added 23.5, but you started the Patriots defense (13.5), your Wednesday pickup, over the Steelers, who scored two touchdowns and 30.0 on your bench. Jayden Daniels scored 9.1 on a 22.49 projection. Ethan scored 147.06, so even your best lineup (134.5) wouldn't have done it. You're 6-6 and hanging on to the 6th seed, and Andrew is next. Book 'em.",
    mistakes: [
      { kind: "Bench", text: "The Steelers scored 30.0 on your bench while the Patriots started and scored 13.5." },
      { kind: "Lineup", text: "Jayden Daniels scored 9.1 on a 22.49 projection." },
      { kind: "Lineup", text: "Will Reichard kicked for 4.0, all extra points. Two weeks of light duty from your most reliable officer." },
    ],
  },
  Raymond: {
    headline: "You traded for Josh Allen. He scored 7.54. Fuck Ray.",
    story:
      "You traded Caleb Williams, Blake Corum, and Ollie Gordon II to Chris for Josh Allen on Tuesday. Allen threw two interceptions for 7.54. Williams and Corum scored 56.8 for Chris on Thanksgiving. Javonte Williams scored 33.3 and Ka'imi Fairbairn 18.1, but you lost to Matthew 156.20 to 120.64, with Rome Odunze (23.2), Jared Goff (17.32), and the Bengals (13.5) on your bench. You're 5-7 with a 16% chance at the playoffs, and next week is Isaiah. Fuck Ray.",
    mistakes: [
      { kind: "Trade", text: "Caleb Williams, Corum, and Gordon scored 70.6 for Chris. Josh Allen scored 7.54 for you." },
      { kind: "Bench", text: "Jared Goff scored 17.32 on your bench while Josh Allen started and scored 7.54." },
      { kind: "Bench", text: "Rome Odunze scored 23.2 on your bench while Cam Skattebo started at flex and scored 7.3." },
      { kind: "Waiver", text: "You paid $5 to get the Giants back a week after dropping them. They scored 10.0; the Bengals scored 13.5 on your bench." },
    ],
  },
  Andrew: {
    headline: "75.74, the lowest score of the week.",
    story:
      "C.J. Stroud threw for 346 yards (25.54) and CeeDee Lamb added 16.4. Then Breece Hall scored 2.8, Jaylen Warren 5.6, Mike Evans 4.4, and Malik Washington, who started at receiver with a projection of 0, scored 1.3. 75.74 was the lowest score in the league, and you lost to Nicholas by 21.06. You're 5-7, and a loss to Zachary next week ends your season. You made zero pickups this week. The car is fine, though.",
    mistakes: [
      { kind: "Lineup", text: "Malik Washington started at WR with a projection of 0 and scored 1.3." },
      { kind: "Lineup", text: "Breece Hall scored 2.8 on a 13.23 projection." },
      { kind: "Trade", text: "You finally started Mike Evans, and he scored 4.4. Nicholas leads the trade 130.1 to 62.5, and beat you head to head." },
    ],
  },
  Isaiah: {
    headline: "Four straight losses. Even your bench outweighs you.",
    story:
      "Omarion Hampton scored 20.9 and Trevor Lawrence 16.92, but Chris scored 131.00, his best since Week 1, mostly with players he got that morning. You lost 131.00 to 105.32, and you started Braelon Allen (7.9) over Kyle Monangai, who scored 16.4 on your bench, for the second week in a row. Bhayshul Tuten didn't play, and Daniel now leads your trade. You're 4-8, and a loss to Ray next week ends it. Your playoff odds (under 1%) and your bench press are about the same number.",
    mistakes: [
      { kind: "Bench", text: "Kyle Monangai scored 16.4 on your bench while Braelon Allen started and scored 7.9." },
      { kind: "Trade", text: "Tuten didn't play and Pickens scored 8.2 for Daniel. The worst team in league history now leads your trade, 92.3 to 89.1." },
      { kind: "Lineup", text: "Matthew Golden scored 4.4 on a 14.07 projection." },
      { kind: "Drop", text: "You dropped Elic Ayomanor on Wednesday. He scored 9.8 at Jacksonville." },
    ],
  },
  Chris: {
    // Handle with care: Chris gets the gentle, supportive version.
    headline: "Two trades, 131 points, and a win. Chris, you're a natural!",
    story:
      "You made two trades on Tuesday morning, and by Thursday night Blake Corum (31.0) and Caleb Williams (25.8) had already scored 56.8 for you. Chris Rodriguez Jr. ran in 3 touchdowns (23.3), Trey McBride added 14.7, and Ollie Gordon II, another new guy, scored 13.8. You beat Isaiah 131.00 to 105.32, your best score since Week 1. You're 4-8, and if you beat Ethan next week you're still alive. We believe in you, buddy. Everyone does.",
    filmRoomTitle: "Film room: gold stars",
    mistakes: [
      { kind: "Trade", text: "Your trade with Ray: Williams, Corum, and Gordon scored 70.6 for you, and Josh Allen scored 7.54 for him. Gold star." },
      { kind: "Lineup", text: "You started all three new players right away, and they scored 70.6. Confident. Decisive. Great." },
      { kind: "Bench", text: "Jonathan Taylor scored 33.4 and Mac Jones 20.3 on your bench. That's how deep your team is now. Nobody else has a bench like that." },
      { kind: "Waiver", text: "You picked up Mac Jones as a backup, and he threw 2 touchdowns. Always prepared. We love that." },
    ],
  },
  Daniel: {
    headline: "You beat Noah, and you won the Pickens trade.",
    story:
      "Dak Prescott scored 27.04, Tyler Allgeier 19.6, and T.J. Hockenson 15.3, and you beat Noah 98.04 to 76.44 to knock him out of the playoffs. George Pickens scored 8.2 and Bhayshul Tuten didn't play, so you now lead the Isaiah trade 92.3 to 89.1, and Zach Charbonnet (8.0) beat Chris's DJ Moore (1.5) in your new trade. You're 4-8, and you have to beat Jonathan next week to stay alive. The worst team in league history, still breathing.",
    mistakes: [
      { kind: "Lineup", text: "Ja'Marr Chase scored 2.0 on a 17.82 projection." },
      { kind: "Bench", text: "The Panthers defense scored 12.0 on your bench while the Seahawks started and scored 4.0." },
      { kind: "Bench", text: "Rico Dowdle scored 7.4 on your bench while Luther Burden III started and scored 5.5." },
    ],
  },
  Noah: {
    headline: "Eliminated by the worst team in league history.",
    story:
      "You lost to Daniel 98.04 to 76.44 and you're out of the playoffs. Colston Loveland lost a fumble (-1.5) and hurt his knee on Thursday, Ladd McConkey scored 4.8, and Emeka Egbuka scored 15.9 on your bench. Ashton Jeanty (13.3) and Tyler Bass (12.1) were your best players. You're 3-9. On the bright side, you can now focus full time on the dynasty team.",
    mistakes: [
      { kind: "Bench", text: "Emeka Egbuka scored 15.9 on your bench while Ladd McConkey started and scored 4.8." },
      { kind: "Lineup", text: "Colston Loveland scored -1.5 and left with a knee injury." },
      { kind: "Drop", text: "You cut Jordan Love in October. He scored 11.12 for lanny and has 161.68 since, the most by any drop this season." },
    ],
  },
};
