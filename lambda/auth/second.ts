import { COMMISSIONER } from "../../src/content/managers";
import { currentMatchups } from "../../src/content/matchups";
import pool from "../../public/beta/players.json";
import { clearAt, leagueDay, livePointsOf, round2 } from "../../src/lib/beta/engine";
import { type BonusId, eliminated, knockedOut, liveNow, onBye, roundOf, weekName } from "../../src/lib/beta/rules";
import {
  blunderAlerts,
  blundersIn,
  type Blunders,
  type ScoringTeam,
  touchdownAlerts,
  touchdownsIn,
  type Touchdowns,
} from "../../src/lib/notify/alerts";
import { decidedAlerts, longAlerts, longsIn, type Longs } from "../../src/lib/notify/moments";
import { getLive } from "./beta-live";
import { addKickers, newSecondSeason, payAll, rollOver, type SecondSeed } from "../../src/lib/beta/second";
import type { BetaState, Pos, RoundGames } from "../../src/lib/beta/types";
import type { WeekProjections } from "../../src/lib/live/projections";
import { nameKey, playerKey, yahooTeam } from "../../src/lib/live/types";
import { ssNotifying, yahooDone } from "./ss-gate";
import { teamsOf } from "../../src/lib/season/auto";
import { SEASON, SECOND_SEASON } from "../../src/lib/season/config";
import { actionsBetween } from "../../src/lib/beta/actions";
import { withIds } from "./actions";
import { betaAction, getBeta, settle } from "./beta";
import { cached, getJson, type Loose } from "./beta-news";
import { loadSeasonPoints } from "./beta-profile";
import { broadcast } from "./beta-push";
import type { AuthResult, AuthStore } from "./core";
import { checkLineups, deliver, type Note } from "./notify";

// Second Season (/ss.html, src/lib/beta/second.ts) on the server. It's the beta's code over its own saved
// league and chat: secondStore hands the beta's functions a store whose league and chat are these, so
// nothing done here can touch the beta.

export const secondStore = (store: AuthStore): AuthStore => ({
  ...store,
  site: "ss",
  getBeta: store.getSecond,
  putBeta: store.putSecond,
  getChat: store.getSecondChat,
  putChat: store.putSecondChat,
  getChatArchive: store.getSecondChatArchive,
});

/** Everyone's roster on Yahoo, from the league site's current week file. */
const seed = (): SecondSeed[] =>
  teamsOf(currentMatchups).map((t) => ({
    manager: t.manager,
    wins: Number(t.record.split("-")[0]) || 0,
    roster: t.players.map((p) => ({
      id: playerKey(p.name, p.nflTeam),
      name: p.name,
      pos: p.position as Pos,
      team: p.nflTeam,
      slot: p.slot,
    })),
  }));

export const getSecond = (store: AuthStore, manager: string) => getBeta(secondStore(store), manager);

/** The beta's tools that make no sense for four rounds. */
const NOT_HERE = new Set([
  "reset-rosters",
  "keepers",
  "keeper-rules",
  "next-season",
  "generate-schedule",
  "set-matchups",
]);

export async function secondAction(
  store: AuthStore,
  manager: string,
  action: string,
  body: Record<string, unknown>,
): Promise<AuthResult> {
  const ss = secondStore(store);
  if (NOT_HERE.has(action)) return { status: 404, body: { error: "Second Season doesn't have that." } };
  if (action !== "init") return betaAction(ss, manager, action, body);
  if (manager !== COMMISSIONER)
    return { status: 403, body: { error: "Only the commissioner can start Second Season." } };
  const now = Date.now();
  const old = await ss.getBeta();
  if (old && body.confirmReset !== true)
    return { status: 400, body: { error: "Second Season is already on. Confirm to start it over." } };
  const version = old?.version ?? 0;
  const made = newSecondSeason(seed(), SEASON, now, yahooDone(now), null, await loadSeasonPoints());
  if (!(await ss.putBeta(made, version, withIds(actionsBetween(null, made, now, manager, "init")))))
    return { status: 409, body: { error: "Try again." } };
  await broadcast(ss, { type: "ss", version: version + 1 }, now);
  return getBeta(ss, manager);
}

