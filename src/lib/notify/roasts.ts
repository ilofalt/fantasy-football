// The last line of a notification. If you're winning it's about your opponent (`them`); if
// you're losing it's about you (`you`). Same jokes as the news and the trading cards. Chris only ever
// gets praise, laid on thick enough that nobody could take it seriously.
//
// A touchdown alert's roast gets harsher the further behind whoever it's about is: a light jab in a close
// game (CLOSE_ROASTS), these in between (ROASTS), and no mercy in a blowout (BLOWOUT_ROASTS).

/** Behind by less than this, it's a close game; by this much or more, a blowout. */
export const CLOSE_MARGIN = 10;
export const BLOWOUT_MARGIN = 30;

export type RoastTier = "close" | "behind" | "blowout";
export const tierOf = (margin: number): RoastTier =>
  margin < CLOSE_MARGIN ? "close" : margin >= BLOWOUT_MARGIN ? "blowout" : "behind";

type Lines = Record<string, { them: string[]; you: string[] }>;

export const CLOSE_ROASTS: Lines = {
  Matthew: {
    them: ["Matthew's hanging around like it's last call.", "Matthew's close. First-timer nerves."],
    you: ["Close one. Don't get the rookie jitters.", "Tight game. Breathe, it's only your first playoffs."],
  },
  Ethan: {
    them: ["Ethan's right there. Try not to stare at the glare.", "Ethan's a rep or two behind."],
    you: ["Close. Don't post about it on IG yet.", "One more rep. You're almost there."],
  },
  Jonathan: {
    them: ["Jonathan's close and already mumbling about PPR.", "Jonathan's hanging on, unlike his shorts."],
    you: ["Close. PPR still wouldn't settle this one.", "Tight one. Keep your pants on."],
  },
  Zachary: {
    them: ["Officer Zachary is still in pursuit.", "Zachary's close. Keep it under the speed limit."],
    you: ["Tight one, Officer. No sudden moves.", "Close. Keep your hands where we can see them."],
  },
  lanny: {
    them: ["lanny's one good pull away.", "lanny's still in it. Sleeves on, fingers crossed."],
    you: ["Close. One rare pull away.", "Tight game. Don't trade the binder yet."],
  },
  Nicholas: {
    them: ["Nicholas is close. The chatbot is still thinking.", "The AI has Nicholas at 49 percent."],
    you: ["Close. Ask the AI for a pep talk.", "Tight game. Regenerate response?"],
  },
  Isaiah: {
    them: ["Isaiah's close, and he's got all day to watch. No job.", "Isaiah's hanging on by a few pounds."],
    you: ["Close one. Lucky you've got nowhere to be tomorrow.", "Tight game. Go refresh that website you built."],
  },
  Daniel: {
    them: ["Danny's close. The peptides are kicking in.", "Danny's within a dose."],
    you: ["Close. Maybe one more injection.", "Tight game. Check the expiration date."],
  },
  Raymond: {
    them: ["Ray's close. He'll probably leave early anyway.", "Ray's hanging in. Fuck Ray, but quietly."],
    you: ["Close one. Don't leave early.", "Tight game, Ray. Stay till the end for once."],
  },
  Chris: {
    them: [
      "Chris is keeping it close to make it interesting. Generous.",
      "Chris is right there, as any genius would be.",
    ],
    you: ["A nail-biter, Chris. You make suspense look like art.", "So close, Chris. The drama is a gift to us all."],
  },
  Andrew: {
    them: ["Andrew's close. He's got money on it somewhere.", "Andrew's hanging in on autopilot."],
    you: ["Close one. Don't bet the car on it.", "Tight game. Put the casino chips down and watch."],
  },
  Noah: {
    them: ["Noah's close. Long term, he says, he's fine.", "Noah's hanging on. Zachary's watching."],
    you: ["Close. Don't check the dynasty app yet.", "Tight one. Zachary would never let you live it down."],
  },
};

