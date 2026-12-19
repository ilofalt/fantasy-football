import { getJson } from "./beta-news";

// Which NFL teams' games have kicked off this week, from ESPN's public scoreboard. The beta locks a
// player in place once his game starts. Cached for 30 seconds so a burst of lineup saves makes one
// call. If ESPN can't be reached, nothing is treated as started (lineups stay open) rather than
// locking everyone out.

const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const TTL_MS = 30_000;
const FIX: Record<string, string> = { WSH: "WAS" };

let cache: { key: string; at: number; teams: Set<string> } | null = null;

export async function startedTeams(season: number, week: number, now = Date.now()): Promise<Set<string>> {
  const key = `${season}-${week}`;
  if (cache && cache.key === key && now - cache.at < TTL_MS) return cache.teams;
  const teams = new Set<string>();
  try {
    const data = await getJson(`${SITE}/scoreboard?seasontype=2&week=${week}&dates=${season}`);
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
    return cache?.key === key ? cache.teams : teams;
  }
  cache = { key, at: now, teams };
  return teams;
}
