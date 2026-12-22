import {
  ESPN_POSITIONS,
  ESPN_PRO_TEAMS,
  projectedDefensePoints,
  projectedPlayerPoints,
  type WeekProjections,
} from "../../src/lib/live/projections";
import type { AuthResult, AuthStore } from "./core";
import { cached, type Loose } from "./beta-news";

// This week's projected points for every NFL player, free agents included, in the league's scoring.
// ESPN's fantasy API has a projection for everyone; its stats are scored with rules/scoring.json
// (src/lib/live/projections.ts). Cached for 30 minutes, so a dozen managers make one call.

const HOSTS = ["https://lm-api-reads.fantasy.espn.com", "https://fantasy.espn.com"];
const SLOTS = [0, 2, 4, 6, 17, 16]; // QB, RB, WR, TE, K, D/ST

async function fetchPlayers(season: number, week: number): Promise<Loose[]> {
  // ESPN refuses a limit without a sort (400 FILTER_LIMIT_MISSING_SORT), and only this week's stats
  // are needed (a full season's stats make the response about three times bigger).
  const filter = JSON.stringify({
    players: {
      filterSlotIds: { value: SLOTS },
      filterActive: { value: true },
      filterStatsForCurrentSeasonScoringPeriodId: { value: [week] },
      sortPercOwned: { sortPriority: 1, sortAsc: false },
      limit: 2000,
    },
  });
  let last: unknown;
  for (const host of HOSTS) {
    try {
      const res = await fetch(
        `${host}/apis/v3/games/ffl/seasons/${season}/segments/0/leaguedefaults/1?view=kona_player_info&scoringPeriodId=${week}`,
        {
          headers: { "X-Fantasy-Filter": filter, accept: "application/json" },
          signal: AbortSignal.timeout(12_000),
        },
      );
      if (!res.ok) throw new Error(`${res.status} from ${host}`);
      const data = (await res.json()) as Loose;
      if (Array.isArray(data.players)) return data.players;
      throw new Error(`no players from ${host}`);
    } catch (err) {
      last = err;
    }
  }
  throw last;
}

export async function loadProjections(season: number, week: number): Promise<WeekProjections> {
  const out: WeekProjections = { season, week, players: {}, defenses: {} };
  for (const entry of await fetchPlayers(season, week)) {
    const p: Loose = entry.player ?? entry;
    const pos = ESPN_POSITIONS[Number(p.defaultPositionId)];
    if (!pos) continue;
    // This week's projection (source 1), as one week (split 1).
    const proj: Loose | undefined = (p.stats ?? []).find(
      (s: Loose) =>
        Number(s.statSourceId) === 1 &&
        Number(s.scoringPeriodId) === week &&
        Number(s.seasonId) === season &&
        Number(s.statSplitTypeId ?? 1) === 1,
    );
    if (!proj?.stats) continue;
    let pts = pos === "DEF" ? projectedDefensePoints(proj.stats) : projectedPlayerPoints(proj.stats);
    // If ESPN's stat ids ever change and nothing maps, its own total is better than a zero.
    if (pts === 0 && Number(proj.appliedTotal) > 0) pts = Math.round(Number(proj.appliedTotal) * 100) / 100;
    if (pos === "DEF") {
      const team = ESPN_PRO_TEAMS[Number(p.proTeamId)];
      if (team) out.defenses[team] = pts;
    } else if (p.id !== undefined) {
      out.players[String(p.id)] = pts;
    }
  }
  return out;
}

/** GET /api/beta/projections: the beta's current week. */
export async function getProjections(store: AuthStore): Promise<AuthResult> {
  const league = await store.getBeta();
  if (!league) return { status: 200, body: { unavailable: true } };
  const { season, week } = league.state;
  try {
    return {
      status: 200,
      body: { ...(await cached(`projections-${season}-${week}`, () => loadProjections(season, week), 30 * 60_000)) },
    };
  } catch {
    return { status: 200, body: { season, week, players: {}, defenses: {}, unavailable: true } };
  }
}