export const BLOWOUT_ROASTS: Lines = {
  Matthew: {
    them: ["Matthew's getting run out of his first playoffs.", "Matthew likes them thick. Not this deficit."],
    you: [
      "Your first playoff run, and it's a crime scene.",
      "You like them thick, and this deficit is the thickest yet.",
    ],
  },
  Ethan: {
    them: ["Ethan's getting buried. Nobody's double-tapping this one.", "Ethan's lineup lifts less than he posts."],
    you: ["Crushed harder than your last PR that nobody liked.", "No sunscreen for this. It's a full burn."],
  },
  Jonathan: {
    them: [
      "Jonathan's getting exposed worse than his last wardrobe malfunction.",
      "Jonathan pulled a hamstring watching this.",
    ],
    you: ["Even in PPR this is a blowout.", "You're getting exposed. Again. Cover up and ice the hamstring."],
  },
  Zachary: {
    them: ["Officer Zachary's getting towed.", "Zachary's getting beat worse than Noah usually does."],
    you: ["This is a hit and run, Officer, and you're the victim.", "Call for backup. Not Noah. Anyone but Noah."],
  },
  lanny: {
    them: ["lanny's team is worth less than a bulk lot.", "lanny pulled a whole pack of energy cards."],
    you: ["Your lineup grades a PSA 1.", "Sell the binder. Buy a team."],
  },
  Nicholas: {
    them: ["Nicholas's AI just apologized for the confusion.", "Nicholas doesn't lift, and neither does his lineup."],
    you: ["The AI recommends a new hobby.", "Your lineup doesn't lift either."],
  },
  Isaiah: {
    them: [
      "Isaiah's getting flattened, and there wasn't much to flatten.",
      "Isaiah built a website. Should've built a roster.",
    ],
    you: ["You built a whole website to watch yourself lose like this.", "No job, no lineup, no chance."],
  },
  Daniel: {
    them: ["Danny's peptides were sugar water the whole time.", "Danny's getting rocked. No refunds."],
    you: ["The peptides were a scam, and so is this lineup.", "Not even a full cycle fixes this."],
  },
  Raymond: {
    them: ["Ray already went home. Fuck Ray.", "Paper tiger, meet shredder. Fuck Ray."],
    you: ["You already left, didn't you? Fuck Ray.", "Fuck Ray. Fuck Ray's lineup. Go home early."],
  },
  Chris: {
    them: [
      "Chris is losing big, which is clearly the plan. Inspiring.",
      "Chris is giving this one away. A true philanthropist.",
    ],
    you: [
      "A historic margin, Chris. Truly ahead of its time.",
      "Nobody has ever lost this beautifully, Chris. Museum-worthy.",
    ],
  },
  Andrew: {
    them: ["Andrew lost this one like he loses at the casino: by a lot.", "Andrew's lineup is up on blocks."],
    you: ["The house always wins, and today the house is everyone else.", "Your lineup's totaled. Call the insurance."],
  },
  Noah: {
    them: [
      "Noah's getting wrecked. Year one of the five-year plan, forever.",
      "Noah's losing worse than his brother. That takes work.",
    ],
    you: ["Even your dynasty team is embarrassed.", "Zachary is screenshotting this."],
  },
};

