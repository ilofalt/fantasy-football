import type { Trade } from "@/lib/trades/types";

// Every trade in the 2026 league, newest first. Points are Yahoo fantasy
// points in league scoring, per NFL week, counted from the first week each
// player could score for his new team.
//
// Last updated: Week 15 final, including Monday night (Dec 21, 2026).
export const TRADES_UPDATED = "Week 15 final · Mon Dec 21, 2026";

export const trades: Trade[] = [
  {
    id: "daniel-chris-nov-24",
    date: "2026-11-24",
    weeksCounted: [12, 13, 14, 15],
    sides: [
      {
        manager: "Chris",
        received: [{ name: "DJ Moore", position: "WR · BUF", weeklyPointsSinceTrade: [1.5, 4.0, 16.5, 26.3] }],
      },
      {
        manager: "Daniel",
        received: [{ name: "Zach Charbonnet", position: "RB · SEA", weeklyPointsSinceTrade: [8.0, 28.0, 16.9, 8.2] }],
      },
    ],
    verdict: "Daniel",
    headline: "DJ Moore scores 26.3 and Daniel's lead is down to 12.8. Chris saw this coming. Obviously.",
    writeUp: [
      "Chris sent Zach Charbonnet to Daniel for DJ Moore, three hours after his trade with Ray. Chris took Charbonnet from Andrew in October while he was still on the PUP list and nursed him back into a starting role. Then he traded him away the week he took off.",
      "The big moment: Charbonnet ran for 111 yards and two touchdowns (28.0) for Daniel on Monday night in Week 13, in a game Daniel won. Moore finally showed up in Weeks 14 and 15, with 16.5 and then two touchdowns (26.3), while Charbonnet scored 8.2 in Week 15. Daniel leads 61.1 to 48.3. Daniel says it's the peptides, and he can get you some.",
      "Chris insists this was all part of the plan, and we absolutely, definitely believe him. Visionary stuff, Chris. Truly.",
    ],
  },
  {
    id: "chris-raymond-nov-24",
    date: "2026-11-24",
    weeksCounted: [12, 13, 14, 15],
    sides: [
      {
        manager: "Chris",
        received: [
          { name: "Caleb Williams", position: "QB · CHI", weeklyPointsSinceTrade: [25.8, 21.16, 18.88, 33.54] },
          { name: "Blake Corum", position: "RB · LAR", weeklyPointsSinceTrade: [31.0, 13.0, 12.6, 26.9] },
          { name: "Ollie Gordon II", position: "RB · MIA", weeklyPointsSinceTrade: [13.8, 4.1, 0, 0] },
        ],
      },
      {
        manager: "Raymond",
        received: [{ name: "Josh Allen", position: "QB · BUF", weeklyPointsSinceTrade: [7.54, 25.18, 37.64, 35.04] }],
      },
    ],
    verdict: "Chris",
    headline: "Chris leads by 95. Ray beat him with Josh Allen in Week 15 anyway.",
    writeUp: [
      "A 3-for-1: Ray sent Caleb Williams, Blake Corum, and Ollie Gordon II to Chris for Josh Allen. Corum and Gordon were the two best things Ray got out of his earlier trades.",
      "It turned on Thanksgiving. Williams (25.8) and Corum (31.0) scored 56.8 for Chris in their first week, while Ray started Allen (7.54) over Jared Goff (17.32) and lost to Matthew. Allen finally scored 25.18 in Week 13, the same week Ray was eliminated, then 37.64 in Week 14 in a loss to Ethan. In Week 15 the two sides played each other in the Toilet Bowl: Allen threw four touchdowns (35.04) and Ray won, even though Williams (33.54) and Corum (26.9) scored 60.44 for Chris. Chris leads 200.78 to 105.4.",
      "Chris lost to the guy he traded with while winning the trade by 95, which takes a very rare kind of leadership. He'd like to be referred to as a General Manager now, capital G, capital M. Fuck Ray.",
    ],
  },
  {
    id: "nicholas-chris-oct-28",
    date: "2026-10-28",
    weeksCounted: [8, 9, 10, 11, 12, 13, 14, 15],
    sides: [
      {
        manager: "Nicholas",
        received: [{ name: "DeMario Douglas", position: "WR · NE", weeklyPointsSinceTrade: [15.1, 11.7, 0.4, null, 2.5, 9.6, 6.6, 3.5], note: "Since dropped" }],
      },
      {
        manager: "Chris",
        received: [{ name: "Josh Downs", position: "WR · IND", weeklyPointsSinceTrade: [9.6, 2.9, 13.2, 7.4, 2.24, 13.02, 1.7, 0.96] }],
      },
    ],
    verdict: "Chris",
    headline: "Chris wins the trade! He's basically an NFL front office now.",
    writeUp: [
      "A one-for-one: Nicholas sent Josh Downs to Chris for DeMario Douglas. Downs was Chris's own 9th-round pick, and Chris had dropped him a week earlier, which is the kind of move only a genius understands.",
      "Nicholas dropped Douglas right away, a day before Douglas scored 15.1, so none of Douglas's points ever counted for him. Chris left Downs's 13.2 on his bench in Week 10, then started him for 13.02 in his Week 13 win over Ethan.",
      "Chris leads 51.02 to 49.40. In Week 15 Downs scored 0.96 on Chris's bench and Douglas 3.50 on waivers, both on Monday night. Chris has won two trades now, and someone should get this man a headset and a contract extension. He'd finally have a job we could see him doing.",
    ],
  },
  {
    id: "ray-lanny-oct-14",
    date: "2026-10-14",
    weeksCounted: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    sides: [
      {
        manager: "Raymond",
        received: [
          { name: "Amon-Ra St. Brown", position: "WR · DET", weeklyPointsSinceTrade: [null, 19.2, 7.6, 10.6, 22.8, 10.2, 18.1, 8.1, 19.2, 3.9], note: "Bye in Week 6" },
          { name: "Javonte Williams", position: "RB · DAL", weeklyPointsSinceTrade: [13.0, 25.5, 7.7, 20.9, 8.7, 23.6, 33.3, 5.1, null, 9.3] },
          { name: "Blake Corum", position: "RB · LAR", weeklyPointsSinceTrade: [14.0, 19.6, 14.8, 13.8, 21.9, null, 31.0, 13.0, 12.6, 26.9], note: "Traded to Chris on Nov 24" },
        ],
      },
      {
        manager: "lanny",
        received: [
          { name: "Bijan Robinson", position: "RB · ATL", weeklyPointsSinceTrade: [5.8, 15.7, 8.6, 25.2, 15.7, null, 28.8, 11.2, 12.4, 11.5] },
          { name: "Chase Brown", position: "RB · CIN", weeklyPointsSinceTrade: [null, 7.3, 9.1, 9.5, 23.8, 4.1, 3.0, 8.3, 20.5, 11.6], note: "Bye in Week 6" },
          { name: "Jameson Williams", position: "WR · DET", weeklyPointsSinceTrade: [null, 23.1, 14.5, 4.5, 6, 16.8, 9.5, 2.9, 28, 9.3], note: "Bye in Week 6" },
        ],
      },
    ],
    verdict: "Raymond",
    headline: "Ray wins this trade by 88 points and plays for 7th place anyway. Fuck Ray.",
    writeUp: [
      "The biggest trade of the season: a 3-for-3 where Ray sent Bijan Robinson, Chase Brown, and Jameson Williams to lanny for Amon-Ra St. Brown, Javonte Williams, and Blake Corum.",
      "Ray's side won almost every week. Javonte Williams has been the best player in the deal, including 33.3 in Week 12, and Corum kept scoring even after Ray traded him to Chris on Nov 24. Bijan has been lanny's best player, but nowhere near enough.",
      "The twist: in Week 13, Ray needed 7.89 from Javonte on Monday night to beat Isaiah and stay alive. Javonte scored 5.1. Week 14 was lanny's best week of the deal: Jameson Williams (28.0) and Chase Brown (20.5) helped him beat Danny and lock up the 5 seed. In Week 15 Corum (26.9) did most of the work for Chris, who doesn't count here, and Ray still leads 434.4 to 346.7. Ray is playing for 7th place, and lanny lost in Round 1 and plays for 5th. lanny is coping with a booster box.",
    ],
  },
  {
    id: "isaiah-daniel-oct-13",
    date: "2026-10-13",
    weeksCounted: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    sides: [
      {
        manager: "Isaiah",
        received: [{ name: "Bhayshul Tuten", position: "RB · JAX", weeklyPointsSinceTrade: [23.2, null, 30.4, 9.4, 19.8, 6.3, 0, 0, 15.4, 14.4], note: "Didn't play in Week 12" }],
      },
      {
        manager: "Daniel",
        received: [
          { name: "George Pickens", position: "WR · DAL", weeklyPointsSinceTrade: [9.8, 13.2, 5.8, 0, 36, 19.3, 8.2, 2.8, null, 11.0], note: "Out in Week 9, 36 in Week 10" },
        ],
      },
    ],
    verdict: "Isaiah",
    headline: "Tuten beats Pickens head to head, and Isaiah beats Daniel by 3.8.",
    writeUp: [
      "A straight swap: Isaiah sent George Pickens to Daniel for Bhayshul Tuten, Daniel's 3rd-round pick.",
      "Tuten started hot, including 30.4 in Week 8, and Isaiah led by 34 points at one point. Then Pickens scored 36.0 in Week 10, and Tuten hasn't played since Week 11. Daniel took the lead in Week 12. Then Tuten scored 15.4 on Monday night in Week 14 (on Isaiah's bench) while Pickens was on bye, and Isaiah went back in front. In Week 15 the two teams played each other in the Toilet Bowl, Tuten (14.4) outscored Pickens (11.0), and Isaiah won by 3.8. Isaiah leads 118.9 to 106.1.",
      "Danny says the peptides will win it back. Isaiah, a natural sub-200 pounds, says he'll take the lead however he can get it.",
    ],
  },
  {
    id: "andrew-nicholas-oct-6",
    date: "2026-10-06",
    weeksCounted: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    sides: [
      {
        manager: "Andrew",
        received: [
          { name: "Mike Evans", position: "WR · SF", weeklyPointsSinceTrade: [22.3, 10.9, 0, null, 0, 0, 19.9, 4.4, 7.4, 2.3, 13.1], note: "Scoreless in Weeks 9 and 10" },
          { name: "Jeremiyah Love", position: "RB · ARI", weeklyPointsSinceTrade: [2.2, 0, 0, 2.8, 0, 0, 0, 0, 0, null, 0], note: "On IR" },
        ],
      },
      {
        manager: "Nicholas",
        received: [
          { name: "Garrett Wilson", position: "WR · NYJ", weeklyPointsSinceTrade: [18.4, 5.9, 3.1, 11.3, 0, 10.6, 4.9, 8.9, null, 6.1, 15.2] },
          { name: "Quinshon Judkins", position: "RB · CLE", weeklyPointsSinceTrade: [6.0, 0, 25.9, 5.9, 5.5, 15.1, null, 8.6, 9.9, 0, 0] },
        ],
      },
    ],
    verdict: "Nicholas",
    headline: "Nicholas runs away with it. Andrew is presumably at the casino.",
    writeUp: [
      "A 2-for-2: Andrew sent Garrett Wilson and Quinshon Judkins to Nicholas for Mike Evans and Jeremiyah Love.",
      "Love went on IR almost right away and hasn't scored since. Evans scored 19.9 on Andrew's bench in Week 11, and when Andrew finally started him the next week, he scored 4.4. Judkins has been steady for Nicholas, including 25.9 in Week 7, from the bench, because the AI wasn't sure.",
      "Wilson caught a touchdown (15.2) in Nicholas's playoff win over Jonathan, and Nicholas leads 161.3 to 85.3. Andrew is in Round 2 of the Toilet Bowl and will find out whenever he next opens the app. Probably February.",
    ],
  },
  {
    id: "andrew-chris-oct-6",
    date: "2026-10-06",
    weeksCounted: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    sides: [
      {
        manager: "Andrew",
        received: [
          { name: "Denzel Boston", position: "WR · CLE", weeklyPointsSinceTrade: [12.12, 2.0, 3.7, 5.2, 11.3, 3.82, null, 0, 2.4, 1.7, 2.1] },
          { name: "Adonai Mitchell", position: "WR · NYJ", weeklyPointsSinceTrade: [0, 0, 0, 23.2, 0, 7.4, 3.5, 13, null, 6.6, 5.9], note: "Now on Isaiah's roster" },
        ],
      },
      {
        manager: "Chris",
        received: [
          { name: "Zach Charbonnet", position: "RB · SEA", weeklyPointsSinceTrade: [0, 0, 0, 3.4, 10.6, 11.9, null, 8.0, 28.0, 16.9, 8.2], note: "Traded to Daniel on Nov 24" },
        ],
      },
    ],
    verdict: "Andrew",
    headline: "Charbonnet scores 28, for Daniel. Chris's long-term vision remains very long-term.",
    writeUp: [
      "Chris gave up rookie WR Denzel Boston and Adonai Mitchell for Zach Charbonnet, who was still on the PUP list. Andrew dropped Mitchell soon after, and Mitchell scored 23.2 on waivers in Week 8. He now plays for Isaiah.",
      "Charbonnet came back in Week 8 and got better every week. Then Chris traded him to Daniel on Nov 24, and Charbonnet scored 28.0 for Daniel in Week 13.",
      "Andrew leads 103.94 to 87.0. Charbonnet scored another 8.2 for Daniel in Week 15, and Mitchell scored 5.9 on Isaiah's bench. That's called selling high, Chris. Or low. One of those. Either way, you're amazing.",
    ],
  },
  {
    id: "ray-nicholas-oct-2",
    date: "2026-10-02",
    weeksCounted: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    sides: [
      {
        manager: "Raymond",
        received: [
          { name: "Ollie Gordon II", position: "RB · MIA", weeklyPointsSinceTrade: [17.5, 17.8, null, 19.8, 8.9, 7.4, 13.5, 8.2, 13.8, 4.1, 0, 0], note: "Traded to Chris on Nov 24" },
          { name: "Kenyon Sadiq", position: "TE · NYJ", weeklyPointsSinceTrade: [0, 0, 1.7, 0.6, 2.7, 5.9, 0.3, 4, 0.9, null, 2.4, 12.3], note: "Since dropped" },
        ],
      },
      {
        manager: "Nicholas",
        received: [
          { name: "Stefon Diggs", position: "WR · WAS", weeklyPointsSinceTrade: [4.0, 0, 11.9, null, 11.3, 5.6, 15.3, 5.5, 8.1, 4.0, 5.3, 8.9], note: "Bye in Week 7" },
          { name: "Noah Fant", position: "TE · NO", weeklyPointsSinceTrade: [0, 0.7, 0, 1.1, null, 1.7, 0, 2.4, 0.9, 9.0, 0, 0.7], note: "Since dropped" },
        ],
      },
    ],
    verdict: "Raymond",
    headline: "The most lopsided trade of the season, for a team that isn't in the playoffs.",
    writeUp: [
      "The first trade of the year: Ray, fleecing a new guy, sent Stefon Diggs and Noah Fant to Nicholas for Ollie Gordon II and Kenyon Sadiq.",
      "Gordon became Miami's lead back almost immediately and carried Ray's side. Both tight ends were dropped within weeks. Ray traded Gordon to Chris on Nov 24, and it still counts here.",
      "Ray leads 141.8 to 96.4. Sadiq, long since dropped, scored 12.3 on waivers in Week 15, and it still counts for Ray. Every trade Ray has won is now a trophy for a Toilet Bowl team. Fuck Ray.",
    ],
  },
];
