import { currentMatchups } from "../../src/content/matchups";
import { playoffBracket, toiletBowlBracket, type PostseasonBracket } from "../../src/content/postseason";
import { pastRecords } from "../../src/content/pastRecords";
import { RECAP_WEEK } from "../../src/content/recaps";
import { standings } from "../../src/content/standings";
import { weeklyData } from "../../src/content/weekly";
import { matchupDone, type WeekMatchups } from "../../src/lib/matchups/types";
import { applyLivePoints } from "../../src/lib/live/apply";
import { POST_GAME_MS } from "../../src/lib/live/season";
import { playerKey, type LivePoints } from "../../src/lib/live/types";
import { LEAGUE_ALERTS } from "../../src/lib/notify/config";
import {
  blunderAlerts,
  blundersIn,
  byeAlert,
  gamesIn,
  resultAlert,
  touchdownAlerts,
  touchdownsIn,
  type Blunders,
  type Touchdowns,
} from "../../src/lib/notify/alerts";
import { decidedAlerts, longAlerts, longsIn, momentHash, recentGame, type Longs } from "../../src/lib/notify/moments";
import { momentRoast } from "../../src/lib/notify/moment-roasts";
import { recordNews } from "../../src/lib/notify/records";
import { weeksAsSeason } from "../../src/lib/seasons/records";
import { isOutStatus } from "../../src/lib/beta/engine";
import { injuryClass } from "../../src/lib/notify/injuryMoments";
import { FUTURES_WEEK, isFuture, outcomeOf, race, winnerOf } from "../../src/lib/bets/kinds";
import { type BetKind, kindOf } from "../../src/lib/bets/types";
import { seedTeams } from "../../src/lib/playoffs/seed";
import {
  fillBracket,
  nextWeek,
  resultOf,
  teamsOf,
  withDecided,
  type Results,
  type WeekResult,
} from "../../src/lib/season/auto";
import { managerRecap } from "../../src/lib/weekly/recap";
import nflSchedule from "../../public/beta/nfl-schedule.json";
import pool from "../../public/beta/players.json";
import { cached, loadInjuries, nameKey } from "./beta-news";
import { getLive } from "./beta-live";
import { broadcast } from "./beta-push";
import { loadSeasonPoints } from "./beta-profile";
import { loadProjections } from "./beta-projections";
import { betActions } from "../../src/lib/beta/actions";
import { withIds } from "./actions";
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
 * Settles every matched bet that's been decided (src/lib/bets/kinds.ts says how each kind is). ESPN's
 * points can be a little off Yahoo's, so bets wait for Tuesday's stat corrections, and one closer than a
 * point to its line waits for the week's file to have Yahoo's final score. One right on its line is a
 * push: nobody pays.
 */
async function settleFinished(store: AuthStore, results: Results): Promise<void> {
  if (!Object.values(results).some((r) => r.official || r.corrected)) return;
  let settled = false;
  for (const bet of await store.listBets()) {
    if (bet.status !== "matched" || !bet.taker) continue;
    const outcome = outcomeOf(bet, results, seeded);
    if (!outcome) continue;
    const patch = {
      status: "settled" as const,
      winner: winnerOf(bet, outcome),
      auto: true as const,
      changedAt: Date.now(),
    };
    const actions = withIds(betActions(bet, { ...bet, ...patch }, patch.changedAt, null));
    if (await store.updateBet(bet.id, "matched", patch, undefined, actions)) settled = true;
  }
  if (settled) await broadcast(store, { type: "bets" });
}

/**
 * The league site's notifications, checked every minute: how everyone's game came out, once the week's
 * recap is up, touchdowns by each manager's own players, the injury report on them, and league records. (Mentions in the league chat go out as
 * they're posted, from beta-chat.ts.) What's been sent is saved before sending, so nobody hears the same
 * thing twice.
 */
