import { history } from "@/content/history";
import { winPct, type StandingRow } from "@/lib/playoffs/seed";
import { REGULAR_SEASON_WEEKS, SEASON } from "@/lib/season/config";

// Regular-season standings, worked out from this season's games in history.json (the weekly update
// appends each week's six games there). Seeds on the Playoffs and Toilet Bowl tabs are computed from
// this; the brackets themselves live in postseason.ts.

export { REGULAR_SEASON_WEEKS };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Rows from a season's regular-season games, sorted by record, then points for (Yahoo's tiebreak). */
export function standingsFrom(
  games: typeof history.games,
  season: number,
): { rows: StandingRow[]; throughWeek: number } {
  const played = games
    .filter((g) => g.year === season && g.type === "regular" && g.week <= REGULAR_SEASON_WEEKS)
    .sort((a, b) => a.week - b.week);
  const rows = new Map<string, StandingRow & { results: ("W" | "L" | "T")[] }>();
  const row = (manager: string) => {
    let r = rows.get(manager);
    if (!r)
      rows.set(
        manager,
        (r = { manager, wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, streak: "", results: [] }),
      );
    return r;
  };
  for (const g of played) {
    for (const [me, pf, pa] of [
      [g.a, g.aScore, g.bScore],
      [g.b, g.bScore, g.aScore],
    ] as const) {
      const r = row(me);
      r.pointsFor += pf;
      r.pointsAgainst += pa;
      const result = pf > pa ? "W" : pf < pa ? "L" : "T";
      if (result === "W") r.wins++;
      else if (result === "L") r.losses++;
      else r.ties++;
      r.results.push(result);
    }
  }
  const out = [...rows.values()].map(({ results, ...r }): StandingRow => {
    const last = results[results.length - 1];
    let n = 0;
    for (let i = results.length - 1; i >= 0 && results[i] === last; i--) n++;
    return {
      ...r,
      pointsFor: round2(r.pointsFor),
      pointsAgainst: round2(r.pointsAgainst),
      streak: last ? `${last}${n}` : "",
    };
  });
  out.sort((a, b) => winPct(b) - winPct(a) || b.pointsFor - a.pointsFor);
  return { rows: out, throughWeek: played.reduce((w, g) => Math.max(w, g.week), 0) };
}

const current = standingsFrom(history.games, SEASON);

/** The last regular-season week in the standings. */
export const STANDINGS_THROUGH_WEEK = current.throughWeek;

export const standings: StandingRow[] = current.rows;

/** Shown above both brackets until the regular season is final. */
export function seedingNote(): string {
  return STANDINGS_THROUGH_WEEK < REGULAR_SEASON_WEEKS
    ? `Seeds as of Week ${STANDINGS_THROUGH_WEEK}. Week ${REGULAR_SEASON_WEEKS} can still shuffle them.`
    : "Final seeds.";
}