/** Pays a bonus for something done outside the league state (a chat post, a suggestion). Never fails the thing itself. */
export async function reward(store: AuthStore, manager: string, id: BonusId): Promise<void> {
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const cur = await store.getSecond();
      if (!cur) return;
      const next = payAll(cur.state, [[manager, id]]);
      if (next === cur.state) return;
      if (await store.putSecond(next, cur.version, withIds(actionsBetween(cur.state, next, Date.now(), null))))
        return await broadcast(store, { type: "ss", version: cur.version + 1 });
    }
  } catch (err) {
    console.error("bonus failed", err);
  }
}

// --- Every minute ----------------------------------------------------------------

/**
 * Once Week 17's file has Yahoo's final numbers, gives every team its final Yahoo roster (starting the league if
 * nobody has; waiver claims stay), then keeps it moving with nobody online, pays for notifications, tells
 * managers when players are out, and checks lineups before each game day.
 */
export async function secondTick(store: AuthStore, now = Date.now()): Promise<void> {
  const ss = secondStore(store);
  const stored = await ss.getBeta();
  if (yahooDone(now) && !stored?.state.ss?.rolled) {
    const points = await loadSeasonPoints();
    const state = stored
      ? rollOver(stored.state, seed(), points, now)
      : newSecondSeason(seed(), SEASON, now, true, null, points);
    const version = stored?.version ?? 0;
    const actions = actionsBetween(stored?.state ?? null, state, now, null);
    if (!(await ss.putBeta(state, version, withIds(actions)))) return;
    await broadcast(ss, { type: "ss", version: version + 1 }, now);
    if (ssNotifying(now))
      await deliver(
        store,
        Object.keys(state.teams).map((to) => ({
          to,
          title: "Second Season rosters are final 🏈",
          body: `It's a guillotine bracket: lose and your whole team goes to waivers. Pick the 7 players you're keeping by ${keepBy(state)} at 11:59 PM Mountain, or your current starters stay. Every NFL player is on waivers until ${clearAt(state.weekly!.until)}: your claims are still in, and you can change them.`,
          url: "/ss.html#team",
        })),
      );
    return;
  }
  if (!stored) return;
  const filled = addKickers(stored.state, seed(), now);
  if (filled !== stored.state) {
    if (await ss.putBeta(filled, stored.version, withIds(actionsBetween(stored.state, filled, now, null))))
      await broadcast(ss, { type: "ss", version: stored.version + 1 }, now);
    return;
  }
  const cur = await settle(ss, now);
  if (!cur) return;
  if (ssNotifying(now)) await deliver(store, await touchdowns(store, cur.state, now));
  await checkLineups(store, cur.state, now);

  let next = cur.state;
  if (Object.keys(next.teams).some((m) => !next.ss!.earned[m]?.includes("notify"))) {
    const { subs } = await store.getPush();
    next = payAll(
      next,
      Object.values(subs).map((x) => [x.manager, "notify"] as const),
    );
  }
  const notes = outNotes(next, now);
  if (notes) next = { ...next, ss: { ...next.ss!, nudged: next.week } };
  const waivers = waiverNotes(next, now);
  if (waivers) next = { ...next, ss: { ...next.ss!, waiverNotes: waivers.sent } };
  if (next === cur.state) return;
  if (!(await ss.putBeta(next, cur.version, withIds(actionsBetween(cur.state, next, now, null))))) return;
  await broadcast(ss, { type: "ss", version: cur.version + 1 }, now);
  if (notes && ssNotifying(now)) await deliver(store, notes);
  if (waivers && ssNotifying(now)) await deliver(store, waivers.notes);
}

/**
 * Touchdowns by each manager's players while the round's games are on, with the score against this round's
 * opponent and a roast, as on the league site. What's been told is saved before sending (under its own key,
 * apart from the league site's), so nobody hears the same one twice, and the first look at a round only
 * records what already happened.
 */
