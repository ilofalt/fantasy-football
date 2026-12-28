// The release notes: what changed in the app, on the League tab's Release Notes page and in a pop-up that greets
// each manager until he closes it. Two lists: the league site and the beta share one, Second Season has its own.
//
// Every push that changes how the app looks or works gets a new release at the TOP of the list it applies to
// (both lists, if it changes both). Weekly updates (scores, recaps, news) and changes nobody would notice don't.
//
// Versions are major.minor. Every release adds 1 to the minor (1.9 is followed by 1.10); the major only goes up for
// something big, when Isaiah says so. Don't add to a release that's already live: whoever closed it won't see it.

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
  features: readonly ReleaseNote[];
  fixes: readonly ReleaseNote[];
}

/** The league site and the beta, newest first. */
export const leagueReleases: readonly Release[] = [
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
    fixes: [],
  },
];

/** Second Season (SS Beta), newest first. */
export const secondReleases: readonly Release[] = [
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
    fixes: [],
  },
];
