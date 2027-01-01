// Where an item's share page and preview picture are (src/app/s and src/app/og). Kept apart from
// items.ts so the copy-link button can use it without loading every story into the page.

export const SITE_URL = "https://ff.isaiahofalt.com";

/** The finals intros' links: "/#bracket/championship-intro". */
export const INTRO_ANCHOR = { champ: "championship-intro", toilet: "toilet-bowl-intro", motw: "matchup-of-the-week-intro" } as const;

/** The item's share page, e.g. "/s/news/week-15-recap.html". */
export const sharePath = (tab: string, anchor: string) => `/s/${tab}/${anchor}.html`;

/** Its preview picture, e.g. "/og/news/week-15-recap.png". */
export const shareImagePath = (tab: string, anchor: string) => `/og/${tab}/${anchor}.png`;
