import { hashOf, pickFitting, tierOf, type RoastTier } from "./roasts";

// The roast at the end of a mistake alert: your opponent's player lost a fumble, threw an interception or
// missed a kick, and the note is about the opponent (whose player it was). Like the touchdown roasts it gets
// harsher the worse that opponent is doing: a light jab while he's ahead or close, meaner when he's behind, no
// mercy in a blowout. A few are about the particular matchup (VS), mixed in with the usual ones. They work
// for any of the mistakes, so the alert's first line says which it was.

type Lines = Record<string, string[]>;

/** He's ahead, or behind by less than 10. */
const CLOSE: Lines = {
  Matthew: [
    "Matthew's guy fumbled. Even his players can't hold on to anything.",
    "Matthew's player gave it away. Commitment issues run through the whole roster.",
    "Matthew fumbled the moment. Rookie, meet the playoffs.",
    "Matthew's guy let it slip. Matthew knows the feeling.",
    "Matthew's player coughed it up. Too busy looking at the cheerleaders.",
    "Matthew's still in it, just a little lighter now.",
  ],
  Ethan: [
    "Ethan's guy couldn't hold on. Weak grip, like Ethan's bench.",
    "Ethan's player dropped it like Ethan drops the bar at 185.",
    "Ethan's guy gave it away. Ethan gives away nothing, not even chips.",
    "Ethan's player blew it. Post it on IG, Ethan, nobody's watching anyway.",
    "Ethan's guy slipped up. The glare off Ethan's head must have blinded him.",
    "Ethan's player put it on the ground. At least somebody on that team picks things up.",
  ],
  Andrew: [
    "Andrew's guy made a bad bet. Runs in the family.",
    "Andrew's player gave it back to the house.",
    "Andrew's guy threw it away like Andrew throws away a paycheck at the tables.",
    "Andrew's player crapped out. Andrew's used to it.",
    "Andrew set his lineup on autopilot and autopilot just fumbled.",
    "Andrew's player went all in on a bad read.",
  ],
  Nicholas: [
    "Nick's guy gave it away for nothing. Like one of Nick's trade offers.",
    "Nick's player fumbled. The chatbot didn't see that coming.",
    "Nick's guy coughed it up. Nobody on that team lifts, it shows.",
    "Nick's player made an offer to the other team. At least someone accepted.",
    "Nick asked the AI what to do. The AI said fumble.",
    "Nick's guy dropped it. Weak arms, weak trade offers.",
  ],
  Isaiah: [
    "Isaiah's guy blew it. Too busy building a website to coach him.",
    "Isaiah's player gave it away. Isaiah has the free time to watch it again.",
    "Isaiah's guy coughed it up. Under 200 pounds of team.",
    "Isaiah's player turned it over. Should've added a feature for holding on.",
    "Isaiah's guy fumbled. No job, and no ball security either.",
    "Isaiah's player gave it away. Somebody file a bug report.",
  ],
  Raymond: [
    "Ray's guy left early too. Couldn't even hang on to the ball.",
    "Ray's player gave it away. Paper tiger, paper hands.",
    "Ray's guy fumbled. Probably out for a run.",
    "Ray's player checked out of the play like Ray checks out of the party.",
    "Ray's guy gave it up. Like Ray gives up on staying out past 10.",
    "Fuck Ray. And his player.",
  ],
  Noah: [
    "Noah's guy gave it away. Not much of a dynasty.",
    "Noah's player turned it over. Zachary's laughing somewhere.",
    "Noah's guy fumbled. That's not a long-term asset.",
    "Noah's player gave it away. Rebuild year starts now.",
    "Noah's guy coughed it up. Even the brother's embarrassed.",
    "Noah's player blew it. Sell high, Noah, if anyone's buying.",
  ],
  Zachary: [
    "Zachary's guy turned it over. Officer, that's evidence.",
    "Zachary's player gave it up without a warrant.",
    "Zachary's guy fumbled. Somebody read him his rights.",
    "Zachary's player gave it away. Noah's taking notes.",
    "Zachary's guy coughed it up. Not exactly protect and serve.",
    "Zachary's player gave it away. Book him, Danno.",
  ],
  Daniel: [
    "Daniel's guy gave it away. Should've sold him a peptide for grip strength.",
    "Daniel's player blew it. No supplement fixes that.",
    "Daniel's guy fumbled. Results may vary, says the label.",
    "Daniel's player turned it over. Not FDA approved.",
    "Daniel's guy coughed it up. Side effects include fumbling.",
    "Daniel's player gave it away. Refunds not available.",
  ],
  Chris: [
    "Chris's guy gave it away, but in a visionary sort of way.",
    "Chris's player turned it over. Chris will be complaining about this one for weeks.",
    "Chris's guy fumbled. Bold strategy from the genius GM.",
    "Chris's player gave it away. Chris was at work, allegedly.",
    "Chris's guy coughed it up. Expect a long group text about the refs.",
    "Chris's player blew it. A true visionary sees the long game.",
  ],
  Jonathan: [
    "Jon's guy had a wardrobe malfunction with the ball.",
    "Jon's player gave it away. Too old for this, like Jon and flag football.",
    "Jon's guy coughed it up. All deadlift, no hands.",
    "Jon's player exposed himself out there. Jon would know.",
    "Jon's guy fumbled. Should've stuck to PPR.",
    "Jon's player blew it. Pull it together, like Jon's pants.",
  ],
  lanny: [
    "lanny's guy gave it away. Not a rare card.",
    "lanny's player turned it over. Common, not holo.",
    "lanny's guy fumbled. Too busy hitting the vape.",
    "lanny's player blew it. Graded a 3.",
    "lanny's guy coughed it up. Lot of that going around on lanny's team.",
    "lanny's player gave it away. A Magikarp of a play.",
  ],
};

