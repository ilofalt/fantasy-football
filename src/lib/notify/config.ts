/**
 * Phone and browser notifications for the beta: trade offers, waiver results, and a starter ruled Out.
 * Everything behind it is built (lambda/auth/notify.ts, public/sw.js, the switch in the account menu),
 * but nothing is offered or sent while this is false. Set it to true and push to turn it on.
 */
export const NOTIFICATIONS_ENABLED: boolean = false;
