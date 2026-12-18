import { history } from "./history";
import { REMAINING_SCHEDULE } from "./schedule";
import { standings, STANDINGS_THROUGH_WEEK } from "./standings";
import { playoffOdds, teamModel } from "@/lib/playoffs/odds";

const SEASON = 2026;

/** Every score posted this season through the last final week. */
export const seasonScores: Record<string, number[]> = {};
for (const g of history.games) {
  if (g.year !== SEASON || g.week > STANDINGS_THROUGH_WEEK || g.type !== "regular") continue;
  (seasonScores[g.a] ??= []).push(g.aScore);
  (seasonScores[g.b] ??= []).push(g.bScore);
}

// Computed once at build time (static export), seeded so it's stable.
export const odds = playoffOdds({
  standings,
  scores: seasonScores,
  schedule: REMAINING_SCHEDULE.filter((w) => w.week > STANDINGS_THROUGH_WEEK),
});

/**
 * How much a team's weekly score swings around its average this season (one
 * standard deviation). Live win chances use it for the points still to come.
 */
export const GAME_SD = teamModel(seasonScores).sd;

export const oddsFor = (manager: string) => odds.find((o) => o.manager === manager) ?? null;
