import { isBye } from "@/content/nflSchedule";
import { weeklyData } from "@/content/weekly";
import { withPoints, type TradeSource } from "@/lib/trades/points";
import type { Trade } from "@/lib/trades/types";

// Every trade in the 2026 league, newest first. Points are Yahoo fantasy
// points in league scoring, per NFL week, counted from `fromWeek` (the first
// week each player could score for his new team) through the newest weekly
// file. They come from the weekly files by themselves (src/lib/trades/points.ts);
// a player's `points` are only the weeks those can't give: a week he wasn't
// on anyone's roster. `toWeek` ends a trade early: Week 17's games just for fun (Isaiah vs Jonathan,
// Raymond vs lanny) don't count here, so a trade with one of those four in it stops at Week 16 for both sides.
//
// Last updated: Week 16 final, checked for stat corrections, write-ups refreshed before Week 17 (Dec 31, 2026).
export const TRADES_UPDATED = "Week 16 final · Thu Dec 31, 2026";

export const tradeSources: TradeSource[] = [
  {
    id: "daniel-chris-nov-24",
    date: "2026-11-24",
    fromWeek: 12,
    sides: [
      {
        manager: "Chris",
        received: [{ name: "DJ Moore", position: "WR · BUF" }],
      },
      {
        manager: "Daniel",
        received: [{ name: "Zach Charbonnet", position: "RB · SEA" }],
      },
    ],
    verdict: "Daniel",
    headline: "Daniel leads by 0.8 with one week left, and his guy is on the bench.",
    writeUp: [
      "Chris sent Zach Charbonnet to Daniel for DJ Moore, three hours after his trade with Ray. Chris had taken Charbonnet from Andrew in October while he was still on the PUP list, waited for him to win a starting job, then traded him away.",
      "Charbonnet's 28.0 in Week 13 (111 yards, two touchdowns) won Daniel that game. Then the trade turned. Moore scored 16.5, 26.3, and 12.0 the last three weeks, and Charbonnet sat out Week 16. Daniel leads 61.1 to 60.3, and going into Week 17 Moore is in Chris's lineup and Charbonnet is on Daniel's bench. Daniel says the peptides are kicking in any day now.",
      "Chris insists this was all part of the plan, and we absolutely, definitely believe him. Visionary stuff, Chris. Truly.",
      "If it never happened: Daniel starts Rico Dowdle instead of Charbonnet in Week 13, loses to Jonathan, and finishes 4-10. For Chris, not one game changes, which is roughly what Chris contributes at work in a given week.",
    ],
  },
  {
    id: "chris-raymond-nov-24",
    date: "2026-11-24",
    fromWeek: 12,
    toWeek: 16,
    sides: [
      {
        manager: "Chris",
        received: [
          { name: "Caleb Williams", position: "QB · CHI" },
          { name: "Blake Corum", position: "RB · LAR" },
          { name: "Ollie Gordon II", position: "RB · MIA", note: "On IR in Week 15" },
        ],
      },
      {
        manager: "Raymond",
        received: [{ name: "Josh Allen", position: "QB · BUF" }],
      },
    ],
    verdict: "Chris",
    headline: "Chris wins it by 104. Josh Allen helped send him to the Toilet Bowl final anyway.",
    writeUp: [
      "A 3-for-1: Ray sent Caleb Williams, Blake Corum, and Ollie Gordon II to Chris for Josh Allen. Corum and Gordon were the two best things Ray got out of his earlier trades.",
      "It turned right away. Williams (25.8) and Corum (31.0) scored 56.8 in their first week with Chris, while Ray started Allen (7.54) over Jared Goff (17.32) and lost to Matthew. Allen has scored at least 25 every week since, but it's still one guy against three: Chris wins it 235.98 to 132.04. Ray's Week 17 game is just for fun, so that's the final.",
      "Allen got the last word. In Week 15 he threw four touchdowns (35.04) and Ray beat Chris in the Toilet Bowl bracket, then he threw three more to beat Isaiah for 7th. Chris plays Andrew this week for last place, with all three of the players he won in his lineup. Leadership is about who you bring with you. Fuck Ray.",
      "If it never happened: Ray keeps Williams and Corum, puts up 163.5 to beat Matthew in Week 12, and finishes 6-8 as the 7 seed, one spot out of the playoffs instead of three. Chris loses to Ethan in Week 13 and finishes 5-9. Ray traded away the win and was home before anyone could tell him.",
    ],
  },
  {
    id: "nicholas-chris-oct-28",
    date: "2026-10-28",
    fromWeek: 8,
    sides: [
      {
        manager: "Nicholas",
        received: [
          {
            name: "DeMario Douglas",
            position: "WR · NE",
            points: { 8: 15.1, 13: 9.6, 14: 6.6, 15: 3.5, 16: 0.3 },
            note: "Since dropped",
          },
        ],
      },
      {
        manager: "Chris",
        received: [{ name: "Josh Downs", position: "WR · IND" }],
      },
    ],
    verdict: "Chris",
    headline: "Nicholas got a player and cut him before he played a game. Chris wins by default.",
    writeUp: [
      "A one-for-one: Nicholas sent Josh Downs to Chris for DeMario Douglas. Downs was Chris's own 9th-round pick, and Chris had dropped him a week earlier, which is the kind of move only a genius understands.",
      "Nicholas dropped Douglas three days later, right before Douglas scored 15.1, so none of Douglas's points ever counted for him. Zachary picked him up for a month. He's a free agent now.",
      "Chris leads 57.22 to 49.70, but he started Downs only three times. His best week, 13.2, was on the bench. His next best, 13.02, came in Chris's Week 13 win over Ethan. Somebody get this man a headset and a contract extension. He'd finally have a job we could see him doing.",
      "If it never happened: not one game changes for either team. The only real difference was Week 14, when Downs started over Jacory Croskey-Merritt and cost Chris about 16 points in a game he won anyway. The AI that sets Nicholas's lineup rates it a neutral transaction.",
    ],
  },
  {
    id: "ray-lanny-oct-14",
    date: "2026-10-14",
    fromWeek: 6,
    toWeek: 16,
    sides: [
      {
        manager: "Raymond",
        received: [
          { name: "Amon-Ra St. Brown", position: "WR · DET", note: "Bye in Week 6" },
          { name: "Javonte Williams", position: "RB · DAL" },
          { name: "Blake Corum", position: "RB · LAR", note: "Traded to Chris on Nov 24" },
        ],
      },
      {
        manager: "lanny",
        received: [
          { name: "Bijan Robinson", position: "RB · ATL" },
          { name: "Chase Brown", position: "RB · CIN", note: "Bye in Week 6" },
          { name: "Jameson Williams", position: "WR · DET", note: "Bye in Week 6" },
        ],
      },
    ],
    verdict: "Raymond",
    headline: "The biggest trade of the season: Ray wins it by 109 and nobody made the final.",
    writeUp: [
      "A 3-for-3: Ray sent Bijan Robinson, Chase Brown, and Jameson Williams to lanny for Amon-Ra St. Brown, Javonte Williams, and Blake Corum.",
      "Ray's side outscored lanny's in nine of the 11 weeks since. Corum has the most points in the deal (181.6), and more than half of them came for Chris after Ray traded him on Nov 24. Javonte Williams is next (153.5), including 33.3 in Week 12. Bijan leads lanny's side with 134.9. Ray wins it 467.7 to 358.7, the biggest margin of any trade this season.",
      "It didn't save him. In Week 13 Ray needed 7.89 from Javonte on Monday night to beat Isaiah and stay alive, and Javonte scored 5.1. lanny's best week came right after: Jameson Williams (28.0) and Chase Brown (20.5) beat Daniel and locked up the 5 seed. They play each other in Week 17 for nothing at all, so it doesn't count here either. Ray finished 7th, lanny 5th, and lanny is coping with a booster box.",
      "If it never happened: lanny beats Jonathan in Week 12 (142.32 to 122.74), finishes 9-5, and is the 3 seed instead of the 5. Ray got 41 more lineup points out of it before he moved Corum, and the exact same 5-9. lanny is grading this trade a PSA 1.",
    ],
  },
  {
    id: "isaiah-daniel-oct-13",
    date: "2026-10-13",
    fromWeek: 6,
    toWeek: 16,
    sides: [
      {
        manager: "Isaiah",
        received: [{ name: "Bhayshul Tuten", position: "RB · JAX", note: "Didn't play in Weeks 12 and 13" }],
      },
      {
        manager: "Daniel",
        received: [{ name: "George Pickens", position: "WR · DAL", note: "Out in Week 9, 36 in Week 10" }],
      },
    ],
    verdict: "Isaiah",
    headline: "Isaiah wins it by 1.5 after 11 weeks, 131.9 to 130.4.",
    writeUp: [
      "A straight swap: Isaiah sent George Pickens to Daniel for Bhayshul Tuten, Daniel's 3rd-round pick.",
      "Isaiah led by 34 through Week 9, thanks to Tuten's 30.4 the week before. Pickens scored 36.0 in Week 10, Tuten missed Weeks 12 and 13, and Daniel took the lead. Tuten came back with 15.4 on Isaiah's bench while Pickens was on bye, and Isaiah went in front again. In Week 15 they met in the Toilet Bowl bracket, Tuten outscored Pickens by 3.4, and Isaiah won the game by 3.8.",
      "Pickens caught two touchdowns (24.3) in Week 16, and Tuten ran one in (13.0). That's the final: Isaiah's Week 17 game is just for fun, so this trade stops at Week 16 and he wins it by 1.5. It's the closest thing to a fair fight Isaiah has been in at his weight.",
      "If it never happened: both records stay the same, but the games move. Isaiah wins the Week 9 game against Daniel he lost by 0.82, then loses to Ray in Week 13. Daniel beats Chris in Week 7 and loses that Week 9 game instead.",
    ],
  },
  {
    id: "andrew-nicholas-oct-6",
    date: "2026-10-06",
    fromWeek: 5,
    sides: [
      {
        manager: "Andrew",
        received: [
          { name: "Mike Evans", position: "WR · SF", note: "Didn't play in Week 16" },
          { name: "Jeremiyah Love", position: "RB · ARI", note: "On IR in Weeks 11 to 15" },
        ],
      },
      {
        manager: "Nicholas",
        received: [
          { name: "Garrett Wilson", position: "WR · NYJ" },
          { name: "Quinshon Judkins", position: "RB · CLE", note: "Out in Weeks 14 and 15" },
        ],
      },
    ],
    verdict: "Nicholas",
    headline: "Nicholas wins it by 89. It cost Andrew two games and a shot at the playoffs.",
    writeUp: [
      "A 2-for-2: Andrew sent Garrett Wilson and Quinshon Judkins to Nicholas for Mike Evans and Jeremiyah Love.",
      "Love scored 5.0 points in his first 11 weeks with Andrew. He finally had a real game in Week 16 (12.8), on the bench. Evans scored 22.3 in his first week and 19.9 on the bench in Week 11, and hasn't topped 13.1 as a starter since. Judkins's best week for Nicholas, 25.9, was on the bench too, because the AI wasn't sure.",
      "Wilson was the prize: a touchdown (15.2) in Nicholas's playoff win over Jonathan, then 126 yards and another (21.1) in his semifinal loss. Nicholas leads 186.9 to 98.1 and plays Zachary for 3rd. Andrew plays Chris for last, with Love in his lineup. He'll find out how it went next time he's done washing the car.",
      "If it never happened, Andrew goes 7-7: Judkins and Wilson beat Matthew for him in Week 7 and Nicholas in Week 12. That's the 7 seed instead of the 11, the first team out. Nicholas falls to 7-7 and still gets in as the 6 seed. Andrew gave away two wins in one trade, and his lineup was on autopilot for both.",
    ],
  },
  {
    id: "andrew-chris-oct-6",
    date: "2026-10-06",
    fromWeek: 5,
    sides: [
      {
        manager: "Andrew",
        received: [
          { name: "Denzel Boston", position: "WR · CLE" },
          {
            name: "Adonai Mitchell",
            position: "WR · NYJ",
            points: { 5: 0, 6: 0, 7: 0, 8: 23.2 },
            note: "Now on Isaiah's roster",
          },
        ],
      },
      {
        manager: "Chris",
        received: [{ name: "Zach Charbonnet", position: "RB · SEA", note: "Traded to Daniel on Nov 24" }],
      },
    ],
    verdict: "Andrew",
    headline: "Andrew leads by 33. Only one of the three players is still where he was sent.",
    writeUp: [
      "Chris gave up rookie WR Denzel Boston and Adonai Mitchell for Zach Charbonnet, who was still on the PUP list. Andrew never kept Mitchell, who scored 23.2 on waivers in Week 8 and has been on Isaiah's roster since Week 9.",
      "Charbonnet scored 25.9 for Chris in four weeks. Then Chris traded him to Daniel on Nov 24, and he's scored 61.1 since, 28.0 of it in Week 13. That's called selling high, Chris. Or low. One of those. Either way, you're amazing.",
      "Andrew leads 119.84 to 87.0. Only 60.24 of that is Boston, the one player from this trade still on the team that got him, and his best week (15.9, in Week 16) was on Andrew's bench. This week Andrew and Chris play each other in the Toilet Bowl final.",
      "If it never happened: Chris starts Boston over Omar Cooper Jr. in Week 7 and loses to Daniel by 15 instead of winning by 0.12, so the trade won Chris a game by taking away a player he'd have started. Without it he's 5-9 and the 11 seed. Andrew keeps Charbonnet, beats Zachary in Week 13, and finishes 6-8.",
    ],
  },
  {
    id: "ray-nicholas-oct-2",
    date: "2026-10-02",
    fromWeek: 4,
    toWeek: 16,
    sides: [
      {
        manager: "Raymond",
        received: [
          {
            name: "Ollie Gordon II",
            position: "RB · MIA",
            note: "Traded to Chris on Nov 24",
          },
          {
            name: "Kenyon Sadiq",
            position: "TE · NYJ",
            points: { 6: 1.7, 7: 0.6, 8: 2.7, 9: 5.9, 10: 0.3, 11: 4, 12: 0.9, 14: 2.4, 15: 12.3, 16: 4 },
            note: "Since dropped",
          },
        ],
      },
      {
        manager: "Nicholas",
        received: [
          { name: "Stefon Diggs", position: "WR · WAS", note: "Bye in Week 7" },
          {
            name: "Noah Fant",
            position: "TE · NO",
            points: { 5: 0.7, 6: 0, 7: 1.1, 9: 1.7, 10: 0, 11: 2.4, 12: 0.9, 13: 9, 14: 0, 15: 0.7, 16: 4.1 },
            note: "Since dropped",
          },
        ],
      },
    ],
    verdict: "Raymond",
    headline: "Ray wins the first trade of the year by 56, and it didn't change a single game.",
    writeUp: [
      "The first trade of the season: Ray, fleecing a new guy, sent Stefon Diggs and Noah Fant to Nicholas for Ollie Gordon II and Kenyon Sadiq.",
      "Gordon became Miami's lead back almost immediately and scored 93.1 for Ray. Ray traded him to Chris on Nov 24, and his 31.7 since then still counts here. Diggs has scored 81.1 for Nicholas and is on his bench this week. Both tight ends were dropped after a week or two.",
      "Ray wins it 157.9 to 101.7, final because his Week 17 game is just for fun. He's ahead in two of his three trades this year, and he finished 7th. He'd explain how, but he already left.",
      "If it never happened: not a single game changes for either team. Gordon outscored Diggs and Fant, but in Ray's lineup he mostly started over Cam Skattebo, who would have scored more, so through Week 11 the trade cost Ray 7 points. He won the trade and lost points on it.",
    ],
  },
];

export const trades: Trade[] = tradeSources.map((t) => withPoints(t, weeklyData, isBye));
