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
  story: string;
  /** The film room: lineup calls, trades, pickups, and drops that cost them. */
  mistakes: Mistake[];
  /** Overrides the film room heading ("Film room: what went wrong"). */
  filmRoomTitle?: string;
}

export const RECAP_WEEK = 15;

export const recapStories: Record<string, RecapStory> = {
  Matthew: {
    headline: "A bye week, a 93.12, and Bo Nix an hour late.",
    gif: "https://giphy.com/gifs/2A1xYW4eKSBXdus1UL",
    story:
      "Jahmyr Gibbs came back from IR and ran for 133 yards and two touchdowns (29.70), and Kenneth Walker III matched him on Monday night with 113 yards and two more (29.30). Almost nothing else did. J.J. McCarthy scored 8.52, Nico Collins 4.70, Carnell Tate 3.10, and KC Concepcion Jr. 4.60. You picked up Bo Nix at 12:07 on Sunday, an hour after McCarthy's game kicked off, and Nix threw three touchdowns (23.54) on your bench. It was a bye, so it only costs you in the Most Points Race, where you're 2nd at 1,776.94. Now the real thing: Nicholas in the semifinals, a team you beat 111.02 to 102.66 in Week 6. First playoff game of your life. Try to show up for this one on time.",
    filmRoomTitle: "Film room: it was a bye, but still",
    mistakes: [
      {
        kind: "Waiver",
        text: "Bo Nix, added an hour after J.J. McCarthy's game started, scored 23.54 on your bench. McCarthy scored 8.52.",
      },
      { kind: "Bench", text: "DeVonta Smith scored 17.40 on your bench while Carnell Tate started and scored 3.10." },
      { kind: "Lineup", text: "Nico Collins scored 4.70 on an 11.39 projection." },
    ],
  },
  Ethan: {
    headline: "107.66 on a bye, and 0.90 from a perfect lineup.",
    gif: "https://giphy.com/gifs/8VrtCswiLDNnO",
    story:
      "Chuba Hubbard ran for 100 yards and two touchdowns (25.00), Cam Ward added 19.26, and Jaxon Smith-Njigba (15.00), Christian Watson (14.10), and D'Andre Swift (14.50) all scored. You left 0.90 on your bench, the best-set lineup in the league. The Vikings defense scored 0.50 and Sam LaPorta 1.80, and that's the whole film room. You lead the Most Points Race at 1,867.74, 90.80 ahead of Matthew, and you need 227.17 over the last two weeks, about 113.6 a week, to pass Isaiah's 2024 record of 2,094.91. Zachary is next in the semifinals. You've beaten him twice this season by a combined 125.70. Post that one to Instagram. It's more impressive than the deadlift.",
    mistakes: [
      { kind: "Lineup", text: "The Vikings defense scored 0.50 on a 6.83 projection." },
      { kind: "Lineup", text: "Sam LaPorta had 13 receiving yards (1.80)." },
    ],
  },
  Jonathan: {
    headline: "Drake London started and scored 0.00. Season over.",
    gif: "https://giphy.com/gifs/t8QSeqwoy0Ol2",
    story:
      "Nicholas beat you 117.88 to 105.68. Drake London was questionable all week, you started him anyway, and he scored 0.00. Elic Ayomanor caught a touchdown (15.00) on your bench. Start him over London and you win by 2.80. Khalil Shakir (22.00), Tee Higgins (17.60), and the Commanders defense (17.50) did their jobs, and Joe Burrow added 17.18. You needed 27.10 from Rhamondre Stevenson on Monday night and got 14.90. That's three losses to Nicholas this season, and the end of the title defense. Like your flag football career, it ended with an injury everyone else saw coming. You play lanny for 5th place in Week 16.",
    mistakes: [
      {
        kind: "Lineup",
        text: "Drake London, questionable all week, started and scored 0.00. Elic Ayomanor scored 15.00 on your bench.",
      },
      { kind: "Lineup", text: "Dalton Kincaid scored 0.60 on a 7.82 projection." },
      {
        kind: "Bench",
        text: "Brandon Aubrey kicked for 5.80 on your bench while Eddy Pineiro started and scored 4.50.",
      },
    ],
  },
  Nicholas: {
    headline: "3-0 against Jonathan, and into the semifinals.",
    gif: "https://giphy.com/gifs/MsmG7WzA9K9tkFjUa0",
    story:
      "Christian McCaffrey caught 113 yards and a touchdown (24.20), Brock Purdy threw three touchdowns (24.08), and Garrett Wilson (15.20) and Raheim Sanders (12.70), a $0 waiver claim, both scored. You beat Jonathan 117.88 to 105.68, the third time this season, and the 6 seed is in the semifinals. You also left Konata Mumpfield (13.40) and Kaelon Black (10.60) on your bench, because the AI wanted to see more data. Next is Matthew, the 1 seed, who beat you 111.02 to 102.66 in Week 6. Beating Jonathan three times is the most reps you've done all year.",
    mistakes: [
      { kind: "Bench", text: "Konata Mumpfield scored 13.40 on your bench while Zay Flowers started and scored 6.40." },
      {
        kind: "Bench",
        text: "Kaelon Black scored 10.60 on your bench while Stefon Diggs started at flex and scored 8.90.",
      },
      { kind: "Lineup", text: "The Buccaneers defense scored 5.50 and gave up 32 to the Saints." },
    ],
  },
  Zachary: {
    headline: "Into the semifinals. Your brother outscored you, though.",
    gif: "https://giphy.com/gifs/3ohjUUFfnbKV2rkSgU",
    story:
      "Tony Pollard ran for 143 yards (18.80), Malik Nabers (17.90) and Pat Bryant (15.90) caught touchdowns, and Tommy Tremble, picked up at 5 a.m. Saturday, caught one too (13.00). That's real police work. You beat lanny 121.98 to 114.70 and you're in the semifinals against Ethan. You're 2-2 against him all-time, but he beat you by 93.70 in Week 1 and by 32.00 in Week 12. Meanwhile Noah scored 122.78 in a game that didn't count, 0.80 more than you scored in one that did. Christmas is going to be tense.",
    mistakes: [
      {
        kind: "Bench",
        text: "Antonio Williams caught a touchdown (12.10) on your bench while DK Metcalf started at flex and scored 8.20.",
      },
      { kind: "Lineup", text: "James Cook III scored 13.50 on a 19.26 projection." },
      { kind: "Lineup", text: "Jayden Daniels scored 15.78 on a 21.01 projection." },
    ],
  },
  lanny: {
    headline: "Bryce Young scored 31.00 on your bench. In the playoffs.",
    gif: "https://giphy.com/gifs/u1edH5vUfg8xO",
    story:
      "Jordan Love scored 29.30 and Sean Tucker, your $30 waiver claim, ran for two touchdowns (23.80). But Bryce Young threw four touchdowns (31.00) on your bench, Jalen Coker started and scored 2.30 while Jaylen Waddle caught a touchdown on the bench (8.40), and Kyren Williams (12.90) sat while Bijan Robinson scored 11.50. Your bench scored 61.50, the most in the league. You needed 14.98 from Travis Kelce on Monday night and got 7.70. Zachary won 121.98 to 114.70. You play Jonathan for 5th place. You pulled a full-art and left it in the binder.",
    mistakes: [
      { kind: "Bench", text: "Bryce Young scored 31.00 on your bench while Jordan Love started and scored 29.30." },
      { kind: "Bench", text: "Jaylen Waddle scored 8.40 on your bench while Jalen Coker started and scored 2.30." },
      {
        kind: "Bench",
        text: "Kyren Williams scored 12.90 on your bench while Bijan Robinson started and scored 11.50.",
      },
    ],
  },
  Isaiah: {
    headline: "You beat Daniel, and Daniel moves on in the Toilet Bowl.",
    gif: "https://giphy.com/gifs/x0wfpJqZ1Qtbi",
    story:
      "117.54 to 113.74. Tetairoa McMillan caught 171 yards and two touchdowns (31.60), Josh Jacobs scored 19.50, and Bhayshul Tuten 14.40. The game came down to two Sunday-morning moves: Geno Smith (13.34) at quarterback for Trevor Lawrence, who sat out, and Brandon McManus (4.90) for Chris Boswell, who also sat out. That's an 18.24-point swing in a 3.80-point game. Smart moves from a man with no Monday-morning meetings. Braelon Allen scored 19.60 on your bench and you won anyway. You play Ray for 7th place next week, and you lead that series 6-3.",
    mistakes: [
      {
        kind: "Bench",
        text: "Braelon Allen scored 19.60 on your bench while Omarion Hampton started and scored 5.10.",
      },
      { kind: "Lineup", text: "Matthew Golden scored 5.40 on a 16.52 projection." },
      { kind: "Lineup", text: "Geno Smith lost two fumbles. He still beat 0.00." },
    ],
  },
  Raymond: {
    headline: "The best score of the week, in the Toilet Bowl.",
    gif: "https://giphy.com/gifs/3ohzdQ5TdVqp7AbJoQ",
    story:
      "Josh Allen threw four touchdowns (35.04), Cam Skattebo ran for 117 yards and a score (20.70), Chris Olave scored 17.90, and the Jets defense, your $0 claim, added 17.00. You beat Chris 125.94 to 116.34, and 125.94 was the best score in the league this week. Your all-play record for the week was 11-0. You also left Audric Estime's two touchdowns (20.80) on the bench, and the Lions defense you dropped for the Jets scored 22.00. You play Isaiah for 7th place. You always leave the function early, Ray, and this year you left before the playoffs started. Fuck Ray.",
    mistakes: [
      {
        kind: "Bench",
        text: "Audric Estime scored 20.80 on your bench while Javonte Williams started and scored 9.30.",
      },
      {
        kind: "Drop",
        text: "You dropped the Lions defense for the Jets. The Lions scored 22.00. The Jets scored 17.00.",
      },
      { kind: "Lineup", text: "Amon-Ra St. Brown scored 3.90 on a 14.06 projection." },
    ],
  },
  Andrew: {
    headline: "66.40 points, the lowest score of the week.",
    gif: "https://giphy.com/gifs/853jNve3ljqrYrcSOK",
    story:
      "It was a bye, so it only counts in the Most Points Race, where you're last. Harold Fannin Jr. (13.40), Mike Evans (13.10), and the Ravens defense (13.00) did fine. CeeDee Lamb had 21 receiving yards (2.60), Jaylen Warren scored 3.90, Woody Marks 2.10, and Cameron Dicker missed a 50-yarder and finished with 0.00. You were the only team that lost to all 11 others this week. You play Daniel in Round 2 of the Toilet Bowl, where the loser moves on. Lose that and the final, and you're doing the drunk NFL combine: a beer, then every event. Your lineup has been set to let it ride since October. At the casino that works out sometimes. At the combine it won't, so start training.",
    mistakes: [
      { kind: "Lineup", text: "CeeDee Lamb scored 2.60 on a 15.85 projection." },
      { kind: "Lineup", text: "Cameron Dicker scored 0.00 after missing from 50-plus." },
      {
        kind: "Bench",
        text: "Jordyn Tyson scored 5.30 on your bench while Woody Marks started at flex and scored 2.10.",
      },
    ],
  },
  Chris: {
    headline: "391 passing yards. A true leader. Now start training, champ.",
    gif: "https://giphy.com/gifs/vQHr6bo7iQ5UY",
    story:
      "Caleb Williams threw for 391 yards and ran one in (33.54), Blake Corum ran for 149 yards (26.90), and DJ Moore caught two touchdowns (26.30). Then Jonathan Taylor scored 5.10, Jacory Croskey-Merritt 1.90 at flex, and the Chiefs defense 6.50 on Monday night, while Harrison Wallace III (15.90) and the Packers (8.50) sat on your bench. Ray won 125.94 to 116.34, so you move on in the Toilet Bowl, which is where you don't want to be. Lose to Noah next week (he beat you by 53.32 in Week 4), then lose the final, and you're doing the drunk NFL combine: a beer, then every event, starting with the 40. Start training. Honestly, Chris, nobody in this league works harder than you. That's what we hear, anyway. Nobody has actually seen it. This is your chance.",
    filmRoomTitle: "Film room: gold stars (all of them, obviously)",
    mistakes: [
      {
        kind: "Bench",
        text: "Harrison Wallace III caught a touchdown (15.90) on your bench while Jacory Croskey-Merritt started at flex and scored 1.90. Bold.",
      },
      {
        kind: "Bench",
        text: "The Packers defense scored 8.50 on your bench while the Chiefs started and scored 6.50. Then you dropped the Packers. Visionary.",
      },
      { kind: "Lineup", text: "Jonathan Taylor scored 5.10 on a 16.32 projection. Not your fault. Nothing is." },
    ],
  },
  Daniel: {
    headline: "Dak ran for three touchdowns. On your bench. Start training.",
    gif: "https://giphy.com/gifs/vQHr6bo7iQ5UY",
    story:
      "Isaiah beat you 117.54 to 113.74. Ja'Marr Chase (20.10), Luther Burden III (17.20), and Sam Darnold (16.74) all scored, and Jake Bates kicked for 11.90. But Dak Prescott ran for three touchdowns (31.04) on your bench. Dak instead of Darnold wins it by 10.50. Zach Charbonnet scored 8.20 and Tyler Allgeier 6.90 on top of that. The Toilet Bowl's loser moves on, so you're in Round 2 against Andrew. You've sold peptides to half the league, Danny. You couldn't sell yourself on Dak. Lose to Andrew and then the final, and you're the one at the drunk NFL combine: a beer, then every event. Start running 40s now. At least you know a guy for peptides.",
    mistakes: [
      { kind: "Bench", text: "Dak Prescott scored 31.04 on your bench while Sam Darnold started and scored 16.74." },
      {
        kind: "Bench",
        text: "Emanuel Wilson scored 10.10 on your bench while Tyler Allgeier started and scored 6.90.",
      },
      { kind: "Lineup", text: "Zach Charbonnet scored 8.20 on a 16.41 projection." },
    ],
  },
  Noah: {
    headline: "122.78 points, the 2nd-best score of the week, on a bye.",
    gif: "https://giphy.com/gifs/zd8mnZChcYBgyJ5Cou",
    story:
      "Ashton Jeanty scored 22.00, Kirk Cousins threw three touchdowns (21.28), the Jaguars defense had two interceptions (17.00), and Jonah Coleman added 16.70. You'd have beaten 10 of the other 11 teams. It didn't count, because it was a bye. Then there's the waiver move: you dropped Fernando Mendoza for Justin Herbert, Herbert scored 23.44 on your bench, and Mendoza scored 29.46 on waivers, the best score by anyone nobody had. You play Chris in Round 2 of the Toilet Bowl, where the loser moves on. Lose that and the final, and you're doing the drunk NFL combine: a beer, then every event. Maybe start training. Your brother Zachary is in the semifinals. You'll be telling him all about your dynasty team, between 40s.",
    mistakes: [
      {
        kind: "Drop",
        text: "You dropped Fernando Mendoza for Justin Herbert. Mendoza scored 29.46 on waivers. Herbert scored 23.44 on your bench.",
      },
      { kind: "Lineup", text: "Ladd McConkey scored 1.80 and lost a fumble." },
    ],
  },
};
