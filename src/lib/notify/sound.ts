/**
 * The sound a notification makes when it comes in while the site is open on screen: NotificationSound.tsx
 * plays it, and the notification itself is then shown silently. Phones don't let a website pick a
 * notification's own sound, so with the site closed it's the phone's usual one. A note without one gets
 * "ding".
 */
export type Sound = "touchdown" | "win" | "loss" | "chat" | "ding";
