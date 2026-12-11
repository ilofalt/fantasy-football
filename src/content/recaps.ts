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

export const RECAP_WEEK = 13;

export const recapStories: Record<string, RecapStory> = {
  Matthew: {
    headline: "12 wins. The most in league history.",
    story:
      "Carnell Tate caught 187 yards (27.2), Jahmyr Gibbs added 21.5, and you beat lanny 120.60 to 74.46. That's 12 wins, breaking the regular-season record of 11 set by Daniel's 2024 team, and eight straight, tying Daniel's streak record from that same year. You've clinched the 1st seed and have a 37% chance at the title. Two years ago you went 4-10. Now you're the best regular season this league has ever seen, and you'll celebrate the way you always do: closing time, the thickest woman at the bar, no hesitation.",
    filmRoomTitle: "Film room: nitpicks",
    mistakes: [
      { kind: "Bench", text: "KC Concepcion Jr. scored 15.4 on your bench while Nico Collins started and scored 2.0." },
      { kind: "Drop", text: "You dropped Cam Ward on Thursday for Joe Milton (12.3). Ward scored 26.6 for Ethan." },
      { kind: "Lineup", text: "Tucker Kraft scored 2.7 on an 8.04 projection. Your tight ends have been a rounding error all season, and you're 12-1 anyway." },
    ],
  },
  Ethan: {
    headline: "Barkley scored 25.8 on your bench. You lost by 5.16.",
    story:
      "Bo Nix threw 3 touchdowns (22.92), but Saquon Barkley (25.8) and Cam Ward (26.6) sat on your bench while D'Andre Swift started and scored 4.0. Then Jaxon Smith-Njigba needed 9.87 on Monday night and caught 32 yards (4.2). You lost to Chris, of all people, 103.58 to 98.42. Your best lineup would have scored 125.82. You're 8-5 and still the 2nd seed, and a win over Ray clinches the bye. You'll get over it the way you get over everything: by posting a deadlift to Instagram that nobody asked for and refreshing it for likes that aren't coming.",
    mistakes: [
      { kind: "Bench", text: "Saquon Barkley scored 25.8 on your bench while D'Andre Swift started and scored 4.0. That swap alone wins the game." },
      { kind: "Lineup", text: "Jaxon Smith-Njigba scored 4.2 on a 21.49 projection, when you needed 9.87." },
      { kind: "Waiver", text: "You picked up Cam Ward on Sunday morning and benched him. He scored 26.6." },
    ],
  },
  Jonathan: {
    headline: "Baker Mayfield scored 21.86 on your bench. Burrow scored 11.24.",
    story:
      "You picked up Baker Mayfield on Saturday night and left him on the bench while Joe Burrow threw for 306 yards and no touchdowns (11.24). Drake London (17.8) and Khalil Shakir (16.0) did their part, but Daniel's four Monday-night players outscored your one, and you lost 119.52 to 94.24. You're 8-5 and the 3rd seed. You're in the playoffs, and you only need a win and an Ethan loss for the bye. Ice the flag football injury, keep your pants on (literally, for once), and get ready for the playoffs.",
    mistakes: [
      { kind: "Bench", text: "Baker Mayfield scored 21.86 on your bench while Joe Burrow started and scored 11.24." },
      { kind: "Lineup", text: "Brandon Aubrey kicked for 3.9 on Monday night." },
      { kind: "Lineup", text: "Samaje Perine scored 6.2 and lost a fumble." },
    ],
  },
  Zachary: {
    headline: "You won, you're in, and you're the 4th seed.",
    story:
      "Bucky Irving scored 20.3, Patrick Mahomes 15.7, and Will Reichard 13.7, and you beat Andrew 109.00 to 77.22 before CeeDee Lamb's Monday night got Andrew to 95.12. That win clinched your playoff spot and moved you up to the 4th seed. You started the 49ers defense this time and left Jayden Daniels (0.4) on the bench, which is called good police work. Case closed. Next up: your own brother. Bring the cuffs.",
    mistakes: [
      { kind: "Bench", text: "Treylon Burks scored 8.6 on your bench while Malik Nabers started and scored 3.7." },
      { kind: "Waiver", text: "Makai Lemon cost $13 and scored 2.6 on your bench." },
      { kind: "Drop", text: "You released DeMario Douglas for Lemon. Douglas scored 9.6 on waivers." },
    ],
  },
  lanny: {
    headline: "74.46, the lowest score of the week. You're in anyway.",
    story:
      "Jordan Love threw 3 touchdowns (24.76), and then nothing else happened. Kyren Williams scored 1.5, Cam Little 2.3, Jameson Williams 2.9, and Travis Kelce 3.9. Matthew beat you 120.60 to 74.46. But Isaiah beat Ray, so you clinched a playoff spot anyway. You're 7-6, the 5th seed, and you backed into the playoffs like a guy who opened a pack of commons and found a holo at the bottom.",
    mistakes: [
      { kind: "Lineup", text: "Kyren Williams scored 1.5 on an 11.69 projection." },
      { kind: "Bench", text: "Chase Brown scored 8.3 on your bench while Kyren Williams started and scored 1.5." },
      { kind: "Bench", text: "Jaylen Waddle scored 7.1 on your bench while Jameson Williams started and scored 2.9." },
    ],
  },
  Nicholas: {
    headline: "You lost to an eliminated team and clinched a playoff spot.",
    story:
      "Brock Purdy threw 4 touchdowns (29.82) and Christian McCaffrey added 22.8, but Sam Roush, the tight end the AI picked up on Tuesday, scored 0.0, and Noah, who's been eliminated for a week, put up 120.58 on you. You lost 120.58 to 95.42 and still clinched a playoff spot when Ray lost on Monday night. You're 7-6 and the 6th seed. Seven pickups this week, three kickers in three days, and zero points from your tight end. The model is overfitting. Also, you still don't lift. Nobody knows how you got into this friend group, and at this point nobody's asking.",
    mistakes: [
      { kind: "Waiver", text: "Sam Roush, a Tuesday pickup, started at TE and scored 0.0." },
      { kind: "Drop", text: "You cut Caleb Douglas for Malachi Fields. Fields started and scored 2.9; Douglas scored 8.5 on waivers." },
      { kind: "Lineup", text: "Stefon Diggs scored 4.0 and Konata Mumpfield 4.8." },
    ],
  },
  Isaiah: {
    headline: "You beat Ray. That's the whole headline.",
    story:
      "Matthew Golden caught 136 yards and a touchdown (21.6), Tetairoa McMillan added 19.4, and your lineup was perfect: not a single bench point left behind. You finished at 101.86, and Ray needed 7.89 from Javonte Williams on Monday night. Javonte, who had cleared that in seven of eight games we have this year, scored 5.1. You won by 2.78, snapped a four-game losing streak, and eliminated Ray. You were already out, but you took him with you. A perfect lineup makes sense: setting it was the only thing on your calendar all week. Get a job.",
    mistakes: [
      { kind: "Drop", text: "You dropped the Chiefs for the Chargers. The Chiefs scored 8.5 on waivers; the Chargers scored 2.5." },
      { kind: "Trade", text: "Bhayshul Tuten didn't play again, and Pickens scored 2.8. Daniel leads your trade 95.1 to 89.1." },
      { kind: "Lineup", text: "Omarion Hampton scored 6.4 on a 13.03 projection. You still won, which is the only thing that matters this week." },
    ],
  },
  Raymond: {
    headline: "Javonte scored 5.1. The Bears scored 21 on your bench. You're out. Fuck Ray.",
    story:
      "You needed 7.89 from Javonte Williams on Monday night. He ran for 32 yards in a 36-10 blowout and scored 5.1. You lost to Isaiah 101.86 to 99.08. Rome Odunze scored 26.4 and Josh Allen finally showed up with 25.18, but the Bears defense scored 21.0 on your bench while the Bengals started and scored 3.5. Start the Bears and you win by 14.72. You're 5-8 and eliminated, with the 4th-best all-play record in the league. You'd already left the watch party by then, like you leave every function, so you found out from the group chat. Fuck Ray.",
    mistakes: [
      { kind: "Bench", text: "The Bears scored 21.0 on your bench while the Bengals started and scored 3.5. That alone wins the game by 14.72." },
      { kind: "Lineup", text: "Javonte Williams scored 5.1 when you needed 7.89." },
      { kind: "Lineup", text: "Chris Olave scored 1.4 on an 11.22 projection, and Ka'imi Fairbairn kicked for 2.7." },
      { kind: "Waiver", text: "You spent $5 on the Lions and benched them. They scored 13.5." },
    ],
  },
  Andrew: {
    headline: "A perfect lineup, and you're eliminated anyway.",
    story:
      "You needed 31.78 from CeeDee Lamb on Monday night. He scored 17.9. You lost to Zachary 109.00 to 95.12 and you're eliminated. You did start your best possible lineup, not a single bench point wasted, and you spent $20 on the Eagles, your first real bid of the year. You're 5-8. You took the news like a man, by walking straight back into the casino. The house always wins. So does everyone you play, apparently.",
    mistakes: [
      { kind: "Lineup", text: "C.J. Stroud scored 12.82 on a 16.95 projection." },
      { kind: "Lineup", text: "Jordyn Tyson scored 4.8 at flex." },
      { kind: "Waiver", text: "The Eagles cost $20 and scored 11.5. Chris had dropped them for free." },
    ],
  },
  Chris: {
    // Handle with care: Chris gets the "supportive" version. Lay it on thick enough that it's obviously sarcastic.
    headline: "Chris beat Ethan! Alert the media! Build the statue!",
    story:
      "Caleb Williams threw 3 touchdowns (21.16), Josh Downs caught 86 yards (13.02), and your Packers defense, a Wednesday pickup and clearly the work of a tactical mastermind, scored 13.5. Your lineup was perfect, and you beat Ethan 103.58 to 98.42 for your second straight win. You're 5-8 and eliminated, but who's counting? Not us. We're too busy writing your Hall of Fame speech. And you did it all while working so, so hard at your job, which we're sure is real. Truly, Chris, the league has never seen a mind like yours, and it probably never will.",
    filmRoomTitle: "Film room: gold stars (all of them, obviously)",
    mistakes: [
      { kind: "Lineup", text: "A perfect lineup. Not one bench point. Experts are calling it the greatest lineup decision in the history of decisions." },
      { kind: "Waiver", text: "You picked up the Packers, and they scored 13.5. Some call it luck. Those people are jealous." },
      { kind: "Trade", text: "Your Ray trade leads 108.86 to 32.72. Your Daniel trade trails 36.0 to 5.5. We're choosing to only talk about the first one, because you're perfect." },
    ],
  },
  Daniel: {
    headline: "Charbonnet scored 28. Danny says it's the peptides.",
    story:
      "Zach Charbonnet, whom you got from Chris two weeks ago, ran for 111 yards and two touchdowns (28.0) on Monday night, Tyler Allgeier added 26.3, and Ja'Marr Chase caught 172 yards (21.2). You beat Jonathan 119.52 to 94.24, your second straight win and third in four weeks. You're 5-8 and eliminated, and you're telling anyone who'll listen that it's because of the peptides you started taking. Also, you're now selling them. Also, Isaiah, please stop asking where to get them.",
    mistakes: [
      { kind: "Lineup", text: "Dak Prescott scored 9.82 on a 17.3 projection in a 36-10 loss." },
      { kind: "Bench", text: "Emanuel Wilson scored 12.7 on your bench while Luther Burden III started and scored 4.5." },
      { kind: "Lineup", text: "George Pickens scored 2.8. Not even the peptides could save that." },
    ],
  },
  Noah: {
    headline: "Eliminated last week. 120.58 this week. Of course.",
    story:
      "Justin Jefferson caught 219 yards (32.4), Kirk Cousins threw for 382 (24.18), and Jonah Coleman added 17.8. Your lineup was perfect, and you beat Nicholas 120.58 to 95.42, 0.02 points short of the top score of the week. You're 4-9, and Week 14 against your brother Zachary is for pride, bragging rights, and who gets the good seat at Christmas. Now that it doesn't count, the dynasty guy has found his groove.",
    mistakes: [
      { kind: "Waiver", text: "You dropped Kyle Pitts for Dalton Schultz on Saturday. Schultz started and scored 0.5; Pitts scored 4.9." },
      { kind: "Lineup", text: "The Jaguars defense scored 0.5." },
      { kind: "Drop", text: "You cut DK Metcalf for Pitts on Wednesday. Metcalf scored 7.4." },
    ],
  },
};
