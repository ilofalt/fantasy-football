import { defenseTotals, seasonLines } from "../../src/lib/live/season";
import { nameKey } from "../../src/lib/live/types";
import { vsPosition, type VsPositionTable } from "../../src/lib/players/vsPosition";
import pool from "../../public/beta/players.json";
import type { AuthResult } from "./core";
import { getLive } from "./beta-live";
import { getJson, lastGood, type Loose } from "./beta-news";
import { loadSeasonPoints } from "./beta-profile";

type StatLine = Record<string, number>;

// Season stats for every NFL player, for the Players tab's stat grid. ESPN's "by athlete" list
// with isqualified=false has everyone who has recorded a stat (about 2,100 players over 3 pages).
// Cached for 10 minutes, so a dozen managers make one set of calls. Fantasy points don't come from this
// list: they're the site's own scoring, so they're all there even when ESPN's list isn't.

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

interface EspnRows {
  season: number;
  /** By ESPN athlete id: his name key and season stats. */
  players: Record<string, { key: string; line: StatLine }>;
}

const MAX_PAGES = 5;
const getPage = (page: number): Promise<Loose> =>
  getJson(`${BY_ATHLETE}?isqualified=false&seasontype=2&limit=1000&page=${page}`);

/** Every page of the list, in order. The first says how many there are; the rest are fetched together. */
async function loadPages(): Promise<Loose[]> {
  const first = await getPage(1);
  const pages = Math.min(MAX_PAGES, Number(first.pagination?.pages ?? 1));
  const rest = Array.from({ length: Math.max(0, pages - 1) }, (_, i) => getPage(i + 2));
  return [first, ...(await Promise.all(rest))];
}

async function loadRows(): Promise<EspnRows> {
  const players: EspnRows["players"] = {};
  let season = 0;
  for (const data of await loadPages()) {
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
      const id = String(a.athlete?.id ?? "");
      if (id) players[id] = { key: nameKey(String(a.athlete?.displayName ?? "")), line };
    }
  }
  // An empty or half list isn't an answer: the last good one stands.
  const count = Object.keys(players).length;
  if (!count || (season === most.season && count < most.count * 0.9))
    throw new Error(`ESPN listed only ${count} players`);
  most = { season, count };
  return { season, players };
}
/** The most players ESPN has listed this season: the list only grows. */
let most = { season: 0, count: 0 };

export async function getSeasonStats(): Promise<AuthResult> {
  const [sp, live, rows] = await Promise.all([
    loadSeasonPoints(),
    getLive(),
    lastGood("season-stats", loadRows).catch((): EspnRows => ({ season: 0, players: {} })),
  ]);
  // Without the season's points every total would be this week's alone, so the grid says it's unavailable instead.
  if (!sp)
    return { status: 200, body: { season: 0, columns: STAT_COLUMNS, players: {}, defenses: {}, unavailable: true } };
  const totals = seasonLines(sp, live);
  const players: SeasonStats["players"] = {};
  const put = (id: string, key: string, line: StatLine) => {
    const t = totals.get(key);
    const full: StatLine = t ? { gamesPlayed: t.games, ...line, fpts: Math.round(t.fpts * 100) / 100 } : line;
    players[id] = STAT_COLUMNS.map((c) => (c in full ? full[c] : null));
  };
  for (const [id, r] of Object.entries(rows.players)) put(id, r.key, r.line);
  // Anyone ESPN's list left out still has his points and games.
  for (const p of pool as { name: string; espn?: string }[])
    if (p.espn && !players[p.espn] && totals.has(nameKey(p.name))) put(p.espn, nameKey(p.name), {});
  const stats: SeasonStats = {
    season: rows.season || sp.season,
    columns: STAT_COLUMNS,
    players,
    defenses: defenseTotals(sp, live),
  };
  return { status: 200, body: { ...stats } };
}

/** Each defense's rank against each position this season (src/lib/players/vsPosition.ts), worked out once per season file. */
let vsCache: { at: string; table: VsPositionTable } | null = null;
export async function getVsPosition(): Promise<AuthResult> {
  const sp = await loadSeasonPoints();
  if (!sp) return { status: 200, body: { teams: {} } };
  if (vsCache?.at !== sp.updatedAt)
    vsCache = { at: sp.updatedAt, table: vsPosition(sp, pool as { name: string; pos: string; team: string }[]) };
  return { status: 200, body: { season: sp.season, teams: vsCache.table } };
}