/** Behind by 10 to 30. */
const BEHIND: Lines = {
  Matthew: [
    "Matthew's losing and now his guy can't hold on. Story of Matthew's love life.",
    "Matthew's behind and fumbling. Can't close, on the field or at the bar.",
    "Matthew's guy gave it away. Matthew's going home alone tonight, in every sense.",
    "Matthew's trailing and his players are as reliable as Matthew is on a second date.",
    "Matthew's behind and bleeding points. First playoffs, first heartbreak.",
    "Matthew's guy fumbled. The rookie wall is real.",
  ],
  Ethan: [
    "Ethan's behind and his guy dropped it. Like Ethan's max.",
    "Ethan's trailing. His player's grip is as weak as Ethan's bench numbers.",
    "Ethan's behind and giving it away. Ethan never gives anything away, ask the casino.",
    "Ethan's down and fumbling. Go post a PR about it, Ethan.",
    "Ethan's trailing. His player's got the same strength as Ethan's IG engagement.",
    "Ethan's behind. Even the bald spot looks worried.",
  ],
  Andrew: [
    "Andrew's behind and his guy just threw the money away. Classic Andrew.",
    "Andrew's down and doubling down on mistakes.",
    "Andrew's trailing. The house always wins, and today you're the house.",
    "Andrew's behind. Can't get him out of the casino, can't get his guys to hold the ball.",
    "Andrew's losing and chasing it. That's how they get you, Andrew.",
    "Andrew's behind and his lineup's on autopilot straight into a wall.",
  ],
  Nicholas: [
    "Nick's behind and his guy just made a worse offer than Nick does.",
    "Nick's trailing. Not even the chatbot can trade out of this.",
    "Nick's behind and giving it away. Nobody accepts Nick's offers, but the defense did.",
    "Nick's losing. Maybe ask ChatGPT how to hold a football.",
    "Nick's behind and fumbling. Doesn't lift, doesn't hold on.",
    "Nick's trailing. Atrocious trade offer, atrocious turnover.",
  ],
  Isaiah: [
    "Isaiah's behind and his guy's giving it away. Isaiah should've spent less time on the site.",
    "Isaiah's trailing. He'll fix it in the next deploy, surely.",
    "Isaiah's behind and fumbling. Unemployed and unlucky.",
    "Isaiah's losing. Built the whole site and still can't build a lineup.",
    "Isaiah's behind. Under 200 pounds and under 100 points.",
    "Isaiah's trailing and his players are as productive as Isaiah's weekdays.",
  ],
  Raymond: [
    "Ray's behind and his guy just gave up. Ray's been training for this.",
    "Ray's trailing. Paper tiger, wet paper.",
    "Ray's behind and fumbling. Ray's probably already gone home.",
    "Ray's losing. Run, Ray. You're good at that now.",
    "Ray's behind and his guy left the ball behind. Like Ray leaves the party.",
    "Ray's trailing. Fuck Ray, as is tradition.",
  ],
  Noah: [
    "Noah's behind and his guy's giving it away. Dynasty in decline.",
    "Noah's trailing. Zachary's going to bring this up at Thanksgiving.",
    "Noah's behind and fumbling. That's a five-year rebuild.",
    "Noah's losing. Planning for the future because the present is bad.",
    "Noah's behind. Not exactly a dynasty, more of a phase.",
    "Noah's trailing and bleeding. Next year, Noah. Always next year.",
  ],
  Zachary: [
    "Zachary's behind and his guy just turned himself in.",
    "Zachary's trailing. That's a moving violation.",
    "Zachary's behind and fumbling. Officer Zachary's dropping the case too.",
    "Zachary's losing. Noah's going to hear about this, and enjoy it.",
    "Zachary's behind. Somebody call it in, he's down bad.",
    "Zachary's trailing. Not even the badge can get him out of this one.",
  ],
  Daniel: [
    "Daniel's behind and his guy's giving it away. No peptide for this.",
    "Daniel's trailing. Hard to sell a comeback, even for Daniel.",
    "Daniel's behind and fumbling. Consult your doctor, Daniel.",
    "Daniel's losing. The product isn't working.",
    "Daniel's behind. Should've injected some ball security.",
    "Daniel's trailing. Buyer's remorse all over this lineup.",
  ],
  Chris: [
    "Chris's behind and his guy's giving it away. A visionary move, surely.",
    "Chris is trailing. Brace for the complaints.",
    "Chris's behind and fumbling. Chris will blame the schedule, the refs and the weather.",
    "Chris is losing. Good thing Chris doesn't have to be at work.",
    "Chris's behind. The genius GM is playing 4D chess. Badly.",
    "Chris is trailing. The group chat's about to get a long one.",
  ],
  Jonathan: [
    "Jon's behind and his guy's exposed. Wardrobe malfunction, field edition.",
    "Jon's trailing. All deadlifts, no bench, no ball security.",
    "Jon's behind and fumbling. Too old for this, too old for flag football.",
    "Jon's losing. PPR won't save him now.",
    "Jon's behind. Hamstrings and lineups both pulling apart.",
    "Jon's trailing. Work on the bench, Jon. And the bench players.",
  ],
  lanny: [
    "lanny's behind and his guy's giving it away. Worthless card.",
    "lanny's trailing. That's a bulk common.",
    "lanny's behind and fumbling. Put the vape down and coach him.",
    "lanny's losing. Even the Pokémon would be embarrassed.",
    "lanny's behind. Wouldn't trade a Charmander for this lineup.",
    "lanny's trailing. Cloud of vape, cloud of misery.",
  ],
};

