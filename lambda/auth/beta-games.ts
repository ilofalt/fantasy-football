import { getJson } from "./beta-news";

// Which NFL teams' games have kicked off this week, from ESPN's public scoreboard. The beta locks a
// player in place once his game starts. Cached for 30 seconds so a burst of lineup saves makes one
// call. If ESPN can't be reached, nothing is treated as started (lineups stay open) rather than
// locking everyone out.

const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const TTL_MS = 30_000;
const FIX: Record<string, string> = { WSH: "WAS" };

// One for each league's week: the beta's, and Second Season's round.
const cache = new Map<string, { at: number; teams: Set<string> }>();

/** `type` is ESPN's: 2 for the regular season, 3 for the playoffs. */
export async function startedTeams(
  season: number,
  week: number,
  now = Date.now(),
  type: 2 | 3 = 2,
): Promise<Set<string>> {
  const key = `${season}-${type}-${week}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.teams;
  const teams = new Set<string>();
  try {
    const data = await getJson(`${SITE}/scoreboard?seasontype=${type}&week=${week}&dates=${season}`);
    for (const ev of data.events ?? []) {
      const comp = ev.competitions?.[0];
      const kickoff = Date.parse(comp?.date ?? ev.date ?? "");
      const state = comp?.status?.type?.state ?? ev.status?.type?.state;
      if (state === "pre" && !(kickoff <= now)) continue;
      for (const c of comp?.competitors ?? []) {
        const abbr = c.team?.abbreviation;
        if (abbr) teams.add(FIX[abbr] ?? abbr);
      }
    }
  } catch {
    return hit?.teams ?? teams;
  }
  cache.set(key, { at: now, teams });
  return teams;
}