async function touchdowns(store: AuthStore, state: BetaState, now: number): Promise<Note[]> {
  if (!state.ss) return [];
  const live = await getLive(now);
  if (!live || !liveNow(state, live) || !Object.values(live.games).some((g) => g.state !== "pre")) return [];
  const key = `ss-td-${live.season}-${live.week}`;
  const badKey = `ss-bad-${live.season}-${live.week}`;
  const longKey = `ss-long-${live.season}-${live.week}`;
  const doneKey = `ss-decided-${live.season}-${live.week}`;
  const { seen } = await store.getSockets();
  const before = seen[key] ? (JSON.parse(seen[key]) as Touchdowns) : null;
  const badBefore = seen[badKey] ? (JSON.parse(seen[badKey]) as Blunders) : null;
  const longBefore = seen[longKey] ? (JSON.parse(seen[longKey]) as Longs) : null;
  const decided = new Set(seen[doneKey] ? (JSON.parse(seen[doneKey]) as string[]) : []);
  const after = touchdownsIn(live, before ?? {});
  const badAfter = blundersIn(live, badBefore ?? {});
  const longAfter = longsIn(live, longBefore ?? {});
  const [saved, badSaved, longSaved] = [JSON.stringify(after), JSON.stringify(badAfter), JSON.stringify(longAfter)];
  const tdNew = saved !== seen[key];
  const badNew = badSaved !== seen[badKey];
  const longNew = longSaved !== seen[longKey];
  if (tdNew) await store.setSeen(key, saved);
  if (badNew) await store.setSeen(badKey, badSaved);
  if (longNew) await store.setSeen(longKey, longSaved);
  const tellTd = tdNew && !!before;
  const tellBad = badNew && !!badBefore;
  const tellLong = longNew && !!longBefore;
  const wk = String(state.week);
  // Starters' points: locked in as each game ends, live until then.
  const frozen = state.frozen?.[wk] ?? {};
  const scoring = (manager: string): ScoringTeam | null => {
    const t = state.teams[manager];
    if (!t) return null;
    const starters = t.roster.filter((r) => r.slot !== "BN" && r.slot !== "IR");
    return {
      manager,
      points: round2(starters.reduce((n, r) => n + (frozen[manager]?.[r.id] ?? livePointsOf(live, r)), 0)),
      players: t.roster.map((r) => ({ name: r.name, nflTeam: r.team, position: r.pos, slot: r.slot })),
    };
  };
  const games = state.matchups[wk] ?? [];
  const opponentOf = (m: string) => {
    const g = games.find(([a, b]) => a === m || b === m);
    return g ? scoring(g[0] === m ? g[1] : g[0]) : null;
  };
  const longs = longBefore ? { before: longBefore, after: longAfter } : undefined;
  const done = games.flatMap(([a, b]) => {
    const [ta, tb] = [scoring(a), scoring(b)];
    const d = ta && tb ? decidedAlerts(ta, tb, live, now) : null;
    if (!d || decided.has(d.key)) return [];
    decided.add(d.key);
    return d.alerts;
  });
  if (done.length || !seen[doneKey]) {
    await store.setSeen(doneKey, JSON.stringify([...decided]));
    // The first look at a round only records the games already decided.
    if (!seen[doneKey]) done.length = 0;
  }
  return [
    ...Object.keys(state.teams).flatMap((m) => [
      ...(tellTd ? touchdownAlerts(scoring(m)!, opponentOf(m), before!, after, live, now, longs) : []),
      // Each team's own starters' mistakes: to him, and to his opponent.
      ...(tellBad ? blunderAlerts(scoring(m)!, opponentOf(m), badBefore!, badAfter, live, now) : []),
      ...(tellLong
        ? longAlerts(scoring(m)!, opponentOf(m), longBefore!, longAfter, before ?? {}, after, live, now)
        : []),
    ]),
    ...done,
  ].map(({ hash, ...n }) => ({
    ...n,
    url: `/ss.html${hash}`,
  }));
}