/** Behind by 30 or more. */
const BLOWOUT: Lines = {
  Matthew: [
    "Matthew's getting blown out and still fumbling. Matthew's dates go better than this, barely.",
    "Matthew's done. Even the thick ones are leaving early.",
    "Matthew's getting crushed and now handing out freebies. Very on brand.",
    "Matthew's down big. Single, losing and fumbling. Hat trick.",
    "Matthew's getting embarrassed. Welcome to the playoffs, rookie.",
    "Matthew's down by a mile. Can't commit to a woman, can't commit to holding a football.",
  ],
  Ethan: [
    "Ethan's getting blown out and his guy can't lift the ball off the turf. Like Ethan.",
    "Ethan's done. Go beg someone for chips, Ethan, you'll need them.",
    'Ethan\'s down big. Post it on IG: "new PR for losses."',
    "Ethan's getting crushed. The glare off that head can't distract from this.",
    "Ethan's down by a mile and dropping more. Light weight, baby.",
    "Ethan's getting embarrassed. That's a lot of weight on the bar and none of it is points.",
  ],
  Andrew: [
    "Andrew's getting blown out and his guy just threw the last chip in the pot.",
    "Andrew's done. Somebody drive him home from the casino.",
    "Andrew's down big. Rock bottom has a basement, and Andrew found it.",
    "Andrew's getting crushed. That's a margin call.",
    "Andrew's down by a mile and still making bad bets. Gambling problem confirmed.",
    "Andrew's getting embarrassed. Lineup on autopilot, plane in the ocean.",
  ],
  Nicholas: [
    "Nick's getting blown out and his guy just gave it away for free. Still a better offer than Nick makes.",
    "Nick's done. Even the chatbot logged off.",
    "Nick's down big. Doesn't lift, doesn't win, doesn't hold on to the football.",
    "Nick's getting crushed. Try trading for a new team. Nobody will take that offer either.",
    "Nick's down by a mile. The AI suggested a rebuild.",
    "Nick's getting embarrassed. That's what a 3-for-1 for a backup kicker looks like on the field.",
  ],
  Isaiah: [
    "Isaiah's getting blown out and still fumbling. At least he has all day to think about it.",
    "Isaiah's done. Shut the site down, nobody wants to see this.",
    "Isaiah's down big. Unemployed, under 200 pounds and under water.",
    "Isaiah's getting crushed. Should've put the commissioner powers to use.",
    "Isaiah's down by a mile. The site's better than his team. By a lot.",
    "Isaiah's getting embarrassed. That's a 500 error of a lineup.",
  ],
  Raymond: [
    "Ray's getting blown out and his guy's giving it away. Ray left before the third quarter anyway.",
    "Ray's done. Fuck Ray. Fuck him twice.",
    "Ray's down big. Go for a run, Ray. A long one.",
    "Ray's getting crushed. Paper tiger, shredded.",
    "Ray's down by a mile. He's home in bed already, just like every function.",
    "Ray's getting embarrassed. That's a marathon of a deficit.",
  ],
  Noah: [
    "Noah's getting blown out and fumbling. That's not a dynasty, that's a dumpster.",
    "Noah's done. Zachary's never letting him live this down.",
    "Noah's down big. Ten-year plan, year one: disaster.",
    "Noah's getting crushed. Even the draft picks want out.",
    "Noah's down by a mile. Family dinner's going to be rough.",
    "Noah's getting embarrassed. Dynasty? Try dynasty-ish.",
  ],
  Zachary: [
    "Zachary's getting blown out and fumbling. That's a felony.",
    "Zachary's done. Book him, and the whole lineup.",
    "Zachary's down big. Noah's framing this one.",
    "Zachary's getting crushed. Call for backup, Officer.",
    "Zachary's down by a mile. Crime scene tape around the lineup.",
    "Zachary's getting embarrassed. Right to remain silent. Use it.",
  ],
  Daniel: [
    "Daniel's getting blown out and fumbling. That's a product recall.",
    "Daniel's done. Every peptide in the trunk can't fix this.",
    "Daniel's down big. Results not typical. Thank God.",
    "Daniel's getting crushed. That's a class action lawsuit of a lineup.",
    "Daniel's down by a mile. Side effects include losing badly.",
    "Daniel's getting embarrassed. Money-back guarantee? Didn't think so.",
  ],
  Chris: [
    "Chris is getting blown out and fumbling. Visionary. Truly. Nobody else could see this coming.",
    "Chris is done. The complaints will outlast the season.",
    "Chris is down big. At least losing doesn't cut into his work hours. He doesn't have those.",
    "Chris is getting crushed. A masterpiece of a disaster, from a genius GM.",
    "Chris is down by a mile. Expect a 40-text rant about the scoring settings.",
    "Chris is getting embarrassed. Ahead of his time, behind by 40.",
  ],
  Jonathan: [
    "Jon's getting blown out and fumbling. Exposed, again.",
    "Jon's done. Ice the knee, ice the lineup.",
    "Jon's down big. Deadlift the season off the floor, Jon. Oh wait.",
    "Jon's getting crushed. Too old for flag football, too old for fantasy.",
    "Jon's down by a mile. Cover yourself, Jon. This is indecent.",
    "Jon's getting embarrassed. PPR merchant, zero-point merchant.",
  ],
  lanny: [
    "lanny's getting blown out and fumbling. That card's going in the bulk bin.",
    "lanny's done. Fogged up from the vape and can't see the score. Lucky.",
    "lanny's down big. Not even a first edition could save this.",
    "lanny's getting crushed. Team rocket's blasting off again.",
    "lanny's down by a mile. Worth less than the sleeve it came in.",
    "lanny's getting embarrassed. Gotta lose 'em all.",
  ],
};

