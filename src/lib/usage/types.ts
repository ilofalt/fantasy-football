// Who uses the league site and the beta, and how much: what the commissioner's usage section shows.

export type Site = "main" | "beta" | "ss";

/** One manager's use of one site (or, with manager "", everyone not logged in). */
export interface UsageRow {
  manager: string;
  /** Page loads. */
  visits: number;
  /** Minutes with a page open and in view (one ping a minute). */
  minutes: number;
  todayVisits: number;
  todayMinutes: number;
  /** Days with any use. */
  days: number;
  /** Last ping, ms. */
  lastSeen: number;
}

export interface UsageAccount {
  manager: string;
  hasAccount: boolean;
  /** When the newest login still signed in started (ms), or null. Logging out or a year passing clears a login. */
  lastLogin: number | null;
  /** Browsers or devices still logged in. */
  loggedIn: number;
}

export interface UsageReport {
  /** Today in the league's time zone, YYYY-MM-DD. */
  today: string;
  timeZone: string;
  /** First day anything was counted (YYYY-MM-DD), or null if nothing yet. */
  since: string | null;
  accounts: UsageAccount[];
  main: UsageRow[];
  beta: UsageRow[];
  /** Second Season. Shown on its own Commissioner page. */
  ss?: UsageRow[];
}