/** The keep-7 deadline's day, as "Tuesday, Jan 12" in Mountain time. */
const keepBy = (state: BetaState) =>
  new Date(state.ss!.keepUntil).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "America/Denver",
  });

/**
 * The waivers after the cut clear on their own night (Thursday), not the usual Tuesday, so everyone hears
 * about them twice: when they open at the cut, and from 9 AM on the day they clear. Null when it isn't time.
 */
export function waiverNotes(state: BetaState, now: number): { sent: number; notes: Note[] } | null {
  const { ss, weekly } = state;
  if (!ss?.cut || !weekly?.all || weekly.until <= now) return null;
  const sent = ss.waiverNotes ?? 0;
  const when = clearAt(weekly.until);
  const to = Object.keys(state.teams).filter((m) => !knockedOut(state, m));
  if (sent < 1)
    return {
      sent: 1,
      notes: to.map((m) => ({
        to: m,
        title: "Every NFL player is on waivers 📋",
        body: `Teams are down to 7. Everyone else in the NFL, cut or not, is on waivers until ${when}, not the usual Tuesday. Put in your claims and rank them: the highest bid on each player wins.`,
        url: "/ss.html#waivers",
      })),
    };
  const day = leagueDay(now);
  const clears = leagueDay(weekly.until);
  if (sent < 2 && day.d === clears.d && day.m === clears.m && day.h >= 9)
    return {
      sent: 2,
      notes: to.map((m) => ({
        to: m,
        title: "Waivers clear tonight ⏰",
        body: `Every claim settles at 11:59 PM Mountain tonight, highest bid first. After that it's first come, first served until Wild Card weekend.`,
        url: "/ss.html#waivers",
      })),
    };
  return null;
}

/** Once a round, in the daytime: who has players that won't score again. Null when it isn't time. */
function outNotes(state: BetaState, now: number): Note[] | null {
  const { ss } = state;
  if (!ss?.cut || ss.done || !ss.field?.final || ss.nudged === state.week) return null;
  const { h } = leagueDay(now);
  if (h < 9 || h >= 21) return null;
  return Object.values(state.teams).flatMap((t) => {
    const out = t.roster.filter((r) => eliminated(state, r));
    if (!out.length) return [];
    const n = out.length;
    return [
      {
        to: t.manager,
        title: `${n} of your player${n === 1 ? " is" : "s are"} out of the playoffs`,
        body: `${out.map((r) => r.name).join(", ")}. Replace ${n === 1 ? "him" : "them"} before the ${weekName(state, state.week)} round.`,
        url: "/ss.html#players",
      },
    ];
  });
}

// --- What it needs from ESPN -----------------------------------------------------

/** 3 AM Eastern on the Monday after the NFL's regular season: its last game (Sunday night) is over and in the seeds. */
const FIELD_SET = SECOND_SEASON.fieldSet;

/**
 * The NFL's playoff teams by seed (as things stand until its regular season is over), and the teams ESPN marks
 * as eliminated from contention (its "clincher" stat reads "e"). Null if ESPN won't say.
 */
export async function playoffField(
  now: number,
): Promise<{ teams: string[]; byes: string[]; final: boolean; out?: string[] } | null> {
  try {
    const seeds = await cached(
      "nfl-field",
      async () => {
        const data = await getJson(
          `https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season=${SEASON}&seasontype=2`,
        );
        const found = (data.children ?? []).flatMap((c: Loose) =>
          (c.standings?.entries ?? []).map((e: Loose) => ({
            team: yahooTeam(String(e.team?.abbreviation ?? "")),
            seed: Number((e.stats ?? []).find((x: Loose) => x.name === "playoffSeed")?.value),
            out: (e.stats ?? []).some(
              (x: Loose) => x.name === "clincher" && String(x.displayValue ?? "").toLowerCase() === "e",
            ),
          })),
        ) as { team: string; seed: number; out: boolean }[];
        const teams = found.filter((t) => t.seed >= 1 && t.seed <= 7);
        const byes = found.filter((t) => t.seed === 1);
        if (teams.length !== 14 || byes.length !== 2) throw new Error(`ESPN listed ${teams.length} playoff teams`);
        const out = found.filter((t) => t.out).map((t) => t.team);
        return {
          teams: teams.map((t) => t.team).sort(),
          byes: byes.map((t) => t.team).sort(),
          ...(out.length ? { out: out.sort() } : {}),
        };
      },
      30 * 60_000,
    );
    return { ...seeds, final: now >= FIELD_SET };
  } catch (err) {
    console.error("Couldn't get the playoff teams:", err);
    return null;
  }
}

