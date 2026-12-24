import { currentMatchups } from "../../src/content/matchups";
import { playoffBracket, toiletBowlBracket, type PostseasonBracket } from "../../src/content/postseason";
import { RECAP_WEEK } from "../../src/content/recaps";
import { standings } from "../../src/content/standings";
import { weeklyData } from "../../src/content/weekly";
import { matchupDone, type WeekMatchups } from "../../src/lib/matchups/types";
import { applyLivePoints } from "../../src/lib/live/apply";
import { POST_GAME_MS } from "../../src/lib/live/season";
import { playerKey, type LivePoints } from "../../src/lib/live/types";
import { LEAGUE_ALERTS } from "../../src/lib/notify/config";
import {
  byeAlert,
  gamesIn,
  resultAlert,
  touchdownAlerts,
  touchdownsIn,
  type Touchdowns,
} from "../../src/lib/notify/alerts";
import { seedTeams } from "../../src/lib/playoffs/seed";
import { decided, fillBracket, nextWeek, resultOf, type Results, type WeekResult } from "../../src/lib/season/auto";
import { managerRecap } from "../../src/lib/weekly/recap";
import nflSchedule from "../../public/beta/nfl-schedule.json";
import pool from "../../public/beta/players.json";
import { cached } from "./beta-news";
import { getLive } from "./beta-live";
import { loadSeasonPoints } from "./beta-profile";
import { loadProjections } from "./beta-projections";
import type { AuthResult, AuthStore } from "./core";
import { deliver, type Note } from "./notify";

// The league site moving from week to week on its own (see src/lib/season/auto.ts). Every minute, once
// the week's games are over, the week's final scores are worked out and saved, and finished side bets
// are settled. The page reads both from /api/league.

import { REGULAR_SEASON_WEEKS, SEASON } from "../../src/lib/season/config";
const seeded = seedTeams(standings);
const espnIds = new Map((pool as { id: string; espn?: string }[]).map((p) => [p.id, p.espn]));

/** Whether every game of the week is over and past its post-game check. */
function weekOver(week: number, live: LivePoints | null, now: number): boolean {
  if (!live || live.season !== SEASON || live.seasonType === 1) return false;
  if (live.week !== week) return live.week > week || live.seasonType === 3;
  const games = Object.values(live.games);
  return (
    games.length > 0 &&
    games.every((g) => g.state === "post" && (!g.start || now - Date.parse(g.start) >= POST_GAME_MS))
  );
}

/** The current week's scores once it's over, or null. */
async function finishedWeek(now: number): Promise<WeekResult | null> {
  const file = currentMatchups;
  if (file.status !== "final" && !weekOver(file.week, await getLive(now), now)) return null;
  return resultOf(file, await loadSeasonPoints());
}

/** Runs every minute: saves a finished week's scores (and later stat corrections), then settles bets on it. */
export async function leagueTick(store: AuthStore, now = Date.now()): Promise<void> {
  const r = await finishedWeek(now);
  if (!r) return;
  const saved = await store.getResults();
  const old = saved[String(r.week)];
  // Yahoo's own numbers are never replaced by ESPN's.
  if (!old?.official || r.official) {
    if (JSON.stringify(old) !== JSON.stringify(r)) {
      saved[String(r.week)] = r;
      await store.putResults(saved);
    }
  }
  await settleFinished(store, saved);
}

/**
 * Settles every matched bet on a finished matchup. ESPN's points can be a little off Yahoo's, so bets
 * wait for Tuesday's stat corrections, and a game closer than a point (or a tie) is left to the
 * commissioner until the week's file has Yahoo's final score.
 */
async function settleFinished(store: AuthStore, results: Results): Promise<void> {
  if (!Object.values(results).some((r) => r.official || r.corrected)) return;
  for (const bet of await store.listBets()) {
    const r = results[String(bet.week)];
    if (bet.status !== "matched" || !bet.taker || !r || !(r.official || r.corrected)) continue;
    const side = decided(r, bet.teams[0], bet.teams[1]);
    if (side !== 0 && side !== 1) continue;
    const winner = bet.teams[side] === bet.pick ? bet.bettor : bet.taker;
    await store.updateBet(bet.id, "matched", { status: "settled", winner, auto: true, changedAt: Date.now() });
  }
}

/**
 * The league site's notifications, checked every minute: how everyone's game came out, once the week's
 * recap is up, and touchdowns by each manager's own players. (Mentions in the league chat go out as
 * they're posted, from beta-chat.ts.) What's been sent is saved before sending, so nobody hears the same
 * thing twice.
 */
export async function leagueAlerts(store: AuthStore, now = Date.now()): Promise<void> {
  if (!LEAGUE_ALERTS) return;
  const [results, live, { seen }] = await Promise.all([store.getResults(), getLive(now), store.getSockets()]);
  const bracket = fillBracket(toiletBowlBracket, seeded, results);
  const recaps = await newRecap(store, bracket, seen);
  const touchdowns = await newTouchdowns(store, results, live, seen, now);
  await deliver(store, [...recaps, ...touchdowns]);
}

/**
 * Everyone's result when a new week's recap goes live (RECAP_WEEK moves on). It opens the recap, and uses
 * the same scores. The site deploys before this does, so the recap is there by the time anyone taps.
 */