const TIERS: Record<RoastTier, Lines> = { close: CLOSE, behind: BEHIND, blowout: BLOWOUT };

// --- To the manager whose player it was ---------------------------------------------

/** About you, when it's your own player: ahead or close. */
const YOU_CLOSE: Lines = {
  Matthew: [
    "Your guy couldn't hold on. Sounds familiar, Matthew.",
    "Fumbled it. Still a close game, unlike your love life.",
    "Gave one away. Rookie mistake, rookie.",
    "Your player let it slip. Hold on to something for once.",
  ],
  Ethan: [
    "Your guy's grip is as weak as your bench, Ethan.",
    "Dropped it like your 185 max.",
    "Gave one away. You never give anything away, Ethan, not even chips.",
    "Post it on IG. Nobody's going to watch that one either.",
  ],
  Andrew: [
    "Bad bet, Andrew. You'd know.",
    "Your guy gave it to the house. You're used to that.",
    "Autopilot just fumbled. Maybe touch the lineup once.",
    "You've lost bigger at the tables. Shake it off.",
  ],
  Nicholas: [
    "Your guy gave it away for nothing. Like your trade offers.",
    "Ask the chatbot what went wrong.",
    "Fumbled. Nobody on your team lifts, Nick, it shows.",
    "The other team accepted that one. First time anyone's taken your offer.",
  ],
  Isaiah: [
    "Your guy gave it away. Maybe fix the lineup instead of the site.",
    "Turned it over. You've got all day to stew about it.",
    "Fumbled. File a bug report, commish.",
    "Gave it away. Under 200 pounds and under pressure.",
  ],
  Raymond: [
    "Your guy left the ball behind like you leave the party, Ray.",
    "Paper hands, paper tiger.",
    "Fumbled it. Go for a run and clear your head.",
    "Gave one away. Still close. Don't leave early, Ray.",
  ],
  Noah: [
    "Your guy gave it away. Not a long-term asset, Noah.",
    "Fumbled. Zachary's going to hear about this.",
    "Turned it over. Dynasty's on hold.",
    "Coughed it up. Still close. The brother's watching.",
  ],
  Zachary: [
    "Your guy turned himself in, Officer.",
    "Fumbled. That's evidence, Zachary.",
    "Gave it up without a warrant.",
    "Turned it over. Noah's already texting.",
  ],
  Daniel: [
    "Your guy needed a peptide for grip, Daniel.",
    "Fumbled. Results may vary.",
    "Gave it away. Side effects include turnovers.",
    "Turned it over. Not FDA approved, Daniel.",
  ],
  Chris: [
    "Your guy gave it away, visionary. Bold.",
    "Fumbled. Start drafting the complaint to the group chat.",
    "Gave one away. You were at work, allegedly, so you missed it.",
    "Turned it over. Genius GMs plan for these.",
  ],
  Jonathan: [
    "Your guy had a wardrobe malfunction, Jon. Ball edition.",
    "Fumbled. All deadlift, no hands.",
    "Gave it away. Too old for this.",
    "Turned it over. Pull it together, like your pants.",
  ],
  lanny: [
    "Your guy gave it away. Bulk common, lanny.",
    "Fumbled. Put the vape down.",
    "Turned it over. Graded a 3.",
    "Gave one away. Not a holo play.",
  ],
};