/**
 * The NFL games of the round the league is on, team by team, from ESPN's scoreboard for it: the live-scores
 * file only moves on to a round days after its matchups are set (ESPN's week turns over on Wednesdays).
 * ESPN lists the round's games as "TBD at TBD" until then; only games between playoff teams are kept.
 * Null if ESPN won't say.
 */
export async function playoffGames(state: BetaState): Promise<{ week: number; teams: RoundGames } | null> {
  const round = roundOf(state.week);
  const field = new Set(state.ss?.field?.teams ?? []);
  if (!round || !field.size) return null;
  try {
    const teams = await cached(
      `nfl-round-${SEASON}-${round.espn}`,
      async () => {
        const data = await getJson(
          `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=3&week=${round.espn}&dates=${SEASON}`,
        );
        const out: RoundGames = {};
        for (const ev of (data.events ?? []) as Loose[]) {
          const comp = ev.competitions?.[0];
          const sides = ((comp?.competitors ?? []) as Loose[]).map((c) => ({
            team: yahooTeam(String(c.team?.abbreviation ?? "")),
            home: c.homeAway === "home",
          }));
          const start = String(comp?.date ?? ev.date ?? "");
          if (sides.length !== 2 || !start) continue;
          sides.forEach((x, i) => (out[x.team] = { opp: sides[1 - i].team, home: x.home, start }));
        }
        return out;
      },
      10 * 60_000,
    );
    const known = Object.fromEntries(
      Object.entries(teams).filter(([team, g]) => field.has(team) && field.has(g.opp)),
    ) as RoundGames;
    return { week: state.week, teams: known };
  } catch (err) {
    console.error("Couldn't get the round's games:", err);
    return null;
  }
}

/** GET /api/ss/projections: there are no playoff projections, so it's what each player averaged this season. */
export async function getSecondProjections(store: AuthStore): Promise<AuthResult> {
  const cur = await store.getSecond();
  const season = await loadSeasonPoints();
  if (!cur || !season) return { status: 200, body: { unavailable: true } };
  const { state } = cur;
  const averages = await cached(
    "ss-averages",
    async () => {
      const games = Object.values(season.games);
      const out: Record<string, { team: string; avg: number }> = {};
      for (const p of pool as { name: string; team: string; pos: string; espn?: string }[]) {
        if (!p.espn || p.pos === "DEF") continue;
        const key = nameKey(p.name);
        const played = games.filter((g) => p.team in g.defenses && key in g.players).map((g) => g.players[key]);
        if (played.length)
          out[p.espn] = {
            team: p.team,
            avg: Math.round((played.reduce((a, b) => a + b, 0) / played.length) * 100) / 100,
          };
      }
      const defenses: Record<string, number> = {};
      for (const team of new Set(games.flatMap((g) => Object.keys(g.defenses)))) {
        const pts = games.filter((g) => team in g.defenses).map((g) => g.defenses[team]);
        defenses[team] = round2(pts.reduce((a, b) => a + b, 0) / pts.length);
      }
      return { players: out, defenses };
    },
    30 * 60_000,
  );
  const body: WeekProjections = { season: state.season, week: state.week, players: {}, defenses: {} };
  // Nobody whose team is out or off this round scores.
  const now = (team: string, avg: number) => (eliminated(state, { team }) || onBye(state, { team }) ? 0 : avg);
  for (const [id, { team, avg }] of Object.entries(averages.players)) body.players[id] = now(team, avg);
  for (const [team, avg] of Object.entries(averages.defenses)) body.defenses[team] = now(team, avg);
  return { status: 200, body: { ...body } };
}