async function newRecap(store: AuthStore, bracket: PostseasonBracket, seen: Record<string, string>): Promise<Note[]> {
  const week = weeklyData.find((w) => w.week === RECAP_WEEK);
  if (!week || seen[RECAP_SEEN] === String(RECAP_WEEK)) return [];
  await store.setSeen(RECAP_SEEN, String(RECAP_WEEK));
  // The first check ever only records the recap that was already up.
  if (seen[RECAP_SEEN] === undefined) return [];
  const inToiletBowl = new Set(gamesIn(bracket, seeded, week.week).flatMap((g) => g.teams));
  return week.teams.map(({ manager, points }) => {
    const r = managerRecap(week, manager);
    const url = `/?recap=${week.week}`;
    if (!r?.opponent || r.opponentPoints === null)
      return { ...byeAlert(manager, points, r?.scoreRank ?? week.teams.length, week.teams.length, week.week), url };
    const safe = week.week > REGULAR_SEASON_WEEKS && !inToiletBowl.has(manager);
    return {
      ...resultAlert({ manager, points: r.points }, { manager: r.opponent, points: r.opponentPoints }, week.week, safe),
      url,
    };
  });
}
const RECAP_SEEN = "alert-recap";

async function newTouchdowns(
  store: AuthStore,
  results: Results,
  live: LivePoints | null,
  seen: Record<string, string>,
  now: number,
): Promise<Note[]> {
  if (
    !live ||
    live.season !== SEASON ||
    live.seasonType !== 2 ||
    !Object.values(live.games).some((g) => g.state !== "pre")
  )
    return [];
  const key = `alert-td-${live.week}`;
  const before = seen[key] ? (JSON.parse(seen[key]) as Touchdowns) : null;
  const after = touchdownsIn(live, before ?? {});
  const saved = JSON.stringify(after);
  if (saved === seen[key]) return [];
  await store.setSeen(key, saved);
  // The first look at a week only records what's already happened.
  if (!before) return [];
  const week = live.week === currentMatchups.week ? currentMatchups : await upcoming(results);
  if (week?.week !== live.week) return [];
  // Everyone hears about his own players' touchdowns, with the score when he has a game that week.
  // Tapping one opens the league site, which opens on your own matchup.
  const scored = applyLivePoints(week, live);
  return [
    ...scored.matchups.flatMap(({ teams: [a, b] }) => [
      ...touchdownAlerts(a, b, before, after, live, now),
      ...touchdownAlerts(b, a, before, after, live, now),
    ]),
    ...(scored.byes ?? []).flatMap((b) => touchdownAlerts(b.team, null, before, after, live, now)),
  ].map((n) => ({ ...n, url: "/" }));
}

/** Next week's matchups, once this week's scores are corrected (Tuesday evening) and the brackets are set. */
async function upcoming(results: Results): Promise<WeekMatchups | null> {
  const done = results[String(currentMatchups.week)];
  if (!done || !(done.corrected || done.official)) return null;
  const week = currentMatchups.week + 1;
  const proj = await cached(`league-proj-${week}`, () => loadProjections(SEASON, week), 30 * 60_000).catch(() => null);
  const games =
    (nflSchedule.weeks as Record<string, Record<string, { opp: string; home: boolean; start?: string }>>)[
      String(week)
    ] ?? {};
  return nextWeek(
    currentMatchups,
    {
      playoffs: fillBracket(playoffBracket, seeded, results),
      toiletbowl: fillBracket(toiletBowlBracket, seeded, results),
    },
    seeded,
    (p) => {
      const g = games[p.nflTeam];
      const espn = espnIds.get(playerKey(p.name, p.nflTeam));
      const projected =
        (p.position === "DEF" ? proj?.defenses[p.nflTeam] : espn ? proj?.players[espn] : undefined) ?? 0;
      const when = g?.start
        ? new Date(g.start).toLocaleString("en-US", {
            timeZone: "America/Denver",
            weekday: "short",
            hour: "numeric",
            minute: "2-digit",
          })
        : "";
      return { projected, game: g ? `${when} ${g.home ? "vs" : "@"} ${g.opp}`.trim() : "Bye" };
    },
  );
}

/** What the page needs to roll over by itself. Public: it's the same scores the site shows everyone. */
export async function getLeague(store: AuthStore): Promise<AuthResult> {
  const results = await cached("league-results", () => store.getResults(), 30_000);
  return { status: 200, body: { results, next: await upcoming(results) } };
}

/** Why a bet on this matchup can't be placed or taken right now, or null if it can. */
export async function betProblem(
  store: AuthStore,
  bet: { week: number; teams: readonly string[] },
): Promise<string | null> {
  const results = await store.getResults();
  const next = await upcoming(results);
  const week = [currentMatchups, ...(next ? [next] : [])].find((w) => w.week === bet.week);
  const plays = (w: WeekMatchups) => w.matchups.find((m) => m.teams.every((t) => bet.teams.includes(t.manager)));
  if (!week || !plays(week)) return "That matchup isn't open for bets.";
  const now = plays(applyLivePoints(week, await getLive()));
  if (results[String(bet.week)] || week.status === "final" || (now && matchupDone(now)))
    return "That matchup is over, so it's closed for bets.";
  return null;
}
