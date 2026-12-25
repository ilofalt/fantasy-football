// Text for each manager's trading card (Trading Cards tab). Stats on the card
// come from the standings and league history; this is just the flavor. Keep it
// harmless. Every current manager needs an entry. Written for the 2026 season through Week 15 (Dec 24).

export interface CardText {
  /** Shown under the name, like a player's position. */
  position: string;
  ability: { name: string; text: string };
  weakness: string;
  /** One line of flavor text at the bottom of the front. */
  flavor: string;
}

export const CARD_TEXT: Record<string, CardText> = {
  Matthew: {
    position: "First-Time Playoff Guy",
    ability: {
      name: "Eight Straight",
      text: "Won eight in a row, tying the league record, and went 12-2: the most wins in league history.",
    },
    weakness: "Week 14, when Isaiah of all people beat him by 57.34. Settling down.",
    flavor: "First playoffs ever, as the 1 seed. Still reading up on what a bye is.",
  },
  Ethan: {
    position: "Chrome Dome",
    ability: {
      name: "Solar Flare",
      text: "Blinds the league for 15 weeks: 1,868.74 points, the most in the league, from its best draft.",
    },
    weakness: "Overcast days. A 9-5 record that doesn't match the points. Buying his own casino chips.",
    flavor: "Needs 226.17 in two weeks for the points record. Already posted the deadlift.",
  },
  Jonathan: {
    position: "PPR Merchant",
    ability: {
      name: "Title Defense",
      text: "Won it all last year. Went 8-6 and made the playoffs again, which in PPR would've been 10-4.",
    },
    weakness: "Nicholas's chatbot, which knocked him out in the quarterfinals. The bench press.",
    flavor: "Defending champ, now playing for 5th. Says the scoring settings were rigged.",
  },
  Zachary: {
    position: "Officer of the League",
    ability: {
      name: "Traffic Stop",
      text: "Pulled lanny over in the quarterfinals and wrote him up, 121.98 to 114.70.",
    },
    weakness: "Ethan's glare, which he faces in the semifinals. Trading with lanny.",
    flavor: "Zero trades this year. The Lamar Jackson case is still open.",
  },
  lanny: {
    position: "Card Collector",
    ability: {
      name: "Chase Card",
      text: "Pulled Jordan Love in round 14, the biggest draft steal in league history.",
    },
    weakness: "Rashee Rice, the worst healthy pick ever. Zachary, in the quarterfinals. A dead vape.",
    flavor: "Had his Jordan Love graded a 10. Won't let anyone touch it.",
  },
  Nicholas: {
    position: "Prompt Engineer",
    ability: {
      name: "Ask the Chatbot",
      text: "76 pickups this season, the most anyone has ever made. The AI does not sleep.",
    },
    weakness: "Usage limits. The gym, which he has never been to. Trade offers anyone would accept.",
    flavor: "First season in the league, already in the semifinals. The chatbot wants a raise.",
  },
  Isaiah: {
    position: "Site Admin, Victim Weight",
    ability: {
      name: "Giant Killer",
      text: "Beat 12-2 Matthew by 57.34 in Week 14. Then remembered he was 6-8.",
    },
    weakness: "First-round running backs (De'Von Achane: 21.1 points). Anyone over 200 pounds.",
    flavor: "Built this whole website this season. Has the free time. Playing for 7th.",
  },
  Andrew: {
    position: "Car Guy",
    ability: {
      name: "Autopilot",
      text: "Made 7 pickups all season and let the lineup drive itself. Mostly into walls.",
    },
    weakness: "The waiver wire. The casino, which he never leaves.",
    flavor: "The worst all-play team this year, by a lot. Has the car, though.",
  },
  Raymond: {
    position: "Paper Tiger",
    ability: {
      name: "Projected Win",
      text: "3rd-best all-play record in the league. Went 5-9 and missed the playoffs for the first time.",
    },
    weakness: "Sundays. Mondays. Staying until the end of anything. Running, the new hobby. Fuck Ray.",
    flavor: "Set the record for the most points in a regular-season loss (145.32). Of course he did.",
  },
  Chris: {
    // Chris gets the supportive version, plus the complaining (the user's call, Dec 24).
    position: "Visionary GM (self-appointed)",
    ability: {
      name: "Big Brain",
      text: "Four trades this season, the most in the league. Won the biggest by 95 points.",
    },
    weakness:
      "None. Chris is flawless. A generational talent. Truly a gift to this league. Will complain about this card.",
    flavor: "Won his last three regular-season games. The front office is calling it momentum.",
  },
  Noah: {
    position: "Dynasty GM",
    ability: {
      name: "Five-Year Plan",
      text: "Drafted the worst class in the league this year. Says it peaks in 2028.",
    },
    weakness: "This season. All of it.",
    flavor: "4-10. His brother is in the semifinals. Noah is in the Toilet Bowl.",
  },
  Daniel: {
    position: "Peptide Dealer",
    ability: {
      name: "Enhanced",
      text: "Started 0-7, the worst start in league history, then went 5-2. Credits the peptides.",
    },
    weakness: "Results not typical. Not approved by any agency.",
    flavor: "Lost in the Toilet Bowl by 3.80. Says the BPC-157 needs another week. Says a lot of things.",
  },
};
