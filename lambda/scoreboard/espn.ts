import { scoreGame, type CorePlay, type EspnSummary } from "../../src/lib/live/scoring";
import { judge, keepLast, sameWeek, SHORT_HOLD_MS } from "../../src/lib/live/keep";
import { POST_GAME_MS } from "../../src/lib/live/season";
import { playerKey, yahooTeam, type GameReading, type GameState, type LivePoints } from "../../src/lib/live/types";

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

/** This week's games, or a given week's for backfills (the regular season's, or with `type` 3 a playoff round's). */
export function getScoreboard(week?: number, type = 2): Promise<EspnScoreboard> {
  return getJson(week ? `${SITE}/scoreboard?seasontype=${type}&week=${week}` : `${SITE}/scoreboard`);
}

const REGULAR = 2;
const PLAYOFFS = 3;

/** The NFL season a date can belong to starts in March: ESPN naming a later one before then is a mistake. */
export const seasonStarted = (year: number, now: number) => now >= Date.UTC(year, 2, 1);

/**
 * The scoreboard to score from. ESPN's "current week" can jump while the last one still has games to
 * play or finish, or jump back; scoring the wrong week would take everyone's points away. Then the week
 * we're on is asked for by name. Throws if ESPN won't give it, and the file stays as it is.
 */
export async function trustedBoard(
  board: EspnScoreboard,
  previous: LivePoints | null,
  now: number,
): Promise<EspnScoreboard> {
  if (!previous || (previous.seasonType !== REGULAR && previous.seasonType !== PLAYOFFS)) return board;
  const at = (season: number, type: number, week: number) => season * 10_000 + type * 100 + week;
  const was = at(previous.season, previous.seasonType, previous.week);
  const is = at(board.season.year, board.season.type, board.week.number);
  if (is === was) return board;
  const games = Object.values(previous.games);
  const unfinished = games.some((g) => !!g.start && Date.parse(g.start) + POST_GAME_MS > now);
  const wrong = is < was ? games.some((g) => g.state !== "pre") : unfinished || !seasonStarted(board.season.year, now);
  if (!wrong) return board;
  console.error(
    `ESPN says season ${board.season.year} type ${board.season.type} week ${board.week.number}; staying on week ${previous.week}`,
  );
  const ours = await getScoreboard(previous.week, previous.seasonType);
  if (at(ours.season.year, ours.season.type, ours.week.number) !== was)
    throw new Error(`ESPN won't give week ${previous.week}; keeping the last file`);
  return ours;
}

async function getPlays(eventId: string): Promise<CorePlay[]> {
  const base = `${CORE}/events/${eventId}/competitions/${eventId}/plays?limit=500`;
  const first = await getJson<{ count?: number; pageCount: number; items: CorePlay[] }>(base);
  const items = [...first.items];
  for (let page = 2; page <= (first.pageCount ?? 1); page++) {
    items.push(...(await getJson<{ items: CorePlay[] }>(`${base}&page=${page}`)).items);
  }
  // ESPN says how many plays there are; a list well short of that is only part of the game.
  if (typeof first.count === "number" && items.length < first.count * 0.9)
    throw new Error(`Only ${items.length} of ${first.count} plays for ${eventId}`);
  return items;
}

/** Scores one game with the league's rules. */
export async function scoreEvent(eventId: string) {
  const [summary, plays] = await Promise.all([
    getJson<EspnSummary>(`${SITE}/summary?event=${eventId}`),
    getPlays(eventId),
  ]);
  return scoreGame(summary, plays);
}

/**
 * Fantasy points for every player and defense in the week's started games. A game ESPN won't answer for
 * (after one retry), or answers with only part of (see judge), keeps its points from `previous`, the last
 * file written, and so does any player or game missing from an answer: a problem at ESPN never takes
 * points off the site.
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
        ...(e.status.type.state !== "pre" && Number.isFinite(score) && Number.isFinite(oppScore)
          ? { score, oppScore }
          : {}),
      };
    }
  }

  const last = previous && sameWeek(previous, live) ? previous : null;
  const readings: Record<string, GameReading> = { ...last?.readings };
  const unread: string[] = [];
  // A game ESPN has back at "not started" after its kickoff is treated as still on (keepLast keeps its status).
  const started = board.events.filter(
    (e) => e.status.type.state !== "pre" || (Date.parse(e.date) <= now.getTime() && !!last?.readings?.[e.id]),
  );
  // A few games at a time, to be polite to ESPN.
  for (let i = 0; i < started.length; i += 4) {
    await Promise.all(
      started.slice(i, i + 4).map(async (e) => {
        const teams = (e.competitions[0]?.competitors ?? []).map((c) => yahooTeam(c.team.abbreviation));
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const scored = await score(e.id);
            const prev = readings[e.id];
            const verdict = scored.shape ? judge(scored.shape, e.status.type.state === "post", prev) : "ok";
            const shortSince = prev?.shortSince ?? now.toISOString();
            if (verdict === "ok" || (verdict === "short" && now.getTime() - Date.parse(shortSince) >= SHORT_HOLD_MS)) {
              for (const p of scored.players) live.players[playerKey(p.name, p.team)] = p;
              for (const d of scored.defenses) live.defenses[d.team] = d;
              if (scored.shape) readings[e.id] = scored.shape;
              return;
            }
            if (verdict === "short") readings[e.id] = { ...prev, shortSince };
            console.error(
              `Game ${e.id}, attempt ${attempt + 1}: ${verdict} answer ${JSON.stringify(scored.shape)}, last good ${JSON.stringify(prev)}`,
            );
            if (verdict === "short") break;
          } catch (err) {
            console.error(`Game ${e.id}, attempt ${attempt + 1}:`, err);
          }
        }
        console.error(`Kept last points for game ${e.id} (${teams.join(" vs ")})`);
        unread.push(...teams);
      }),
    );
  }
  if (Object.keys(readings).length) live.readings = readings;

  const kept = keepLast(last, live) ?? live;
  // A started game with nothing from ESPN now or before: its zeros aren't real, so no week closes on them.
  // One with points from before says when they're from, so the page can say ESPN is behind on it.
  for (const team of unread) {
    if (!kept.games[team]) continue;
    if (!kept.defenses[team]) kept.games[team] = { ...kept.games[team], unscored: true };
    else if (last) kept.games[team] = { ...kept.games[team], pointsAt: last.games[team]?.pointsAt ?? last.updatedAt };
  }
  return kept;
}
