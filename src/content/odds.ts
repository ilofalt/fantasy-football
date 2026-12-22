import { history } from "./history";
import { REMAINING_SCHEDULE } from "./schedule";
import { postseasonWeekPoints } from "./pointsRace";
import { playoffBracket, toiletBowlBracket } from "./postseason";
import { REGULAR_SEASON_WEEKS, standings, STANDINGS_THROUGH_WEEK } from "./standings";
import { playoffOdds, teamModel } from "@/lib/playoffs/odds";
import { postseasonOutlook } from "@/lib/playoffs/postseason";
import { seedTeams } from "@/lib/playoffs/seed";
import { SEASON } from "@/lib/season/config";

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

/** Every score so far, the postseason weeks included (byes too: those lineups are scored all the same). */
const allScores = Object.fromEntries(
  Object.entries(seasonScores).map(([m, xs]) => [
    m,
    [...xs, ...postseasonWeekPoints.map((w) => w.points[m]).filter((x) => x !== undefined)],
  ]),
);
export const SCORES_THROUGH_WEEK = Math.max(STANDINGS_THROUGH_WEEK, ...postseasonWeekPoints.map((w) => w.week));

const outlooks =
  STANDINGS_THROUGH_WEEK >= REGULAR_SEASON_WEEKS
    ? postseasonOutlook(playoffBracket, toiletBowlBracket, seedTeams(standings), allScores)
    : null;
/** What a manager plays next and his title or Toilet Bowl odds. Null until the regular season is over. */
export const outlookFor = (manager: string) => outlooks?.[manager] ?? null;
