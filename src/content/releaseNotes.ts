// The release notes: what changed in the app, on the League tab's Release Notes page and in a pop-up that greets
// each manager until he closes it. Two lists: the league site and the beta share one, Second Season has its own.
// When to add a release, and how to number and write it: "Versions and release notes" in AGENTS.md.

export interface ReleaseNote {
  title: string;
  /** A sentence or two, in plain words. */
  text: string;
  /** Only on one of the two sites that share a list; left out when it's on both. */
  only?: "League site" | "Beta";
}

export interface Release {
  /** "1.0.0", "1.0.1", "1.1.0"… */
  version: string;
  /** The day it went live, YYYY-MM-DD. */
  date: string;
  /** New features: something the app couldn't do before. */
  features: readonly ReleaseNote[];
  /** Minor changes: something it already did works or looks different. */
  changes: readonly ReleaseNote[];
  /** Bug fixes: something was wrong and now isn't. */
  fixes: readonly ReleaseNote[];
}

/** The league site and the beta, newest first. */
export const leagueReleases: readonly Release[] = [
  {
    version: "1.2.0",
    date: "2026-12-28",
    features: [
      {
        title: "Everything in the bell",
        text: "The bell at the top now keeps release notes you missed. On the beta it also has stat corrections, commissioner changes and side bets. Tap anything in it, new or old, to go straight to it.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.1.0",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "Release notes pop-up",
        text: "You can now click through every release you missed, one at a time. If you open the app from a notification, the pop-up stays out of your way and leaves a small note to tap.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.0.1",
    date: "2026-12-28",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Action log gaps",
        text: "The action log was missing some things. It now has final scores and stat corrections, kickoff times on lineup changes, league-wide commissioner changes, refused side bets, and logins and password changes on your account.",
        only: "Beta",
      },
      {
        title: "Waiver record line",
        text: "The line in Transactions that proves each waiver run's record now goes at the top. It was being added at the very bottom.",
        only: "Beta",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-28",
    features: [
      {
        title: "Action log",
        text: "A complete, timestamped record of everything you do: lineup changes, adds and drops, waiver claims and bids, trade offers and answers, FAAB and side bets. It's kept to settle league disputes. Find it on the League tab, under League office.",
        only: "Beta",
      },
      {
        title: "Release notes",
        text: "New features and bug fixes now pop up here when you open the app. Every past release is on the League tab, under Release Notes.",
      },
    ],
    changes: [],
    fixes: [],
  },
];

/** Second Season (SS Beta), newest first. */
export const secondReleases: readonly Release[] = [
  {
    version: "1.2.0",
    date: "2026-12-28",
    features: [
      {
        title: "Everything in the bell",
        text: "The bell at the top now also has side bets, stat corrections, commissioner changes and release notes you missed. Tap anything in it, new or old, to go straight to it.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    version: "1.1.0",
    date: "2026-12-28",
    features: [],
    changes: [
      {
        title: "Release notes pop-up",
        text: "You can now click through every release you missed, one at a time. If you open the app from a notification, the pop-up stays out of your way and leaves a small note to tap.",
      },
    ],
    fixes: [],
  },
  {
    version: "1.0.1",
    date: "2026-12-28",
    features: [],
    changes: [],
    fixes: [
      {
        title: "Action log gaps",
        text: "The action log was missing some things. It now has final scores and stat corrections, kickoff times on lineup changes, league-wide commissioner changes, refused side bets, and logins and password changes on your account.",
      },
      {
        title: "Waiver record line",
        text: "The line in Transactions that proves each waiver run's record now goes at the top. It was being added at the very bottom.",
      },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-28",
    features: [
      {
        title: "Action log",
        text: "A complete, timestamped record of everything you do: lineup changes, adds and drops, waiver claims and bids, trade offers and answers, FAAB and side bets. It's kept to settle league disputes. Find it on the League tab, under League office.",
      },
      {
        title: "Release notes",
        text: "New features and bug fixes for Second Season now pop up here when you open it. Every past release is on the League tab, under Release Notes.",
      },
    ],
    changes: [],
    fixes: [],
  },
];