/** About you, behind by 10 to 30. */
const YOU_BEHIND: Lines = {
  Matthew: [
    "Behind and fumbling. Going home alone tonight, Matthew.",
    "Can't close on the field or at the bar.",
    "Your guy's as reliable as you on a second date.",
    "First playoffs, first heartbreak.",
  ],
  Ethan: [
    "Behind and dropping it. Go beg somebody for chips, Ethan.",
    "Your guy's grip matches your IG engagement.",
    "Down and fumbling. Even the bald spot looks worried.",
    "Behind. Post a PR about it.",
  ],
  Andrew: [
    "Behind and chasing it. That's how they get you, Andrew.",
    "Down and doubling down on mistakes.",
    "Your lineup's on autopilot straight into a wall.",
    "Can't get you out of the casino, can't get your guy to hold the ball.",
  ],
  Nicholas: [
    "Behind and giving it away. Worse than one of your offers, Nick.",
    "Not even the chatbot can trade out of this.",
    "Down and fumbling. Doesn't lift, doesn't hold on.",
    "Ask ChatGPT how to hold a football.",
  ],
  Isaiah: [
    "Behind and fumbling. Less time on the site, Isaiah.",
    "You'll fix it in the next deploy, surely.",
    "Unemployed and unlucky.",
    "Built the whole site, can't build a lineup.",
  ],
  Raymond: [
    "Behind and fumbling. You've probably already gone home, Ray.",
    "Run, Ray. You're good at that now.",
    "Paper tiger, wet paper.",
    "Your guy left the ball behind. Like you leave the party.",
  ],
  Noah: [
    "Behind and fumbling. That's a five-year rebuild, Noah.",
    "Zachary's bringing this up at Thanksgiving.",
    "Planning for the future because the present is bad.",
    "Not exactly a dynasty. More of a phase.",
  ],
  Zachary: [
    "Behind and fumbling. That's a moving violation, Officer.",
    "Noah's going to enjoy this.",
    "Not even the badge gets you out of this one.",
    "Your guy just dropped the case, Zachary.",
  ],
  Daniel: [
    "Behind and fumbling. No peptide for this, Daniel.",
    "The product isn't working.",
    "Consult your doctor.",
    "Buyer's remorse all over this lineup.",
  ],
  Chris: [
    "Behind and fumbling. A visionary move, surely, Chris.",
    "Brace yourself, you're about to complain for a week.",
    "Good thing you don't have to be at work.",
    "4D chess. Played badly.",
  ],
  Jonathan: [
    "Behind and exposed, Jon. Field edition.",
    "All deadlifts, no bench, no ball security.",
    "Too old for flag football, too old for this.",
    "PPR won't save you now.",
  ],
  lanny: [
    "Behind and fumbling. Worthless card, lanny.",
    "Put the vape down and coach him.",
    "Wouldn't trade a Charmander for this lineup.",
    "Cloud of vape, cloud of misery.",
  ],
};

