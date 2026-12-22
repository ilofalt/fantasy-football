// The last line of a notification. If you're winning it's about your opponent (`them`); if
// you're losing it's about you (`you`). Same jokes as the news and the trading cards. Chris only ever
// gets praise, laid on thick enough that nobody could take it seriously.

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

/** One roast, picked by `seed` so the same moment always gets the same line and different ones vary. */
export function roast(manager: string, about: "them" | "you", seed: string): string {
  const lines = ROASTS[manager]?.[about];
  if (!lines) return "";
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lines[h % lines.length];
}
