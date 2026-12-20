import { scoreGame, type CorePlay, type EspnSummary } from "../../src/lib/live/scoring";
import { playerKey, yahooTeam, type GameState, type LivePoints } from "../../src/lib/live/types";

// ESPN's public (unofficial, undocumented) NFL JSON. No key needed.
const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const CORE = "https://sports.core.api.espn.com/v2/sports/football/leagues/nfl";

export interface ScoreboardEvent {
  id: string;
  date: string;
  status: { type: { state: GameState; shortDetail?: string }; period?: number; clock?: number };
  competitions: { competitors: { team: { abbreviation: string }; homeAway?: string; score?: string }[] }[];
}

export interface EspnScoreboard {
  season: { year: number; type: number };
  week: { number: number };
  events: ScoreboardEvent[];
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return (await res.json()) as T;
}

/** This week's games, or a given week's (regular season) for backfills. */
export function getScoreboard(week?: number): Promise<EspnScoreboard> {
  return getJson(week ? `${SITE}/scoreboard?seasontype=2&week=${week}` : `${SITE}/scoreboard`);
}

async function getPlays(eventId: string): Promise<CorePlay[]> {
  const base = `${CORE}/events/${eventId}/competitions/${eventId}/plays?limit=500`;
  const first = await getJson<{ pageCount: number; items: CorePlay[] }>(base);
  const items = [...first.items];
  for (let page = 2; page <= (first.pageCount ?? 1); page++) {
    items.push(...(await getJson<{ items: CorePlay[] }>(`${base}&page=${page}`)).items);
  }
  return items;
}

/** Scores one game with the league's rules. */
export async function scoreEvent(eventId: string) {
  const [summary, plays] = await Promise.all([getJson<EspnSummary>(`${SITE}/summary?event=${eventId}`), getPlays(eventId)]);
  return scoreGame(summary, plays);
}

/**
 * Fantasy points for every player and defense in the week's started games. A game ESPN won't answer
 * for (after one retry) keeps its players' points from `previous`, the last file written, so a
 * hiccup never makes a player's points vanish from the site for a minute.
 */
export async function buildLivePoints(
  board: EspnScoreboard,
  now = new Date(),
  previous: LivePoints | null = null,
  score: typeof scoreEvent = scoreEvent,
): Promise<LivePoints> {
  const live: LivePoints = {
    source: "ESPN",
    season: board.season.year,
    seasonType: board.season.type,
    week: board.week.number,
    updatedAt: now.toISOString(),
    games: {},
    players: {},
    defenses: {},
  };

  for (const e of board.events) {
    const teams = e.competitions[0]?.competitors ?? [];
    for (const c of teams) {
      const other = teams.find((o) => o !== c);
      const score = c.score !== undefined && c.score !== "" ? Number(c.score) : NaN;
      const oppScore = other?.score !== undefined && other.score !== "" ? Number(other.score) : NaN;
      live.games[yahooTeam(c.team.abbreviation)] = {
        state: e.status.type.state,
        detail: e.status.type.shortDetail ?? "",
        start: e.date,
        ...(e.status.type.state === "in" && typeof e.status.period === "number" && typeof e.status.clock === "number"
          ? { period: e.status.period, clock: e.status.clock }
          : {}),
        ...(other ? { opp: yahooTeam(other.team.abbreviation), home: c.homeAway === "home" } : {}),
        ...(e.status.type.state !== "pre" && Number.isFinite(score) && Number.isFinite(oppScore) ? { score, oppScore } : {}),
      };
    }
  }

  const started = board.events.filter((e) => e.status.type.state !== "pre");
  // A few games at a time, to be polite to ESPN.
  for (let i = 0; i < started.length; i += 4) {
    await Promise.all(
      started.slice(i, i + 4).map(async (e) => {
        let scored: Awaited<ReturnType<typeof scoreEvent>> | null = null;
        for (let attempt = 0; attempt < 2 && !scored; attempt++) {
          try {
            scored = await score(e.id);
          } catch (err) {
            console.error(`Game ${e.id}, attempt ${attempt + 1}:`, err);
          }
        }
        if (scored) {
          for (const p of scored.players) live.players[playerKey(p.name, p.team)] = p;
          for (const d of scored.defenses) live.defenses[d.team] = d;
          return;
        }
        // ESPN didn't answer: this game's players keep the points from the last file.
        if (!previous || previous.week !== live.week || previous.season !== live.season || previous.seasonType !== live.seasonType) return;
        const teams = new Set((e.competitions[0]?.competitors ?? []).map((c) => yahooTeam(c.team.abbreviation)));
        for (const [k, p] of Object.entries(previous.players)) if (teams.has(p.team)) live.players[k] = p;
        for (const [k, d] of Object.entries(previous.defenses)) if (teams.has(d.team)) live.defenses[k] = d;
        console.error(`Kept last points for game ${e.id} (${[...teams].join(" vs ")})`);
      }),
    );
  }

  return live;
}
