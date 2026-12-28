import { FAAB_BALANCES } from "@/content/faab";
import { currentMatchups } from "@/content/matchups";
import { postseasonWeekPoints } from "@/content/pointsRace";
import { standings } from "@/content/standings";
import type { BetaState, BoxEntry, Game, Pos, RosterEntry } from "@/lib/beta/types";
import type { HistoryGame } from "@/lib/history/types";
import { playerKey } from "@/lib/live/types";
import { enteredFinal, type RosterPlayer, type WeekMatchups } from "@/lib/matchups/types";
import { finishWeek, teamsOf, type Results } from "@/lib/season/auto";

// The real (Yahoo) league, in the shape the beta's pages read, so the league site can show the same pages.
// Everything here comes from the site's own files, copied from Yahoo in the weekly update, with ESPN's
// points over the week in progress. It is read-only: lineups, adds and trades are made on Yahoo, and the
// week's final scores are Yahoo's (a file marked "final", pointsRace.ts) as soon as they're entered.

export { SEASON } from "@/lib/season/config";
import { SEASON } from "@/lib/season/config";

const idOf = (p: RosterPlayer) => playerKey(p.name, p.nflTeam);
const entryOf = (p: RosterPlayer): RosterEntry => ({
  id: idOf(p),
  name: p.name,
  pos: p.position as Pos,
  team: p.nflTeam,
  slot: p.slot,
});

const gamesOf = (w: WeekMatchups): Game[] =>
  w.matchups.map((m): Game => {
    const [a, b] = m.teams.map((t) => t.manager);
    return m.place ? [a, b, m.bracket, m.place] : m.bracket ? [a, b, m.bracket] : [a, b];
  });

const boxesOf = (w: WeekMatchups): Record<string, BoxEntry[]> =>
  Object.fromEntries(
    teamsOf(w).map((t) => [
      t.manager,
      t.players.map((p): BoxEntry => ({
        ...entryOf(p),
        points: p.points ?? null,
        ...(p.statLine ? { line: p.statLine } : {}),
      })),
    ]),
  );

/**
 * `week` is the week the site is on as it stands (live points and final scores laid over it), and
 * `results` the finished weeks the site scored itself, which Yahoo's numbers replace once they're entered.
 */
export function leagueState(week: WeekMatchups, results: Results, history: readonly HistoryGame[]): BetaState {
  const scores: BetaState["scores"] = {};
  for (const g of history) {
    if (g.year !== SEASON) continue;
    const wk = (scores[String(g.week)] ??= {});
    wk[g.a] = g.aScore;
    wk[g.b] = g.bScore;
  }
  for (const r of Object.values(results))
    if (r.week <= week.week) scores[String(r.week)] = { ...r.scores, ...scores[String(r.week)] };
  for (const w of postseasonWeekPoints) scores[String(w.week)] = { ...scores[String(w.week)], ...w.points };

  const matchups: BetaState["matchups"] = { [String(week.week)]: gamesOf(week) };
  const boxes: NonNullable<BetaState["boxes"]> = {};
  if (week.status === "final") {
    scores[String(week.week)] = Object.fromEntries(teamsOf(week).map((t) => [t.manager, t.points ?? 0]));
    boxes[String(week.week)] = boxesOf(week);
  }
  // The site has rolled over by itself: the week that just finished is still the newest file.
  if (currentMatchups.week < week.week) {
    const done = finishWeek(currentMatchups, results[String(currentMatchups.week)]);
    matchups[String(done.week)] = gamesOf(done);
    boxes[String(done.week)] = boxesOf(done);
  }

  return {
    season: SEASON,
    week: week.week,
    settings: { tradeReviewHours: 48, tradeDeadline: null, lineupsLocked: false },
    teams: Object.fromEntries(
      teamsOf(week).map((t) => {
        const r = standings.find((s) => s.manager === t.manager);
        return [
          t.manager,
          {
            manager: t.manager,
            faab: FAAB_BALANCES[t.manager] ?? 0,
            roster: t.players.map(entryOf),
            picks: [],
            base: { w: r?.wins ?? 0, l: r?.losses ?? 0, t: r?.ties ?? 0 },
          },
        ];
      }),
    ),
    // What only Yahoo knows (claims, open trades, who's on waivers) stays there.
    onWaivers: {},
    claims: [],
    waiverPriority: [],
    trades: [],
    matchups,
    scores,
    boxes,
    adjustments: [],
    log: [],
  };
}

/**
 * Points and Yahoo's projection for everyone on a roster this week, by player id; and for every game
 * whose points are Yahoo's, not ESPN's live ones (the week is final, or the file has his finished
 * game), his complete stat line.
 */
export function rosterNumbers(week: WeekMatchups): {
  points: Map<string, number>;
  projected: Map<string, number>;
  lines: Map<string, string>;
} {
  const points = new Map<string, number>();
  const projected = new Map<string, number>();
  const lines = new Map<string, string>();
  for (const t of teamsOf(week))
    for (const p of t.players) {
      if (p.points !== undefined) points.set(idOf(p), p.points);
      projected.set(idOf(p), p.projected);
      if ((week.status === "final" || enteredFinal(p)) && p.line !== undefined) lines.set(idOf(p), p.line);
    }
  return { points, projected, lines };
}