/** About you, behind by 30 or more. */
const YOU_BLOWOUT: Lines = {
  Matthew: [
    "Blown out and still fumbling. Single, losing and fumbling. Hat trick.",
    "Even the thick ones are leaving early, Matthew.",
    "Can't commit to a woman, can't commit to holding a football.",
    "Welcome to the playoffs, rookie. Ouch.",
  ],
  Ethan: [
    "Blown out and dropping it. Light weight, baby.",
    "New PR for losses. Post it, Ethan.",
    "Go beg for chips. You'll need them.",
    "Your guy can't lift the ball off the turf. Like you.",
  ],
  Andrew: [
    "Blown out and still betting badly. Gambling problem confirmed, Andrew.",
    "That's a margin call.",
    "Somebody drive you home from the casino.",
    "Autopilot, plane in the ocean.",
  ],
  Nicholas: [
    "Blown out and giving it away. Still a better offer than yours, Nick.",
    "Even the chatbot logged off.",
    "Try trading for a new team. Nobody will take that offer either.",
    "Doesn't lift, doesn't win, doesn't hold on.",
  ],
  Isaiah: [
    "Blown out and fumbling. At least you have all day to think about it.",
    "Shut the site down, nobody wants to see this.",
    "Unemployed, under 200 pounds and under water.",
    "The site's better than your team, Isaiah. By a lot.",
  ],
  Raymond: [
    "Blown out and fumbling. You left before the third quarter anyway, Ray.",
    "Fuck Ray. Twice.",
    "Go for a run. A long one.",
    "Paper tiger, shredded.",
  ],
  Noah: [
    "Blown out and fumbling. That's not a dynasty, Noah, that's a dumpster.",
    "Zachary's never letting you live this down.",
    "Ten-year plan, year one: disaster.",
    "Family dinner's going to be rough.",
  ],
  Zachary: [
    "Blown out and fumbling. That's a felony, Officer.",
    "Noah's framing this one.",
    "Call for backup.",
    "Right to remain silent. Use it.",
  ],
  Daniel: [
    "Blown out and fumbling. Product recall, Daniel.",
    "Every peptide in the trunk can't fix this.",
    "Side effects include losing badly.",
    "Money-back guarantee? Didn't think so.",
  ],
  Chris: [
    "Blown out and fumbling. Truly visionary, Chris.",
    "Your complaints will outlast the season.",
    "Ahead of your time, behind by 40.",
    "A masterpiece of a disaster.",
  ],
  Jonathan: [
    "Blown out and fumbling. Exposed, again, Jon.",
    "Ice the knee, ice the lineup.",
    "Too old for flag football, too old for fantasy.",
    "Cover yourself. This is indecent.",
  ],
  lanny: [
    "Blown out and fumbling. Bulk bin, lanny.",
    "Team Rocket's blasting off again.",
    "Worth less than the sleeve it came in.",
    "Gotta lose 'em all.",
  ],
};

