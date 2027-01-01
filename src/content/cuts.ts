import type { AllTimeAward } from "@/lib/seasons/insights";

// What players did after somebody dropped them, every season since 2022: each manager's worst one (the Managers page)
// and two of the All-time awards (Superlatives). `npm run weekly:drops -- N` prints the numbers and cuts.test.ts
// checks them, because working them out takes every player's points, which is too much to send to a phone.

/** The week this season's numbers go through, here, on the Waiver Wire page's drops and in History Corner. */
export const CUTS_THROUGH = 16;

export interface WorstDrop {
  year: number;
  player: string;
  /** The day he was dropped. */
  date: string;
  /** What he scored the rest of the season, until the same manager got him back. */
  points: number;
}

export const worstDrops: Record<string, WorstDrop> = {
  lanny: { year: 2024, player: "Sam Darnold", date: "Sep 15", points: 301.95 },
  Jonathan: { year: 2024, player: "Jared Goff", date: "Sep 27", points: 287.5 },
  Chris: { year: 2023, player: "Jared Goff", date: "Sep 6", points: 281.55 },
  Raymond: { year: 2025, player: "Bo Nix", date: "Sep 17", points: 279.97 },
  Noah: { year: 2026, player: "Jordan Love", date: "Oct 3", points: 263.22 },
  Zachary: { year: 2025, player: "Matthew Stafford", date: "Oct 1", points: 257.56 },
  Ethan: { year: 2024, player: "Justin Herbert", date: "Sep 22", points: 243 },
  Nicholas: { year: 2026, player: "Bo Nix", date: "Sep 16", points: 234.38 },
  Matthew: { year: 2022, player: "Tony Pollard", date: "Sep 14", points: 224.2 },
  Isaiah: { year: 2026, player: "Bo Nix", date: "Sep 25", points: 218.26 },
  Andrew: { year: 2022, player: "Kirk Cousins", date: "Nov 1", points: 166.22 },
  Varron: { year: 2024, player: "Jauan Jennings", date: "Aug 29", points: 157.05 },
  Daniel: { year: 2025, player: "Aaron Rodgers", date: "Oct 1", points: 152.53 },
  Abiy: { year: 2025, player: "Brock Purdy", date: "Nov 9", points: 146.01 },
};

/**
 * The two who've given away the most, every season added up. To the nearest hundred: for 2022 through 2025 Yahoo only
 * lists each week's best couple hundred players, so a dropped player's worst weeks can be missing.
 */
export const mostGivenAway = [
  { manager: "Matthew", points: 11000, drops: 235 },
  { manager: "Isaiah", points: 9800, drops: 211 },
] as const;

const [worst, next] = Object.entries(worstDrops).sort((a, b) => b[1].points - a[1].points);
const say = (d: WorstDrop) => `${d.player} in ${d.year}, ${d.points.toFixed(2)} points after`;
const [most, second] = mostGivenAway;

export const dropAwards: AllTimeAward[] = [
  {
    id: "worst-drop",
    title: "Worst Drop",
    blurb: "What a player scored the rest of the season after he was cut.",
    winner: worst[0],
    detail: say(worst[1]),
    runnerUp: `${next[0]}, ${say(next[1])}`,
  },
  {
    id: "most-generous",
    title: "Most Generous Manager",
    blurb: "What everyone he's cut went on to score for somebody else, or nobody.",
    winner: most.manager,
    detail: `About ${most.points.toLocaleString("en-US")} points from ${most.drops} drops`,
    runnerUp: `${second.manager}, about ${second.points.toLocaleString("en-US")} points`,
  },
];
