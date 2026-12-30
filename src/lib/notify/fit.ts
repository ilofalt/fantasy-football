// How much of a notification a phone shows before cutting it off. An iPhone shows the title on one line and
// about four lines of the body (around 150 characters); Android shows one line of the body until it's pulled
// down. So the news comes first, and the roast at the end is picked to fit what's left: a roast cut off in the
// middle is no roast at all. The tests hold every notification to these.

/** The most a notification's body says. */
export const BODY_MAX = 140;
/** The most a title says, with a long player's name in it. */
export const TITLE_MAX = 40;

/** How long a roast can be to fit after `text` (with a space between them). */
export const roomAfter = (text: string) => BODY_MAX - text.length - 1;

/**
 * A matchup's score, from one manager's side. With `name`: "Up 90.00–80.00 on Daniel." Without, for a note
 * that already says who it's about: "You're up 90.00–80.00."
 */
export function scoreLine(mine: number, theirs: number, name?: string): string {
  const [a, b] = [mine.toFixed(2), theirs.toFixed(2)];
  if (mine === theirs) return name ? `Tied with ${name} at ${a}.` : `Tied at ${a}.`;
  const up = mine > theirs;
  if (!name) return `You're ${up ? "up" : "down"} ${a}\u2013${b}.`;
  return up ? `Up ${a}\u2013${b} on ${name}.` : `Down ${a}\u2013${b} to ${name}.`;
}
