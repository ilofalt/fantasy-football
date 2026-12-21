// Phone and browser notifications: two separate switches. Each manager still has to turn them on for
// himself (the league site's account menu); nobody gets one otherwise.

/**
 * The league site's alerts (lambda/auth/league.ts): how your game came out, for everyone, once the week's
 * recap is up; and touchdowns by your players, only for managers with a Toilet Bowl game that week.
 */
export const LEAGUE_ALERTS: boolean = true;

/**
 * The beta's notifications: trade offers, waiver results, and a starter ruled Out. Built
 * (lambda/auth/notify.ts) but off: nothing is sent while this is false.
 */
export const BETA_NOTIFICATIONS: boolean = false;

/** Second Season's (lambda/auth/second.ts): when it starts, and once a round if any of your players are out. */
export const SS_NOTIFICATIONS: boolean = true;

export const NOTIFICATIONS_ON = LEAGUE_ALERTS || BETA_NOTIFICATIONS || SS_NOTIFICATIONS;
