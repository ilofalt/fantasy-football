import { defenseTotals, seasonTotals } from "../../src/lib/live/season";
import { nameKey } from "../../src/lib/live/types";
import type { LivePoints } from "../../src/lib/live/types";
import type { AuthResult } from "./core";
import { cached, getJson, type Loose } from "./beta-news";
import { loadSeasonPoints } from "./beta-profile";

type StatLine = Record<string, number>;

// Season stats for every NFL player, for the Players tab's stat grid. ESPN's "by athlete" list
// with isqualified=false has everyone who has recorded a stat (about 2,100 players over 3 pages).
// Cached by the shared 10-minute cache, so a dozen managers make one set of calls.

const BY_ATHLETE = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/statistics/byathlete";

/** The columns sent to the page, in order. FPTS uses the league's scoring. */
export const STAT_COLUMNS = [
  "gamesPlayed",
  "fpts",
  "completions",
  "passingAttempts",
  "passingYards",
  "passingTouchdowns",
  "interceptions",
  "rushingAttempts",
  "rushingYards",
  "rushingTouchdowns",
  "rushingFirstDowns",
  "receivingTargets",
  "receptions",
  "receivingYards",
  "receivingTouchdowns",
  "receivingFirstDowns",
  "receivingYardsAfterCatch",
  "fumblesLost",
  "fieldGoalsMade",
  "fieldGoalAttempts",
  "longFieldGoalMade",
  "fieldGoalsMade50",
  "extraPointsMade",
  "extraPointAttempts",
] as const;

export interface SeasonStats {
  season: number;
  columns: readonly string[];
  /** Keyed by ESPN athlete id; values line up with `columns` (null = no stat). */
  players: Record<string, (number | null)[]>;
  /** Team defenses: season points and games, by team (Yahoo style). */
  defenses: Record<string, { fpts: number; games: number }>;
}

async function load(): Promise<SeasonStats> {
  // FPTS is the league's points summed over scored games: nothing is worked out from these stats.
  const [sp, live] = await Promise.all([
    loadSeasonPoints(),
    getJson("https://ff.isaiahofalt.com/data/live-points.json").catch(() => null) as Promise<LivePoints | null>,
  ]);
  const totals = seasonTotals(sp, live);
  const players: SeasonStats["players"] = {};
  let season = 0;
  for (let page = 1; page <= 5; page++) {
    const data: Loose = await getJson(`${BY_ATHLETE}?isqualified=false&seasontype=2&limit=1000&page=${page}`);
    season ||= Number(data.requestedSeason?.year) || 0;
    const cats: Loose[] = data.categories ?? [];
    for (const a of data.athletes ?? []) {
      const line: StatLine = {};
      (a.categories ?? []).forEach((c: Loose, i: number) => {
        const names: string[] = cats.find((x) => x.name === c.name)?.names ?? cats[i]?.names ?? [];
        names.forEach((n, j) => {
          const v = Number(String(c.totals?.[j] ?? "").replace(/,/g, ""));
          // Some stats appear in two categories (TDs in "scoring"); keep the first.
          if (Number.isFinite(v) && !(n in line)) line[n] = v;
        });
      });
      line.fumblesLost = (line.rushingFumblesLost ?? 0) + (line.receivingFumblesLost ?? 0);
      const pts = totals.get(nameKey(String(a.athlete?.displayName ?? "")));
      if (pts !== undefined) line.fpts = Math.round(pts * 100) / 100;
      const id = String(a.athlete?.id ?? "");
      if (id) players[id] = STAT_COLUMNS.map((c) => (c in line ? line[c] : null));
    }
    if (page >= Number(data.pagination?.pages ?? 1)) break;
  }
  return { season, columns: STAT_COLUMNS, players, defenses: defenseTotals(sp, live) };
}

export async function getSeasonStats(): Promise<AuthResult> {
  try {
    return { status: 200, body: { ...(await cached("season-stats", load)) } };
  } catch {
    return { status: 200, body: { season: 0, columns: STAT_COLUMNS, players: {}, defenses: {}, unavailable: true } };
  }
}