export async function leagueAlerts(store: AuthStore, now = Date.now()): Promise<void> {
  if (!LEAGUE_ALERTS) return;
  const [results, live, { seen }] = await Promise.all([store.getResults(), getLive(now), store.getSockets()]);
  const bracket = fillBracket(toiletBowlBracket, seeded, results);
  const recaps = await newRecap(store, bracket, fillBracket(playoffBracket, seeded, results), seen);
  const touchdowns = await newTouchdowns(store, results, live, seen, now);
  const injuries = await newInjuries(store, live, seen);
  // On its own, so nothing wrong with it can hold up the others.
  const records = await newRecords(store, results, live, seen, now).catch((err) => {
    console.error("record alerts failed", err);
    return [];
  });
  await deliver(store, [...recaps, ...touchdowns, ...injuries, ...records]);
}

/** League records that are close or have just fallen (src/lib/notify/records.ts), each told once. */
async function newRecords(
  store: AuthStore,
  results: Results,
  live: LivePoints | null,
  seen: Record<string, string>,
  now: number,
): Promise<Note[]> {
  if (!live || live.season !== SEASON || live.seasonType !== 2) return [];
  if (!Object.values(live.games).some((g) => recentGame(g, now))) return [];
  const week = live.week === currentMatchups.week ? currentMatchups : await upcoming(results);
  if (week?.week !== live.week) return [];
  const scored = applyLivePoints(week, live);
  const before = weeklyData.filter((w) => w.week < live.week);
  const news = recordNews(
    [...scored.matchups.flatMap((m) => m.teams), ...(scored.byes ?? []).map((b) => b.team)],
    live,
    pastRecords,
    // Season-long records need every week so far.
    before.length === live.week - 1 ? weeksAsSeason(SEASON, before) : null,
    now,
  );
  const key = `alert-records-${live.week}`;
  const told = seen[key] ? new Set(JSON.parse(seen[key]) as string[]) : null;
  const fresh = news.filter((n) => !told?.has(n.key));
  if (!told || fresh.length) await store.setSeen(key, JSON.stringify([...(told ?? []), ...fresh.map((n) => n.key)]));
  // The first look at a week only records where things stand.
  return told ? fresh.flatMap((n) => n.alerts.map((a) => ({ ...a, url: "/#history" }))) : [];
}

/** More of one kind at once than this is the report being swapped out or coming back short, not news. */
const MOST_AT_ONCE = 12;

/**
 * Who's in a set this time, kept in `seen` under `key`: the set as it was last time (null the first time), with
 * this time's saved if it changed.
 */
async function lastTime(store: AuthStore, seen: Record<string, string>, key: string, now: string[]) {
  const was = seen[key] ? new Set(JSON.parse(seen[key]) as string[]) : null;
  if (!was || was.size !== now.length || now.some((k) => !was.has(k))) await store.setSeen(key, JSON.stringify(now));
  return was;
}

/**
 * ESPN's injury report, to each player's manager, each once a week (the first look at a week only records where
 * everyone stands): a starter newly listed as Out, and one listed Questionable or Doubtful who's cleared (Active or
 * off the report), both before his game; and anyone on the roster coming off injured reserve.
 */
