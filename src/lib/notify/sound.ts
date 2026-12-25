import type { Blunder } from "@/lib/live/play";

/**
 * The sound a notification makes when it comes in while the site is open on screen: NotificationSound.tsx
 * plays it, and the notification itself is then shown silently. Phones don't let a website pick a
 * notification's own sound, so with the site closed it's the phone's usual one. A note without one gets
 * "ding".
 */
export type Sound = "touchdown" | "win" | "loss" | "chat" | "ding" | BlunderSound;

/** A mistake by your opponent's player (a lost fumble, an interception, a missed kick), and its red banner. */
export type BlunderSound = "fumble" | "int" | "kick";

const SOUND_OF: Record<Blunder, BlunderSound> = { fumble: "fumble", int: "int", fg: "kick", xp: "kick" };
/** A mistake's sound: one for both kinds of missed kick. */
export const blunderSound = (what: Blunder) => SOUND_OF[what];