const YOU_TIERS: Record<RoastTier, Lines> = { close: YOU_CLOSE, behind: YOU_BEHIND, blowout: YOU_BLOWOUT };

/** About one matchup, at any margin: VS[whose player messed up][who's hearing about it]. */
const VS: Record<string, Record<string, string[]>> = {
  Noah: {
    Zachary: [
      "Noah's guy gave it away, and of course it's Zachary's week. Brothers.",
      "Noah fumbles, Zachary laughs. Every family dinner from now on.",
    ],
  },
  Zachary: {
    Noah: [
      "Zachary's guy gave it away to his own brother. Noah's never shutting up now.",
      "Officer Zachary dropped it in front of Noah. Family court's in session.",
    ],
  },
  Ethan: {
    Andrew: [
      "Ethan's guy gave it away. Ethan will be at the casino asking Andrew for chips to cover it.",
      "Ethan fumbled with Andrew watching. Andrew's betting on more.",
    ],
  },
  Andrew: {
    Ethan: [
      "Andrew's guy threw it away. Ethan's going to beg Andrew for the winnings anyway.",
      "Andrew lost one to Ethan. Ethan doesn't even pay for his own chips.",
    ],
  },
  Raymond: {
    Isaiah: [
      "Ray's guy gave it away to Isaiah. Ray left the matchup early too.",
      "Ray fumbled to the commissioner. The site will remember this.",
    ],
  },
  Isaiah: {
    Raymond: [
      "Isaiah's guy gave it away to Ray. Ray didn't even stay to see it.",
      "Isaiah coughed one up to Ray. Ray's going to run a victory lap. He runs now.",
    ],
  },
};

/**
 * The roast in a mistake alert, about `manager` (whose player it was), behind his opponent `other` by `margin`
 * (below 0 when he's ahead). `about` "them" goes to the opponent; "you" goes to `manager` himself. `seed`
 * picks one, so the same moment always gets the same line.
 */
export function blunderRoast(
  manager: string,
  about: "them" | "you",
  other: string | null,
  margin: number,
  seed: string,
  /** How long it can be (fit.ts). */
  room?: number,
): string {
  const tier = tierOf(Math.max(0, margin));
  const usual = (about === "them" ? TIERS : YOU_TIERS)[tier][manager] ?? [];
  const lines = [...usual, ...(about === "them" && other ? (VS[manager]?.[other] ?? []) : [])];
  return pickFitting(lines, hashOf(seed), room);
}

/** For the tests: every manager with lines, by tier, about them and about you. */
export const BLUNDER_ROASTS = { them: TIERS, you: YOU_TIERS };