async function newInjuries(store: AuthStore, live: LivePoints | null, seen: Record<string, string>): Promise<Note[]> {
  const week = currentMatchups;
  if (week.status === "final") return [];
  let injuries: Awaited<ReturnType<typeof loadInjuries>>;
  try {
    injuries = await loadInjuries();
  } catch {
    return [];
  }
  const teams = [...week.matchups.flatMap((m) => m.teams), ...(week.byes ?? []).map((b) => b.team)];
  const players = teams.flatMap((t) =>
    t.players
      .filter((p) => p.position !== "DEF")
      .map((p) => ({
        manager: t.manager,
        p,
        id: `${t.manager}|${nameKey(p.name)}`,
        status: injuryClass(injuries[nameKey(p.name)]?.status),
        starter: p.slot !== "BN" && p.slot !== "IR",
        pre: !live || live.week !== week.week || (live.games[p.nflTeam]?.state ?? "pre") === "pre",
      })),
  );
  type Player = (typeof players)[number];
  const ids = (list: Player[]) => list.map((o) => o.id);

  // Out: everyone reported so far this week, so a player who comes back and is ruled Out again isn't news twice.
  const out = players.filter((o) => o.starter && o.pre && isOutStatus(injuries[nameKey(o.p.name)]?.status));
  const outKey = `alert-out-${week.week}`;
  const toldOut = seen[outKey] ? new Set(JSON.parse(seen[outKey]) as string[]) : null;
  const allOut = new Set([...(toldOut ?? []), ...ids(out)]);
  if (!toldOut || allOut.size !== toldOut.size) await store.setSeen(outKey, JSON.stringify([...allOut]));
  const newlyOut = toldOut ? out.filter((o) => !toldOut.has(o.id)) : [];

  // Cleared: a starter who was Questionable or Doubtful last look, and is fine now.
  const wasQ = await lastTime(
    store,
    seen,
    `alert-q-${week.week}`,
    ids(players.filter((o) => o.starter && o.pre && o.status === "q")),
  );
  const cleared = wasQ ? players.filter((o) => wasQ.has(o.id) && o.starter && o.pre && o.status === "ok") : [];

  // Off IR: anyone on the roster who was on injured reserve last look, and is back (healthy or listed Questionable).
  const wasIr = await lastTime(store, seen, `alert-ir-${week.week}`, ids(players.filter((o) => o.status === "ir")));
  const activated = wasIr ? players.filter((o) => wasIr.has(o.id) && (o.status === "ok" || o.status === "q")) : [];

  const game = (manager: string) => week.matchups.find((m) => m.teams.some((t) => t.manager === manager));
  const url = (manager: string) => {
    const m = game(manager);
    const pair = m && ([manager, m.teams.find((t) => t.manager !== manager)!.manager] as [string, string]);
    return `/${momentHash(pair ?? null)}`;
  };
  const few = (list: Player[]) => (list.length > MOST_AT_ONCE ? [] : list);
  return [
    ...newlyOut.map(({ manager, p, id }) => ({
      to: manager,
      title: `${p.name} is out`,
      body: `He's in your starting lineup. ${momentRoast("out", manager, `${week.week}|${id}`)}`,
      url: url(manager),
      sound: "out" as const,
    })),
    ...few(cleared).map(({ manager, p, id }) => ({
      to: manager,
      title: `${p.name} is good to go`,
      body: `He's cleared to play, and he's in your starting lineup. ${momentRoast("cleared", manager, `${week.week}|${id}`)}`,
      url: url(manager),
      sound: "cleared" as const,
    })),
    ...few(activated).map(({ manager, p, id }) => ({
      to: manager,
      title: `${p.name} is off IR`,
      body: `${p.slot === "IR" ? "He's back, so he can't stay in your IR spot." : "He's back."} ${momentRoast("activated", manager, `${week.week}|${id}`)}`,
      url: url(manager),
      sound: "activated" as const,
    })),
  ];
}

/**
 * Everyone's result when a new week's recap goes live (RECAP_WEEK moves on). It opens the recap, and uses
 * the same scores. The site deploys before this does, so the recap is there by the time anyone taps.
 */
