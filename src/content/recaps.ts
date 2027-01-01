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
  /** GIF under the headline: a GIPHY link, or a direct link to an image. Leave it out for no GIF. */
  gif?: string;
  /** A video with sound under the headline instead of the GIF: a GIPHY clip link (giphy.com/clips/...). */
  clip?: string;
  story: string;
  /** The film room: lineup calls, trades, pickups, and drops that cost them. */
  mistakes: Mistake[];
  /** Overrides the film room heading ("Film room: what went wrong"). */
  filmRoomTitle?: string;
}

export const RECAP_WEEK = 16;

export const recapStories: Record<string, RecapStory> = {
  Matthew: {
    headline: "Gibbs came through. You're in the championship game.",
    clip: "https://giphy.com/clips/Msp6zQdfIOVgO7yNik",
    story:
      "You needed 11.39 from Jahmyr Gibbs on Monday night and he scored 23.40, with two touchdowns. You beat Nicholas 100.06 to 88.04. The Browns defense had seven sacks and a touchdown (22.50), Bo Nix threw for 311 yards (18.44), and Kenneth Walker III caught a touchdown late (17.60). Starting Nix over J.J. McCarthy (11.78) was worth 6.66 points. Two years ago you were 4-10. Now you're in the final, against Ethan, and Yahoo has it within a point. First playoff run of your life, and you're one win from a title. Don't get distracted if somebody thick shows up at the watch party.",
    mistakes: [
      { kind: "Lineup", text: "Nico Collins scored 1.80 on a 10.39 projection." },
      {
        kind: "Bench",
        text: "J.K. Dobbins scored 11.40 on your bench while KC Concepcion Jr. started at flex and scored 3.32.",
      },
      { kind: "Lineup", text: "Cairo Santos made three extra points and nothing else (3.00)." },
    ],
  },
  Nicholas: {
    headline: "A lineup 0.80 from perfect, and the lowest score of the week.",
    clip: "https://giphy.com/clips/lkibHaGO1xmJXapEdq",
    story:
      "Matthew beat you 100.06 to 88.04. Brock Purdy threw two interceptions and lost a fumble (4.64), Christian McCaffrey had 47 yards (5.20), and Brian Robinson Jr. scored 3.70 at flex. Garrett Wilson caught 126 yards and a touchdown (21.10), Tank Bigsby, your Wednesday pickup, ran one in (13.20), and Brock Bowers scored 12.50. You set the best lineup you could, 0.80 points from perfect, and it was the lowest score in the league. The AI got every decision right. It just had nothing to decide between. You play Zachary for 3rd place. He's a cop who lifts. You're neither.",
    mistakes: [
      { kind: "Lineup", text: "Brock Purdy threw two interceptions and lost a fumble (4.64) on a 20.18 projection." },
      { kind: "Lineup", text: "Christian McCaffrey scored 5.20 on an 18.37 projection." },
      {
        kind: "Bench",
        text: "Quinshon Judkins scored 4.50 on your bench while Brian Robinson Jr. started at flex and scored 3.70.",
      },
    ],
  },
  Ethan: {
    headline: "Into the championship game, by 11.32.",
    clip: "https://giphy.com/clips/uRwW9h4DymzESuHjRU",
    story:
      "You beat Zachary 111.86 to 100.54. D'Andre Swift ran in two touchdowns (23.00), Jaxon Smith-Njigba caught 121 yards and one (21.70), and Chase McLaughlin kicked 161 yards of field goals (18.10). Chuba Hubbard lost two fumbles and still scored 18.20. Zachary needed Malik Nabers to beat Sam LaPorta by 12.43 on Monday night, and Nabers scored 4.60. Now it's Matthew for the title, and you need 112.32 for Isaiah's season points record of 2,094.91. Yahoo projects you for 115.67. Win it, and maybe buy your own chips for once.",
    mistakes: [
      { kind: "Bench", text: "Shedeur Sanders scored 15.18 on your bench while Cam Ward started and scored 10.00." },
      {
        kind: "Bench",
        text: "Anthony Gould scored 9.14 on your bench while Tre Tucker started at flex and scored 1.30.",
      },
      { kind: "Lineup", text: "Christian Watson scored 7.56 on a 14.23 projection." },
    ],
  },
  Zachary: {
    headline: "62.16 points on your bench, in a semifinal.",
    clip: "https://giphy.com/clips/HqVPdyA4rpXz25WJzu",
    story:
      "Ethan beat you 111.86 to 100.54. Pat Bryant caught 131 yards and a touchdown (20.60), Tony Pollard ran one in (18.00), and Tyler Warren caught a touchdown (16.30). You needed Malik Nabers to beat Sam LaPorta by 12.43 on Monday night, and Nabers scored 4.60. The evidence was on your bench the whole time: Antonio Williams (17.80), Patrick Mahomes (14.84), Jayden Daniels (13.92), and Jakobi Meyers (13.10). Your best lineup scores 126.24 and wins by double digits. Officer Zachary, you had the suspect in custody and let him walk. You play Nicholas for 3rd.",
    mistakes: [
      {
        kind: "Bench",
        text: "Patrick Mahomes (14.84) and Jayden Daniels (13.92) both outscored Fernando Mendoza (11.74), who started.",
      },
      {
        kind: "Bench",
        text: "Antonio Williams scored 17.80 on your bench while Jordan Addison started at flex and scored 3.70.",
      },
      { kind: "Lineup", text: "James Cook III scored 12.10 on a 17.65 projection." },
    ],
  },
  lanny: {
    headline: "A perfect lineup and the best score of the week. For 5th.",
    clip: "https://giphy.com/clips/S7mcyhTKebXY0rSZvm",
    story:
      "You beat Jonathan 126.20 to 103.18, and nobody in the league scored more. You started your best possible lineup: Sean Tucker ran for 125 yards and a score (20.40), Justice Hill for 102 and a score (19.30), and Cam Little hit from 55, 50, and 54 (18.90). Jordan Love scored 17.70, more than Bryce Young on your bench this time. It's last season's championship game, reversed, and it's for 5th place. A perfect lineup in a game that doesn't matter is the most lanny thing that could happen. Take a long pull and enjoy it.",
    filmRoomTitle: "Film room: perfect, so here's the nitpicking",
    mistakes: [
      { kind: "Lineup", text: "Travis Kelce scored 7.50 on a 9.57 projection." },
      { kind: "Lineup", text: "The Broncos defense gave up 24 points (6.50)." },
    ],
  },
  Jonathan: {
    headline: "Samaje Perine scored 33.10 on your bench. Best score in the league.",
    clip: "https://giphy.com/clips/iVV8Quk754UE4aeQAJ",
    story:
      "lanny beat you 126.20 to 103.18 in last season's title game, rerun for 5th place. Joe Burrow threw four touchdowns on 117 yards (21.48), Khalil Shakir caught 103 and a touchdown (19.30), and the Panthers defense you picked up Saturday had five interceptions (19.00). Then there's Samaje Perine: 137 rushing yards and two touchdowns, 33.10, the best score of anyone this week, on your bench, while Derrick Henry ran for 24 yards and lost a fumble (0.90). Perine for Henry and you win by 9.18. You named your team \"Need a rhamondre miracle,\" and Rhamondre scored 5.90. The defending champion finishes 6th. In a PPR league, this went better.",
    mistakes: [
      {
        kind: "Bench",
        text: "Samaje Perine scored 33.10 on your bench while Derrick Henry started and scored 0.90.",
      },
      { kind: "Lineup", text: "Rhamondre Stevenson scored 5.90 on a 15.04 projection." },
      { kind: "Lineup", text: "Tee Higgins caught one pass for 3 yards (6.80, thanks to the touchdown)." },
    ],
  },
  Noah: {
    headline: "You survived the Toilet Bowl by 0.14.",
    clip: "https://giphy.com/clips/qcVxKJtLF7jYCfJogM",
    story:
      "92.14 to 92.00. Ashton Jeanty went for 157 yards from scrimmage and a touchdown (23.70), Kirk Cousins ran one in (14.84), and the Jaguars defense had two interceptions (10.50). You left 57.72 on your bench: Justin Herbert (20.42), Emeka Egbuka (17.90), and the Texans (13.50). Chris lost because Matt Gay missed from 41. That's 0.14 points between you and the drunk NFL combine. You play Daniel for 9th place, and your brother lost his semifinal, so this week you're the brother who won.",
    mistakes: [
      { kind: "Bench", text: "Justin Herbert scored 20.42 on your bench while Kirk Cousins started and scored 14.84." },
      {
        kind: "Bench",
        text: "Emeka Egbuka scored 17.90 on your bench while Travis Etienne Jr. started at flex and scored 7.20.",
      },
      {
        kind: "Bench",
        text: "The Texans defense scored 13.50 on your bench while the Jaguars started and scored 10.50.",
      },
    ],
  },
  Chris: {
    headline: "0.14 points. To the Toilet Bowl, champ. Start training.",
    clip: "https://giphy.com/clips/DQNf6gSNMt0sQkaWWe",
    story:
      "Noah beat you 92.14 to 92.00. Matt Gay missed from 41 yards, and in this league a miss costs a point. Parker Washington caught one pass for 4 yards (0.40). And on Christmas you dropped Jacory Croskey-Merritt for Keenan Allen: Croskey-Merritt ran for 128 yards and a touchdown (24.20) on waivers, and Allen scored 9.90 on your bench. Either one starts over Washington and you win. The Saints defense (17.50), Blake Corum (14.00), Jonathan Taylor (14.00), and Ollie Gordon II (13.80) did their part. Now it's Andrew in the Toilet Bowl, and the loser does the drunk NFL combine: a beer, then every event, starting with the 40. Nobody in this league works harder than you, Chris. Allegedly. Now's the time to prove it.",
    filmRoomTitle: "Film room: gold stars (all of them, obviously)",
    mistakes: [
      {
        kind: "Drop",
        text: "You dropped Jacory Croskey-Merritt on Christmas for Keenan Allen. Croskey-Merritt scored 24.20 on waivers. Allen scored 9.90 on your bench. Bold.",
      },
      {
        kind: "Bench",
        text: "Keenan Allen scored 9.90 on your bench while Parker Washington started and scored 0.40. Visionary.",
      },
      { kind: "Lineup", text: "Matt Gay missed from 41. Not your fault. Nothing is." },
    ],
  },
  Daniel: {
    headline: "You finally started Dak, and you're out of the Toilet Bowl.",
    clip: "https://giphy.com/clips/Y6Bk5ajLcBjFITkwmk",
    story:
      "You beat Andrew 103.68 to 101.26. Dak Prescott threw three touchdowns and two interceptions (21.88), George Pickens caught two of them (24.30), Tyler Allgeier ran one in (15.50), and Emanuel Wilson ran for 113 yards (15.40). You also won with nobody at kicker: Jake Bates scored 4.70 on your bench. You say Dak's been on your stack since Christmas, and for once the before-and-after photos are real. You play Noah for 9th. Your kicker spot is empty for Week 17 too, by the way. There isn't a peptide for that.",
    mistakes: [
      { kind: "Lineup", text: "You started nobody at kicker. Jake Bates scored 4.70 on your bench." },
      { kind: "Lineup", text: "Luther Burden III scored 3.20 on a 10.95 projection." },
      { kind: "Lineup", text: "T.J. Hockenson lost a fumble (4.40)." },
    ],
  },
  Andrew: {
    headline: "Your bench would have won it. To the Toilet Bowl. Start training.",
    clip: "https://giphy.com/clips/3PsjFP7zNy2HLjIYcr",
    story:
      "Daniel beat you 103.68 to 101.26. Caleb Douglas, your Christmas pickup, caught 180 yards (21.50), C.J. Stroud threw two touchdowns (15.06), and Evan McPherson kicked 14.10. But Denzel Boston (15.90), Jeremiyah Love (12.80), and Jordyn Tyson (11.10) sat on your bench behind Jaylen Warren (4.10), CeeDee Lamb (8.20), and Breece Hall (9.00). Your best lineup scores 119.76. Now it's Chris in the Toilet Bowl, and the loser does the drunk NFL combine: a beer, then every event. Yahoo has you 62% to lose. Leave the car show early, set the lineup, then go run some 40s.",
    mistakes: [
      { kind: "Bench", text: "Denzel Boston scored 15.90 on your bench while Jaylen Warren started and scored 4.10." },
      { kind: "Bench", text: "Jordyn Tyson scored 11.10 on your bench while CeeDee Lamb started and scored 8.20." },
      { kind: "Waiver", text: "DK Metcalf, your $5 claim, scored 6.20 on your bench." },
    ],
  },
  Raymond: {
    headline: "7th place, with two Giants on Monday night.",
    clip: "https://giphy.com/clips/om2w3fROxGe3hatNI0",
    story:
      "You beat Isaiah 113.34 to 98.14. Josh Allen threw three touchdowns (26.64), Audric Estime ran in two (24.20), and Chris Olave caught one (14.90). You needed 4.21 from Cam Skattebo and Isaiah Likely on Monday night, and Likely caught 96 yards and a touchdown (17.10). Ka'imi Fairbairn missed two field goals (4.20). You finish 7th with the 3rd-best all-play record in the league. You took up running this year, Ray, and you finally beat someone. Fuck Ray.",
    mistakes: [
      { kind: "Lineup", text: "Ka'imi Fairbairn missed two field goals (4.20)." },
      { kind: "Lineup", text: "Javonte Williams scored 6.40 on a 13.85 projection." },
      {
        kind: "Bench",
        text: "Amon-Ra St. Brown scored 12.90 on your bench on Monday night while Cam Skattebo started and scored 2.30.",
      },
    ],
  },
  Isaiah: {
    headline: "Braelon Allen scored 22.50 on your bench.",
    clip: "https://giphy.com/clips/kWslE0Fb2wRspJ3Esn",
    story:
      "Ray beat you 113.34 to 98.14 for 7th. Trevor Lawrence threw two touchdowns (15.14), Tetairoa McMillan caught 117 yards (14.70), and Matthew Golden caught a touchdown (14.50). Braelon Allen ran for 105 yards and a touchdown (22.50) on your bench, while Josh Jacobs scored 4.60 at flex. Allen for Jacobs and you win. You built this whole website, and you still couldn't find the button that starts Braelon Allen. You finish 8th. Ray finishes ahead of you. Sit with that.",
    mistakes: [
      {
        kind: "Bench",
        text: "Braelon Allen scored 22.50 on your bench while Josh Jacobs started at flex and scored 4.60.",
      },
      { kind: "Lineup", text: "George Kittle scored 3.20 on a 10.85 projection." },
      { kind: "Bench", text: "RJ Harvey scored 10.20 on your bench." },
    ],
  },
};
