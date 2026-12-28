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
  /** "1.0", "1.1"… */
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
    version: "1.1",
    date: "2026-12-28",
    features: [
      {
        title: "Scores in your action log",
        text: "Every final score is now in your log with each starter's points, and so is any stat correction after it.",
        only: "Beta",
      },
      {
        title: "Account activity in your action log",
        text: "Logins, password changes and wrong password tries on your account now show in your log, with the type of device, so you can spot one that wasn't you.",
        only: "Beta",
      },
    ],
    changes: [
      {
        title: "Kickoff times on lineup changes",
        text: "A lineup change, add or drop in your action log now says when each player's game kicks off and whether it had started.",
        only: "Beta",
      },
      {
        title: "League-wide commissioner changes",
        text: "When the commissioner changes the settings, the schedule or a week's result, it now shows in everyone's action log.",
        only: "Beta",
      },
      {
        title: "More reasons in the action log",
        text: "Refused side bets are now logged, and a waiver claim the app removes says why.",
        only: "Beta",
      },
    ],
    fixes: [
      {
        title: "Waiver record line",
        text: "The line in Transactions that proves each waiver run's record now goes at the top. It was being added at the very bottom.",
        only: "Beta",
      },
    ],
  },
  {
    version: "1.0",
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
    version: "1.1",
    date: "2026-12-28",
    features: [
      {
        title: "Scores in your action log",
        text: "Every final score is now in your log with each starter's points, and so is any stat correction after it.",
      },
      {
        title: "Account activity in your action log",
        text: "Logins, password changes and wrong password tries on your account now show in your log, with the type of device, so you can spot one that wasn't you.",
      },
    ],
    changes: [
      {
        title: "Kickoff times on lineup changes",
        text: "A lineup change, add or drop in your action log now says when each player's game kicks off and whether it had started.",
      },
      {
        title: "League-wide commissioner changes",
        text: "When the commissioner changes the settings, the schedule or a week's result, it now shows in everyone's action log.",
      },
      {
        title: "More reasons in the action log",
        text: "Refused side bets are now logged, and a waiver claim the app removes says why.",
      },
    ],
    fixes: [
      {
        title: "Waiver record line",
        text: "The line in Transactions that proves each waiver run's record now goes at the top. It was being added at the very bottom.",
      },
    ],
  },
  {
    version: "1.0",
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