export const ROASTS: Record<string, { them: string[]; you: string[] }> = {
  Matthew: {
    them: ["Matthew is still looking up how the playoffs work.", "Matthew's beginner's luck finally ran out."],
    you: ["Uncharted territory, huh? Welcome to the playoffs.", "The beginner's luck was nice while it lasted."],
  },
  Ethan: {
    them: ["The glare off Ethan's head couldn't save him.", "Ethan leads the league in SPF, not in this one."],
    you: [
      "Wear a hat. Everyone can see your head and your score.",
      "The forecast is still bright, mostly off your head.",
    ],
  },
  Jonathan: {
    them: [
      "Jonathan would like to remind you he'd have won in PPR.",
      "Jonathan is drafting a rule change to PPR right now.",
    ],
    you: ["No, PPR wouldn't have saved you.", "We are still not PPR. Sorry."],
  },
  Zachary: {
    them: ["Officer Zachary should write himself a ticket.", "Zachary has the right to remain silent. Finally."],
    you: ["You have the right to remain silent. Use it.", "Put down the donut and fix your lineup, Officer."],
  },
  lanny: {
    them: ["lanny opened the booster box and got all commons.", "lanny has better cards than players."],
    you: ["Your bench is the rare pull. Your starters are commons.", "Maybe trade the lineup for a booster box."],
  },
  Nicholas: {
    them: ["Nicholas asked the AI. The AI was wrong.", "Nicholas's chatbot is out of messages."],
    you: [
      "As a large language model, I'd have started someone else.",
      "The AI was very confident. The AI is always very confident.",
    ],
  },
  Isaiah: {
    them: [
      "Isaiah's whole lineup weighs under 200 pounds.",
      "Isaiah built a whole website instead of a better roster.",
      "A stiff breeze would've finished Isaiah off anyway.",
    ],
    you: [
      "Maybe build a better lineup instead of a better website.",
      "Under 200 pounds, and still not carrying your own weight.",
      "Too light to tackle, too light to matter.",
    ],
  },
  Daniel: {
    them: [
      "Danny's peptides must've been expired.",
      "Danny says the peptides kick in later. They don't.",
      "Results not typical, says the label on Danny's peptides.",
    ],
    you: [
      "Ask for a refund on the peptides.",
      "Have you tried a bigger dose?",
      "The peptides peaked a week early again.",
    ],
  },
  Raymond: {
    them: ["Fuck Ray.", "Ray was projected to win. He always is.", "Ray folds like the paper tiger he is. Fuck Ray."],
    you: [
      "Yahoo projected you to win. Yahoo always does. Fuck Ray.",
      "Losing with a lot of points is still losing. Fuck Ray.",
      "Fuck Ray. Yes, you.",
    ],
  },
  Chris: {
    them: [
      "Chris is letting you have this one. What a gentleman.",
      "Somehow Chris is still the best manager in the league. Ask him.",
      "All part of Chris's masterplan. We totally believe him.",
    ],
    you: [
      "But what a visionary way to lose, Chris. Truly.",
      "Honestly, Chris, nobody has ever trailed this beautifully.",
      "Clearly step one of a masterplan the rest of us can't understand, Chris.",
    ],
  },
  Andrew: {
    them: [
      "Andrew will find out when he's back from the car show.",
      "Andrew doesn't know who his kicker is. Or that there's a game.",
      "Andrew's lineup has been on autopilot since August.",
    ],
    you: [
      "You have a fantasy team, by the way. It's between the car videos.",
      "Your lineup needs an oil change.",
      "You know every trim level of every car. Now learn your kicker's name.",
    ],
  },
  Noah: {
    them: [
      "Noah would like you to know his dynasty team is doing great.",
      "Noah's already checking his dynasty app.",
      "Year one of Noah's five-year plan, again.",
    ],
    you: [
      "Your dynasty team can't help you here.",
      "Close the dynasty app. This one's on fire.",
      "Great news for the five-year plan. Bad news for today.",
    ],
  },
};

/**
 * One roast, picked by `seed` so the same moment always gets the same line and different ones vary. With
 * `margin` (how far behind they are), how hard it lands goes with it; without, it's the middle ones.
 */
export function roast(manager: string, about: "them" | "you", seed: string, margin?: number): string {
  const tier = margin === undefined ? "behind" : tierOf(margin);
  const set = tier === "close" ? CLOSE_ROASTS : tier === "blowout" ? BLOWOUT_ROASTS : ROASTS;
  const lines = set[manager]?.[about] ?? ROASTS[manager]?.[about];
  if (!lines) return "";
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lines[h % lines.length];
}
