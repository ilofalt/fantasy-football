"use client";

import { useMemo } from "react";
import { useDevSetting } from "./finals";

// What the finals look like. Isaiah picks each one from the options in the dev picker (FinalsPicker.tsx);
// the live site uses DEFAULT_PICKS. In `npm run dev` the picker's choices (localStorage "ff:finals-picks")
// take their place, so each option shows on the real page as it's clicked.

export const OPTIONS = {
  banner: [
    ["faceoff", "Face-off cards", "Two cards at the top, one per final, each with both pictures and what's at stake"],
    ["marquee", "TV marquee", "A dark broadcast banner with a scrolling ticker and both games as score rows"],
    ["posters", "Fight posters", "Two tall pay-per-view posters side by side"],
    ["countdown", "Countdown", "A big clock to kickoff (the live scores once it starts), both games under it"],
    ["none", "None", "No banner; the brackets start the page as now"],
  ],
  finalCard: [
    ["glow", "Glow", "The final's card glows in its colors, and the lines into it light up"],
    ["big", "Dressed up", "The final's card in its colors, with both pictures above it"],
    ["spotlight", "Spotlight", "The earlier rounds fade back, and a spotlight sits behind the final"],
    ["none", "As now", "The final looks like every other game"],
  ],
  endBox: [
    ["spin", "Spinning trophy", "A spinning trophy (and golden toilet) until it's decided, then the name"],
    ["shimmer", "Shimmer", "A gold shimmer on the champion's box; the Toilet Bowl's one drips"],
    ["mystery", "Who's it gonna be", "A big ? with the two names trading places until it's decided"],
    ["none", "As now", "The plain boxes"],
  ],
  champTheme: [
    ["gold", "Black & gold", "Black with gold lettering and a shimmer"],
    ["fight", "Fight night", "Red spotlights on black, 'Main event'"],
    ["primetime", "Prime time", "Navy and stars, like a TV night game"],
    ["royal", "Royal", "Purple velvet and a crown"],
  ],
  toiletTheme: [
    ["porcelain", "Porcelain", "White bathroom tiles, brown trim, flies buzzing around"],
    ["gasstation", "Gas-station bathroom", "Grimy green tiles, a flickering light and graffiti"],
    ["biohazard", "Biohazard", "Hazard stripes and toxic green"],
    ["combine", "Drunk combine", "Turf, yard lines, a stopwatch and beer"],
  ],
  extras: [
    ["faceoff", "Pictures facing off", "Both managers' pictures with VS, above the score"],
    ["tape", "Tale of the tape", "Record, seed, points, projection and the all-time series, side by side"],
    ["stakes", "What's at stake", "'Winner: 2026 champion' / 'Loser runs the drunk NFL combine'"],
    ["countdown", "Kickoff countdown", "A clock to the first kickoff, then LIVE"],
    ["meter", "Trophy / flush meter", "Each one's chance to win it (or, Toilet Bowl, to lose it)"],
  ],
  champEnd: [
    ["confetti", "Confetti and a crown", "Gold confetti, and a crown drops onto the winner's picture"],
    ["fireworks", "Fireworks", "Fireworks over the winner's picture"],
    ["goldrain", "Trophy rain", "Trophies and gold coins pour down behind the winner"],
    ["stamp", "Champion stamp", "A big CHAMPION stamp slams onto the winner's picture"],
  ],
  toiletEnd: [
    ["flush", "Flushed", "The loser's picture spins down the drain"],
    ["tprain", "Toilet paper rain", "Rolls of toilet paper pour down on the loser"],
    ["stamp", "Last place stamp", "A LAST PLACE stamp slams onto the loser's picture"],
    ["plunger", "Plunger", "A plunger drops onto the loser's picture"],
  ],
  champIntro: [
    ["fight", "Fight Night pay-per-view", "Walkouts through smoke, tale of the tape, face-off with lightning"],
    ["trailer", "Movie trailer", "Black title cards between slow push-ins: 'Only one lifts the trophy'"],
    ["primetime", "Sunday Night open", "TV graphics, both in uniform, fireworks, kickoff"],
    ["vs", "Fighting-game VS", "Character select, VS slam, health bars, FIGHT!"],
  ],
  toiletIntro: [
    ["nature", "Nature documentary", "A calm narrator observes two of the league's weakest specimens"],
    ["horror", "Horror trailer", "Flickering light: 'One of them… runs the 40… drunk.'"],
    ["sadfight", "Sad Fight Night", "The pay-per-view, live from a gas-station bathroom"],
    ["combine", "Drunk combine preview", "Both as combine prospects, with their (drunk) measurables"],
  ],
} as const;

type Ids<K extends keyof typeof OPTIONS> = (typeof OPTIONS)[K][number][0];

export interface Picks {
  banner: Ids<"banner">;
  finalCard: Ids<"finalCard">;
  endBox: Ids<"endBox">;
  champTheme: Ids<"champTheme">;
  toiletTheme: Ids<"toiletTheme">;
  extras: Ids<"extras">[];
  champEnd: Ids<"champEnd">;
  toiletEnd: Ids<"toiletEnd">;
  champIntro: Ids<"champIntro">;
  toiletIntro: Ids<"toiletIntro">;
}

/** Isaiah's picks (2026-12-31). */
export const DEFAULT_PICKS: Picks = {
  banner: "posters",
  finalCard: "big",
  endBox: "spin",
  champTheme: "fight",
  toiletTheme: "gasstation",
  extras: ["faceoff", "tape", "countdown", "stakes", "meter"],
  champEnd: "confetti",
  toiletEnd: "flush",
  champIntro: "fight",
  toiletIntro: "horror",
};

const KEY = "ff:finals-picks";

function parse(raw: string | null): Picks {
  if (!raw) return DEFAULT_PICKS;
  try {
    return { ...DEFAULT_PICKS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PICKS;
  }
}

/** Saves one pick (the dev picker) and tells every finals piece on the page to redraw. */
export function setPick<K extends keyof Picks>(key: K, value: Picks[K]) {
  const next = { ...parse(localStorage.getItem(KEY)), [key]: value };
  localStorage.setItem(KEY, JSON.stringify(next));
  (window as unknown as { __picks?: Picks }).__picks = next;
  window.dispatchEvent(new Event("ff:finals-picks"));
}

export function usePicks(): Picks {
  const raw = useDevSetting(KEY);
  return useMemo(() => parse(raw), [raw]);
}
