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

export const RECAP_WEEK = 14;

export const recapStories: Record<string, RecapStory> = {
  Matthew: {
    headline: "The streak ends at eight. You're still the 1 seed.",
    story:
      "Isaiah beat you 139.60 to 82.26. Jahmyr Gibbs was on IR, Joe Milton threw for 69 yards and an interception (2.96), and DeVonta Smith scored 0 in the Eagles' 27-0 loss to the Colts. Carnell Tate (19.2) and Cairo Santos (13.4) tried. The streak ends at eight, tied with Daniel's 2024 record, and you finish 12-2, the most regular-season wins in league history. You have a bye in Week 15, your first-ever playoff appearance. Enjoy the week off. You've earned it, even if you lost to a man who weighs less than your bench.",
    filmRoomTitle: "Film room: nitpicks",
    mistakes: [
      { kind: "Lineup", text: "Joe Milton started at QB and scored 2.96. J.J. McCarthy, added Sunday afternoon after Milton's game had started, scored 13.64 on your bench." },
      { kind: "Lineup", text: "DeVonta Smith scored 0 on a 13.2 projection." },
      { kind: "Bench", text: "KC Concepcion Jr. scored 10.26 on your bench while Nico Collins started and scored 9.8. You lost by 57.34, so call it a rounding error." },
    ],
  },
  Ethan: {
    headline: "156.04 points, a win over Ray, and the bye.",
    story:
      "Chuba Hubbard ran for 174 yards and three touchdowns (44.5), Jaxon Smith-Njigba caught three touchdowns for 171 yards (38.6), and Cam Ward added 23.54. You beat Ray 156.04 to 145.32 and clinched the 2 seed and a first-round bye. You're at 1,760.08 points and need about 111.6 a week, bye included, to pass Isaiah's 2024 record. The model makes you the title favorite at 40%. The forecast is bright, mostly because of the reflection off your head.",
    mistakes: [
      { kind: "Bench", text: "Aaron Jones Sr. scored 7.7 on your bench while Saquon Barkley started and scored 6.1 in the Eagles' shutout loss." },
      { kind: "Lineup", text: "Chase McLaughlin kicked for 2.0 and missed an extra point." },
      { kind: "Lineup", text: "Sam LaPorta scored 3.3 on a 9.8 projection." },
    ],
  },
  Jonathan: {
    headline: "Baker Mayfield scored 28.24 on your bench. Again.",
    story:
      "Nicholas beat you 102.18 to 76.04. Baker Mayfield threw four touchdowns (28.24) on your bench while Joe Burrow started and scored 15.18, and Khalil Shakir scored 14.3 next to him. Drake London (22.6) was the only thing that worked. You lost the bye, but you kept the 3 seed on points, and your reward is Nicholas again in Round 1. For the record, PPR would not have saved you this week either.",
    mistakes: [
      { kind: "Bench", text: "Baker Mayfield scored 28.24 on your bench while Joe Burrow started and scored 15.18." },
      { kind: "Bench", text: "Khalil Shakir scored 14.3 on your bench while Samaje Perine started at flex and scored 3.96." },
      { kind: "Waiver", text: "You dropped Matthew Stafford (7.04) on Sunday morning for the Falcons defense, which scored -0.5." },
    ],
  },
  Zachary: {
    headline: "Two straight wins and the 4 seed.",
    story:
      "James Cook scored 26.7, Tony Pollard 23.8, and Jakobi Meyers 17.8 on Monday night, and you beat Noah 122.72 to 84.14 to lock up the 4 seed. You play lanny in Round 1, and Yahoo has you projected by almost 20. You also left Jayden Daniels (16.16) and Pat Bryant (15.9) on your bench and still won by 38.58, which is the kind of thing a cop gets away with.",
    mistakes: [
      { kind: "Bench", text: "Pat Bryant, your $31 pickup, scored 15.9 on your bench while Malik Nabers started and scored 8.1." },
      { kind: "Lineup", text: "Bucky Irving scored 8.3 on a 19.11 projection." },
      { kind: "Lineup", text: "Tyler Warren scored 4.9 at tight end." },
    ],
  },
  lanny: {
    headline: "Your best score of the season, and a Sunday-night comeback.",
    story:
      "Jordan Love threw for 29.78 on Sunday night to erase an 18.68-point deficit, after Jameson Williams (28.0), Chase Brown (20.5), and Travis Kelce (19.0) got you close. You beat Daniel 136.28 to 117.18, your best score of the season, and you're the 5 seed. Bryce Young scored 28.18 on your bench, as is tradition. You play Zachary in Round 1. Treat it like a sealed booster box: you never know.",
    mistakes: [
      { kind: "Bench", text: "Jalen Coker scored 11.0 on your bench while Rashee Rice started and scored 3.0." },
      { kind: "Lineup", text: "Bijan Robinson scored 12.4 on a 20.73 projection." },
      { kind: "Lineup", text: "The Broncos defense scored 2.0." },
    ],
  },
  Nicholas: {
    headline: "You beat Jonathan. Now do it again.",
    story:
      "Brock Purdy threw for 21.48, Zay Flowers scored 15.8, and Matt Gay, your third kicker in eight days, kicked for 15.3. You beat Jonathan 102.18 to 76.04 and finished 8-6, the 6 seed. Your reward is Jonathan again in Round 1, and Yahoo has it nearly even. The AI is very confident. The AI is always very confident.",
    mistakes: [
      { kind: "Bench", text: "Kaelon Black scored 13.5 on your bench while Stefon Diggs started at flex and scored 5.3." },
      { kind: "Bench", text: "Caleb Douglas scored 10.4 on your bench while Garrett Wilson started and scored 6.1." },
      { kind: "Lineup", text: "Brock Bowers scored 7.0 on a 13.86 projection." },
    ],
  },
  Isaiah: {
    headline: "You ended Matthew's streak.",
    story:
      "139.60 to 82.26, the biggest win of the week. Matthew Golden caught two touchdowns (22.9), the Chargers defense had seven sacks and a return touchdown (20.5), Josh Jacobs scored 18.6, Kyle Monangai 18.2, and Chris Boswell kicked for 12.2 on Monday night. Matthew's streak ends at eight. You finish 6-8 and the 7 seed in the Toilet Bowl, where the loser moves on, against Daniel. Two straight wins at a natural sub-200 pounds.",
    mistakes: [
      { kind: "Bench", text: "Bhayshul Tuten scored 15.4 on your bench while Omarion Hampton started and scored 13.4." },
      { kind: "Lineup", text: "Trevor Lawrence scored 9.2 and lost a fumble." },
    ],
  },
  Raymond: {
    headline: "145.32 points. The highest losing score in regular-season history.",
    story:
      "Josh Allen threw four touchdowns (37.64), Chris Olave scored 23.6, and Amon-Ra St. Brown 19.2. You lost to Ethan anyway, 156.04 to 145.32. That's the highest losing score in a regular-season game in league history, breaking the record you set in 2025 (144.03). Jared Goff scored 27.34 on your bench. You finish 5-9 and the 9 seed in the Toilet Bowl, against Chris. Fuck Ray.",
    mistakes: [
      { kind: "Waiver", text: "You dropped the Bengals defense to spend $24 on Audric Estime. The Bengals scored 14.0. Estime scored 3.32 on your bench." },
      { kind: "Lineup", text: "Rome Odunze scored 7.8 on an 11.65 projection." },
      { kind: "Lineup", text: "The Bears defense scored 6.0." },
    ],
  },
  Andrew: {
    headline: "59.76 points, the lowest score of the week.",
    story:
      "Chris beat you 87.78 to 59.76, your lowest score of the season. You started the Eagles defense (0.5) over the Ravens (14.5), Mike Evans scored 2.3, and Denzel Boston 1.7. C.J. Stroud (14.76) and Harold Fannin Jr. (13.0) were the only bright spots. You finish 5-9 and the 11 seed in the Toilet Bowl, with a bye in Week 15. You'll find out about all of this when you're back from the car show.",
    mistakes: [
      { kind: "Bench", text: "The Ravens defense scored 14.5 on your bench while the Eagles started and scored 0.5." },
      { kind: "Bench", text: "Jordyn Tyson scored 9.6 on your bench while Denzel Boston started and scored 1.7." },
      { kind: "Drop", text: "Justin Herbert, whom you drafted and dropped in November, scored 36.58 as a free agent." },
    ],
  },
  Chris: {
    headline: "Three straight wins. A masterpiece.",
    story:
      "Jonathan Taylor scored 23.5, DJ Moore 16.5, and Caleb Williams 18.88, and you beat Andrew 87.78 to 59.76 for your third straight win. You started a tight end who scored 0 and won anyway, which is the kind of thing only a visionary can pull off. You finish 6-8 and the 8 seed in the Toilet Bowl, against Ray. Honestly, Chris, you're an inspiration to every manager in this league. We would never say otherwise.",
    filmRoomTitle: "Film room: gold stars (all of them, obviously)",
    mistakes: [
      { kind: "Bench", text: "Jacory Croskey-Merritt scored 17.4 on your bench while Josh Downs started and scored 1.7. A bold choice, executed boldly." },
      { kind: "Drop", text: "You dropped Cade Otton (14.0) on Saturday for Brenton Strange, who scored 0. Contrarian genius." },
      { kind: "Drop", text: "You cut Evan McPherson on Tuesday, and he kicked for 18.0. You won anyway, because of course you did." },
    ],
  },
  Daniel: {
    headline: "Darnold threw five touchdowns. lanny threw more points.",
    story:
      "Sam Darnold threw five touchdowns (29.36), the Seahawks defense scored 21.5, and Zach Charbonnet 16.9. You led by 18.68 going into Sunday night, and then Jordan Love scored 29.78 and you lost to lanny 136.28 to 117.18. You finish 5-9 after starting 0-7, and you're the 10 seed in the Toilet Bowl, against Isaiah. The peptides got you this far. Next year, maybe a bigger dose.",
    mistakes: [
      { kind: "Bench", text: "Emanuel Wilson scored 8.2 on your bench while Sione Vaki started and scored 5.4." },
      { kind: "Lineup", text: "T.J. Hockenson scored 5.3 at tight end." },
    ],
  },
  Noah: {
    headline: "4-10 and last place. The dynasty team is fine.",
    story:
      "Zachary beat you 122.72 to 84.14. Kirk Cousins threw two interceptions and lost a fumble (6.54), Tyler Bass missed two extra points (2.0), and AJ Barner scored 1.5. The Jaguars defense scored 15.5 on Monday night, too late to matter. You finish 4-10, in last place, and you're the 12 seed in the Toilet Bowl with a Week 15 bye. On the bright side, Fernando Mendoza is a rookie, which means he's really a dynasty asset.",
    mistakes: [
      { kind: "Bench", text: "Fernando Mendoza scored 10.84 on your bench while Kirk Cousins started and scored 6.54." },
      { kind: "Lineup", text: "Tyler Bass scored 2.0 and missed two extra points." },
      { kind: "Lineup", text: "AJ Barner scored 1.5 at tight end." },
    ],
  },
};
