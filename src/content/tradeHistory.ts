import type { NewsArticle } from "./news";

// Track Trades' all-time story: the best and worst traders since 2022. The numbers are careerTrades and careerLedger
// (src/lib/trades/career.ts) over public/seasons and this season's trades; a test checks every one of them. After a
// later week is final, set TRADE_HISTORY_THROUGH to it and the test says which numbers moved.

/** The last week of this season that's counted. */
export const TRADE_HISTORY_THROUGH = 16;

export const tradeHistory: NewsArticle = {
  id: "best-and-worst-traders",
  category: "Feature",
  title: "The best and worst traders in league history",
  dek: "Every trade since 2022, added up. Chris is the best. Zachary is the worst, and most of it was one phone call.",
  date: "2026-12-31",
  paragraphs: [
    'How we counted: each side gets the points its new players scored while on its roster, bench included, from the trade through the end of that season (Week 16 for this one). Unlike the leaderboard above, a player who gets dropped or traded again stops counting. Games are regular-season wins his trades got him minus the ones they cost him, worked out the same way as "If this trade never happened" below. Vetoed trades don\'t count, and neither does the one lanny and Jonathan undid the next day in 2024.',
    "Chris is the best trader this league has had: +556.90 points in 10 trades, 7-3, and four extra wins. He got Mike Evans for two weeks of Will Levis, Rhamondre Stevenson for a kicker, and Bijan Robinson and Bucky Irving for Saquon Barkley. He'd want everyone to know he only does this to help his friends grow.",
    "The best single trade belongs to lanny. Sending Lamar Jackson to Zachary in 2025 for Drake Maye, Javonte Williams, and Brock Bowers won him 471.61 points and six games. Take that one away and lanny is −59.52 for his career. One great pull and a binder full of commons.",
    "Zachary was on the other end of it, and he's the worst: −585.99 in nine trades, 3-6. Without the Lamar trade he'd be −114.38, which is just bad. Officer Zachary has now been the victim, the witness, and the getaway driver.",
    "Isaiah is right behind him at −517.66, with the most trades (12) and the most lost (7). Somehow those trades also won him five more games than they cost him, 2nd to lanny. He loses the weigh-in and wins the fight.",
  ],
  list: [
    {
      label: "1. Chris · +556.90 · 7-3 · 4 games won",
      detail:
        "Best: Mike Evans and Derek Carr from Matthew in 2023, +145.35. He's never lost one by more than 36 points.",
    },
    {
      label: "2. Jonathan · +452.09 · 3-0 · 4 games lost",
      detail:
        "Never lost a trade. Best: Jayden Daniels and Marvin Harrison Jr. from lanny in 2024, +174.35. But the players he gave up would have won him four more games, so he keeps winning on paper.",
    },
    {
      label: "3. lanny · +412.09 · 3-3 · 7 games won",
      detail: "Best: the Lamar trade, +471.61. Worst: sending Jonathan Jayden Daniels in 2024, −174.35.",
    },
    {
      label: "4. Abiy · +211.50 · 2-0 · 2 games won",
      detail: "Two trades, both with Isaiah, both wins. Sam LaPorta and Jerome Ford in 2023 were worth +162.40.",
    },
    {
      label: "5. Nicholas · +21.28 · 1-2 · 1 game won",
      detail:
        "Three trades in his first season. Garrett Wilson and Quinshon Judkins from Andrew made up for the other two.",
    },
    {
      label: "6. Daniel · −0.70 · 1-1 · 1 game won",
      detail:
        "Two trades, both this year, decided by 1.50 and 0.80. The most even trader in the league. It's the peptides.",
    },
    {
      label: "7. Raymond · −53.49 · 3-5 · 1 game won",
      detail:
        "Best: Terry McLaurin and Diontae Johnson from Zachary in 2024, +173.90, on his way to the title. Worst: Josh Allen to Chris this year, −103.94. Fuck Ray.",
    },
    {
      label: "8. Andrew · −54.46 · 1-1 · 3 games lost",
      detail: "Went four seasons without a trade, finally made two this year, and they cost him three games.",
    },
    {
      label: "9. Ethan · −68.20 · 1-2 · no games either way",
      detail:
        "Three small ones. The worst was Baker Mayfield from Isaiah in 2025, −77.00, and it still won him a game.",
    },
    {
      label: "10. Matthew · −373.36 · 3-3 · 2 games lost",
      detail:
        "Worst: Jaylen Waddle and J.K. Dobbins to Zachary for two weeks of Tyreek Hill in 2025, −203.57. He's much better on the waiver wire.",
    },
    {
      label: "11. Isaiah · −517.66 · 5-7 · 5 games won",
      detail:
        "Best: Justin Herbert and David Montgomery from Zachary in 2023, +112.70. Worst: Travis Kelce and Dalvin Cook from lanny one day earlier, −191.76.",
    },
    {
      label: "12. Zachary · −585.99 · 3-6 · 2 games lost",
      detail:
        "Best: Waddle and Dobbins from Matthew in 2025, +203.57, three days after the Lamar trade. Worst: the Lamar trade.",
    },
    { label: "Never traded: Varron and Noah", detail: "Can't lose one if you never make one." },
  ],
};