async function newRecap(
  store: AuthStore,
  bracket: PostseasonBracket,
  playoffs: PostseasonBracket,
  seen: Record<string, string>,
): Promise<Note[]> {
  const week = weeklyData.find((w) => w.week === RECAP_WEEK);
  if (!week || seen[RECAP_SEEN] === String(RECAP_WEEK)) return [];
  await store.setSeen(RECAP_SEEN, String(RECAP_WEEK));
  // The first check ever only records the recap that was already up.
  if (seen[RECAP_SEEN] === undefined) return [];
  const toiletGames = gamesIn(bracket, seeded, week.week);
  const inToiletBowl = new Set(toiletGames.flatMap((g) => g.teams));
  // The title game and the Toilet Bowl: the last round of each bracket.
  const finalOf = (b: PostseasonBracket, games: ReturnType<typeof gamesIn>) =>
    b.rounds.at(-1)?.week === week.week ? new Set(games.flatMap((g) => g.teams)) : new Set<string>();
  const titleGame = finalOf(playoffs, gamesIn(playoffs, seeded, week.week));
  const toiletBowl = finalOf(bracket, toiletGames);
  const top = Math.max(...week.teams.map((t) => t.points));
  const bottom = Math.min(...week.teams.map((t) => t.points));
  return week.teams.map(({ manager, points }) => {
    const r = managerRecap(week, manager);
    const url = `/?recap=${week.week}`;
    if (!r?.opponent || r.opponentPoints === null)
      return { ...byeAlert(manager, points, r?.scoreRank ?? week.teams.length, week.teams.length, week.week), url };
    const safe = week.week > REGULAR_SEASON_WEEKS && !inToiletBowl.has(manager);
    const won = r.points > r.opponentPoints;
    const lost = r.points < r.opponentPoints;
    const moment =
      won && titleGame.has(manager)
        ? "champ"
        : lost && toiletBowl.has(manager)
          ? "toilet"
          : points === top
            ? "high"
            : points === bottom
              ? "low"
              : undefined;
    return {
      ...resultAlert(
        { manager, points: r.points },
        { manager: r.opponent, points: r.opponentPoints },
        week.week,
        safe,
        moment,
      ),
      // The week's best and worst scores take over his starters on that week's matchup (MatchupTakeover.tsx).
      url:
        moment === "high" || moment === "low"
          ? `/#matchups/${[manager, r.opponent].join("-vs-").toLowerCase()}/w${week.week}`
          : url,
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
  // Touchdowns, mistakes (lost fumbles, interceptions, missed kicks), and long ones (50+ yard touchdowns and
  // field goals, pick-sixes), each saved under its own key; and the games already decided.
  const tdKey = `alert-td-${live.week}`;
  const badKey = `alert-bad-${live.week}`;
  const longKey = `alert-long-${live.week}`;
  const doneKey = `alert-decided-${live.week}`;
  const tdBefore = seen[tdKey] ? (JSON.parse(seen[tdKey]) as Touchdowns) : null;
  const badBefore = seen[badKey] ? (JSON.parse(seen[badKey]) as Blunders) : null;
  const longBefore = seen[longKey] ? (JSON.parse(seen[longKey]) as Longs) : null;
  const decided = new Set(seen[doneKey] ? (JSON.parse(seen[doneKey]) as string[]) : []);
  const tdAfter = touchdownsIn(live, tdBefore ?? {});
  const badAfter = blundersIn(live, badBefore ?? {});
  const longAfter = longsIn(live, longBefore ?? {});
  const [tdSaved, badSaved, longSaved] = [JSON.stringify(tdAfter), JSON.stringify(badAfter), JSON.stringify(longAfter)];
  const tdNew = tdSaved !== seen[tdKey];
  const badNew = badSaved !== seen[badKey];
  const longNew = longSaved !== seen[longKey];
  if (tdNew) await store.setSeen(tdKey, tdSaved);
  if (badNew) await store.setSeen(badKey, badSaved);
  if (longNew) await store.setSeen(longKey, longSaved);
  // The first look at a week only records what's already happened.
  const tellTd = tdNew && !!tdBefore;
  const tellBad = badNew && !!badBefore;
  const tellLong = longNew && !!longBefore;
  const week = live.week === currentMatchups.week ? currentMatchups : await upcoming(results);
  if (week?.week !== live.week) return [];
  // Everyone hears about his own players' touchdowns, with the score when he has a game that week, and
  // about his opponent's starters'; about his own starters' mistakes and his opponent's; his own long field
  // goals; and his game once it's decided. Tapping one opens your matchup on the league site and plays it there.
  const scored = applyLivePoints(week, live);
  const longs = longBefore ? { before: longBefore, after: longAfter } : undefined;
  const each = (a: Parameters<typeof touchdownAlerts>[0], b: Parameters<typeof touchdownAlerts>[1]) => [
    ...(tellTd ? touchdownAlerts(a, b, tdBefore!, tdAfter, live, now, longs) : []),
    ...(tellBad ? blunderAlerts(a, b, badBefore!, badAfter, live, now) : []),
    ...(tellLong ? longAlerts(a, b, longBefore!, longAfter, tdBefore ?? {}, tdAfter, live, now) : []),
  ];
  const done = scored.matchups.flatMap(({ teams: [a, b] }) => {
    const d = decidedAlerts(a, b, live, now);
    if (!d || decided.has(d.key)) return [];
    decided.add(d.key);
    return d.alerts;
  });
  if (done.length) {
    await store.setSeen(doneKey, JSON.stringify([...decided]));
    // The first look at a week only records the games already decided.
    if (!seen[doneKey]) done.length = 0;
  } else if (!seen[doneKey]) await store.setSeen(doneKey, "[]");
  return [
    ...scored.matchups.flatMap(({ teams: [a, b] }) => [...each(a, b), ...each(b, a)]),
    ...(scored.byes ?? []).flatMap((b) => each(b.team, null)),
    ...done,
  ].map(({ hash, ...n }) => ({ ...n, url: `/${hash}` }));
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

/** Why a bet can't be placed or taken right now, or null if it can. */
export async function betProblem(
  store: AuthStore,
  bet: { week: number; teams: readonly string[]; pick?: string; kind?: BetKind },
): Promise<string | null> {
  const kind = kindOf(bet);
  const results = await store.getResults();
  if (isFuture(kind)) {
    const seasonOver =
      !!results[String(FUTURES_WEEK)] || (currentMatchups.week === FUTURES_WEEK && currentMatchups.status === "final");
    if (bet.week !== FUTURES_WEEK) return "That bet isn't open.";
    if (seasonOver) return "The season is over, so that's closed for bets.";
    if (kind === "season") return null;
    // Games of this week that are already over count too, so nobody bets on a team that's just gone out.
    const { alive, decided } = race(
      kind,
      withDecided(results, applyLivePoints(currentMatchups, await getLive())),
      seeded,
    );
    const what = kind === "champion" ? "The title" : "The Toilet Bowl";
    if (decided) return `${what} has been decided, so it's closed for bets.`;
    if (!bet.pick || !alive.has(bet.pick))
      return kind === "champion"
        ? `${bet.pick} is out of the playoffs.`
        : `${bet.pick} can't lose the Toilet Bowl anymore.`;
    return null;
  }
  const next = await upcoming(results);
  const week = [currentMatchups, ...(next ? [next] : [])].find((w) => w.week === bet.week);
  if (kind === "top") {
    if (!week) return "That week isn't open for bets.";
    if (results[String(bet.week)] || week.status === "final") return "That week is over, so it's closed for bets.";
    if (!bet.pick || !teamsOf(week).some((t) => t.manager === bet.pick)) return `${bet.pick} isn't playing that week.`;
    return null;
  }
  const plays = (w: WeekMatchups) => w.matchups.find((m) => m.teams.every((t) => bet.teams.includes(t.manager)));
  if (!week || !plays(week)) return "That matchup isn't open for bets.";
  const now = plays(applyLivePoints(week, await getLive()));
  if (results[String(bet.week)] || week.status === "final" || (now && matchupDone(now)))
    return "That matchup is over, so it's closed for bets.";
  return null;
}
