import type { Blunder } from "@/lib/live/play";

/**
 * The sound a notification makes when it comes in while the site is open on screen: NotificationSound.tsx
 * plays it, and the notification itself is then shown silently. Phones don't let a website pick a
 * notification's own sound, so with the site closed it's the phone's usual one. A note without one gets
 * "ding".
 */
export type Sound = "touchdown" | "win" | "loss" | "chat" | "ding" | BlunderSound | MomentSound;

/** A mistake by your opponent's player (a lost fumble, an interception, a missed kick), and its red banner. */
export type BlunderSound = "fumble" | "int" | "kick";

/**
 * Everything else with its own soundbite (picked by Isaiah, Dec 2026): trades, waivers, a starter ruled Out or
 * cleared to play, a player off IR, an @-mention, the other team scoring (on the page only), a long touchdown or
 * pick-six, a 50+ yard field goal, a game decided before it's over, the title game, the Toilet Bowl, and the week's
 * best and worst scores.
 */
export type MomentSound =
  | "trade"
  | "tradeAccepted"
  | "declined"
  | "veto"
  | TradeMoment
  | "waiverWon"
  | "waiverLost"
  | "out"
  | "cleared"
  | "activated"
  | "mention"
  | "oppTd"
  | "bigTd"
  | "longFg"
  | "clinched"
  | "dead"
  | "champ"
  | "toilet"
  | "high"
  | "low"
  | "lineupCheck";

/**
 * What happens to a trade after it's accepted or offered, besides a yes, a no and a veto: it went through after its
 * review, fell through, was withdrawn, expired, needs the commissioner's review, or is waiting on you to make room.
 * Going through and falling through reuse the trade-accepted and veto sounds ("apply the same ones that already
 * exist"); the rest have their own (picked by Isaiah, Dec 2026), and the commissioner's review has none.
 */
export type TradeMoment = "tradeDone" | "tradeFailed" | "tradeWithdrawn" | "tradeExpired" | "tradeReview" | "tradeRoom";

const SOUND_OF: Record<Blunder, BlunderSound> = { fumble: "fumble", int: "int", fg: "kick", xp: "kick" };
/** A mistake's sound: one for both kinds of missed kick. */
export const blunderSound = (what: Blunder) => SOUND_OF[what];

/**
 * The moments with an animation over the page (MomentFx.tsx), when their note comes in while the site is open or
 * the page is opened from it: a trade accepted takes the whole screen, the rest a breaking-news bar (picked by
 * Isaiah, Dec 2026). The others play on the matchup instead: a long play on its row (MomentBanners.tsx), a game
 * decided or the week's best and worst scores over the manager's starters (MatchupTakeover.tsx). The @-mention,
 * the title game and the Toilet Bowl have only their sound.
 */
export const FX_SOUNDS = [
  "tradeAccepted",
  "trade",
  "declined",
  "veto",
  "tradeDone",
  "tradeFailed",
  "tradeWithdrawn",
  "tradeExpired",
  "tradeReview",
  "tradeRoom",
  "waiverWon",
  "waiverLost",
  "out",
] as const;
export type FxSound = (typeof FX_SOUNDS)[number];
export const isFx = (sound: unknown): sound is FxSound => (FX_SOUNDS as readonly unknown[]).includes(sound);

/** The lineup check: it plays on the rows of My Team with something wrong (LineupFx.tsx). */
export const isLineupFx = (sound: unknown): sound is "lineupCheck" => sound === "lineupCheck";

/** The moments that take over the manager's starters on his matchup. */
export const TAKEOVER_SOUNDS = ["clinched", "dead", "high", "low"] as const;
export type TakeoverSound = (typeof TAKEOVER_SOUNDS)[number];
export const isTakeover = (sound: unknown): sound is TakeoverSound =>
  (TAKEOVER_SOUNDS as readonly unknown[]).includes(sound);

/**
 * A note's link with its animation asked for (?fx=), so tapping it plays it as the page opens. Not for a
 * touchdown's or mistake's link, or a waiver claim's: those play their banner on the row. A trade's players
 * arriving play on their rows after the trade's own full screen.
 */
export function withFx(url: string, sound: Sound | undefined): string {
  // A takeover needs the matchup it plays on (a bye's best or worst score has none).
  if (
    !(isFx(sound) || isLineupFx(sound) || (isTakeover(sound) && url.includes("#matchups/"))) ||
    /\/(td|bad)\/|\/new\/[^/]+\/waiver$/.test(url)
  )
    return url;
  const at = url.indexOf("#");
  const [path, hash] = at < 0 ? [url, ""] : [url.slice(0, at), url.slice(at)];
  return `${path}${path.includes("?") ? "&" : "?"}fx=${sound}${hash}`;
}
