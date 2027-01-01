// Phone and browser notifications: two separate switches. Each manager still has to turn them on for
// himself (the league site's account menu); nobody gets one otherwise.

/**
 * The league site's alerts: how your game came out once the week's recap is up, touchdowns by your
 * players, and a starter ruled Out or cleared to play and a player off IR, and a league record that's close
 * or broken (lambda/auth/league.ts); and in the league chat, a message that @-names you or reacts to your
 * lineup, move or trade (lambda/auth/beta-chat.ts). The commissioner also hears when a new version of the app is
 * live, whichever site it's for (lambda/auth/release-alert.ts).
 */
export const LEAGUE_ALERTS: boolean = true;

/**
 * The beta's notifications: trade offers, counteroffers, trades turned down, waiver results, and a starter
 * ruled Out. Built (lambda/auth/notify.ts) but off: while this is false, the beta only sends new messages on a
 * trade and stat corrections (newsFor).
 */
export const BETA_NOTIFICATIONS: boolean = false;

/**
 * Second Season's: when it starts, once a round if any of your players are out, and touchdowns by your
 * players (lambda/auth/second.ts); trade offers, counteroffers, trade messages, trades turned down, waiver results
 * and stat corrections
 * (notify.ts); and in its chat, a message that @-names you or reacts to your lineup, move or trade.
 */
export const SS_NOTIFICATIONS: boolean = true;
// Even with this on, Second Season sends nothing until Week 17 is final (lambda/auth/ss-gate.ts).

export const NOTIFICATIONS_ON = LEAGUE_ALERTS || BETA_NOTIFICATIONS || SS_NOTIFICATIONS;
