import type { SeasonPoints } from "../live/season";
import { POST_GAME_MS, type SeasonGame } from "../live/season";
import { nameKey, type LivePoints } from "../live/types";
import { SECOND_SEASON } from "../season/config";
import {
  type AdvanceInput,
  asPlayer,
  boxScores,
  clone,
  finalizeWeek,
  livePointsOf,
  liveEntryOf,
  log,
  nightAfter,
  openWeeklyWaivers,
  partiesOf,
  processTrades,
  processWaivers,
  putOnWaivers,
  removeFrom,
  type Result,
  round2,
  startedFromLive,
  weekScore,
} from "./engine";
import {
  BONUSES,
  type BonusId,
  bracketByes,
  bracketGames,
  drawOf,
  eliminated,
  FIRST_ROUND,
  fitLineup,
  knockedOut,
  LAST_ROUND,
  liveNow,
  ROUNDS,
  SS_SPOTS,
  weekName,
} from "./rules";
import { FAAB_BUDGET, type BetaPlayer, type BetaState, type BetaTeam, type RosterEntry } from "./types";

// Second Season: the league's game over the real NFL playoffs, and a trial run of the app for next year.
// Everyone starts with his Yahoo roster and keeps 7 players (his Week 17 starters unless he picks others);
// the rest go to waivers. Only playoff games score. It's a guillotine bracket, drawn at random: lose your
// matchup and you're out, and your whole team goes to waivers for whoever is left.
// It runs on the beta's engine with its own rules (rules.ts) and its own saved state, chat included.
// Everything here happens on its own: nobody has to open the page for their team to keep going.

/** A manager's roster as the league site has it from Yahoo. */
export interface SecondSeed {
  manager: string;
  wins: number;
  roster: RosterEntry[];
}

/** 11:59 PM Mountain on keep-7 day (src/lib/season/config.ts): when the real game's teams are cut to 7. */
const KEEP_DEADLINE = nightAfter(SECOND_SEASON.keepDay, 0);

/** The managers in a random order. */
function shuffle(managers: string[]): string[] {
  const out = [...managers];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Sets the bracket and its first round. */
function setDraw(s: BetaState, draw: string[], now: number) {
  s.ss!.draw = draw;
  s.matchups = { [String(FIRST_ROUND)]: bracketGames(s, FIRST_ROUND) };
  const byes = bracketByes(s, FIRST_ROUND);
  log(
    s,
    "commish",
    `The bracket was drawn at random.${byes.length ? ` First-round byes: ${byes.join(", ")}.` : ""}`,
    now,
  );
}

/** `draw` is the bracket's order, random unless a test sets it. */
export function newSecondSeason(
  seed: SecondSeed[],
  season: number,
  now: number,
  practice: boolean,
  draw?: string[],
): BetaState {
  const teams: Record<string, BetaTeam> = {};
  for (const t of seed) {
    const roster = t.roster
      .filter((r) => r.pos !== "K" && r.pos !== "DEF")
      // There's no IR: anyone on it waits on the bench until the cut.
      .map((r) => ({ ...asPlayer(r), slot: r.slot === "IR" ? "BN" : r.slot }));
    teams[t.manager] = { manager: t.manager, faab: FAAB_BUDGET, roster, picks: [], base: { w: 0, l: 0, t: 0 } };
  }
  const managers = seed.map((t) => t.manager);
  const s: BetaState = {
    ss: {
      practice,
      keepUntil: practice ? nightAfter(now, 2) : Math.max(KEEP_DEADLINE, nightAfter(now, 1)),
      cut: false,
      earned: {},
    },
    season,
    week: FIRST_ROUND,
    // Trades go through as soon as they're accepted: there isn't time between rounds for a review.
    settings: { tradeReviewHours: 0, tradeDeadline: null, lineupsLocked: false },
    teams,
    onWaivers: {},
    claims: [],
    // The regular season's worst team picks first.
    waiverPriority: [...seed].sort((a, b) => a.wins - b.wins).map((t) => t.manager),
    trades: [],
    matchups: {},
    scores: {},
    adjustments: [],
    log: [],
  };
  log(
    s,
    "commish",
    practice
      ? "A practice run of Second Season started from the current Yahoo rosters."
      : "Second Season started from everyone's final Yahoo roster.",
    now,
  );
  setDraw(s, draw ?? shuffle(managers), now);
  return s;
}

/** Everything that happens on its own as time passes: the engine's `advance`, for Second Season. */
export function advanceSecond(
  state: BetaState,
  now: number,
  live?: LivePoints | null,
  started: ReadonlySet<string> = new Set(),
  season?: SeasonPoints | null,
  input: AdvanceInput = {},
): BetaState {
  started = new Set([...started, ...startedFromLive(state, live)]);
  let s = cutTeams(drawBracket(state, now), season ?? null, now);
  s = setField(s, input.field ?? null, live ?? null);
  s = lastCall(s, season ?? null, input.firstKickoff, now);
  s = openWeeklyWaivers(s, started, input.lastKickoff, now);
  const scored = scoreRound(s, live ?? null, now);
  // If the round just closed, its games don't lock anyone in the next one.
  const locked = scored.week === s.week ? started : new Set<string>();
  return payMoves(processTrades(settleClaims(scored, now, locked), now, locked));
}

/** A league started before there was a bracket gets one, as long as no round has been played. */
function drawBracket(state: BetaState, now: number): BetaState {
  if (!state.ss || state.ss.draw || state.week !== FIRST_ROUND || state.scores[String(FIRST_ROUND)]) return state;
  const s = clone(state);
  setDraw(s, shuffle(Object.keys(s.teams)), now);
  return s;
}

/** Settles the claims that are due, and pays everyone who had one for using waivers. */
export function settleClaims(state: BetaState, now: number, started: ReadonlySet<string>, force = false): BetaState {
  const after = processWaivers(state, now, force, started);
  if (after === state) return state;
  const left = new Set(after.claims.map((c) => c.id));
  return payAll(
    after,
    [...new Set(state.claims.filter((c) => !left.has(c.id)).map((c) => c.manager))].map((m) => [m, "claim"]),
  );
}

// --- The cut to 7 ---------------------------------------------------------------

/** Season points by player and team, to pick for anyone who hasn't. */
function seasonTotals(season: SeasonPoints | null): (p: BetaPlayer) => number {
  const games: SeasonGame[] = Object.values(season?.games ?? {});
  return (p) => {
    const key = nameKey(p.name);
    return games.reduce((n, g) => n + (p.team in g.defenses ? (g.players[key] ?? 0) : 0), 0);
  };
}

/** At the deadline each team keeps the players in its starting spots; empty spots are filled with its best bench players. */
function cutTeams(state: BetaState, season: SeasonPoints | null, now: number): BetaState {
  if (!state.ss || state.ss.cut || now < state.ss.keepUntil) return state;
  const s = clone(state);
  s.ss!.cut = true;
  const worth = seasonTotals(season);
  for (const team of Object.values(s.teams)) {
    let kept = team.roster.filter((r) => r.slot !== "BN");
    const bench = team.roster.filter((r) => r.slot === "BN").sort((a, b) => worth(b) - worth(a));
    const cut: RosterEntry[] = [];
    for (const r of bench) {
      const fit = kept.length < SS_SPOTS ? fitLineup(s, [...kept, asPlayer(r)]) : null;
      if (fit) kept = fit;
      else cut.push(r);
    }
    team.roster = kept;
    for (const r of cut) putOnWaivers(s, r, now);
    log(s, "commish", `${team.manager} is down to ${kept.length}: ${kept.map((r) => r.name).join(", ")}.`, now);
  }
  // Offers made with the full rosters don't fit teams of 7.
  for (const t of s.trades)
    if (t.status === "proposed") {
      t.status = "cancelled";
      t.reason = "Teams were cut to 7 players.";
      t.resolvedAt = now;
    }
  return s;
}

// --- Who's still playing --------------------------------------------------------

/** The NFL's playoff teams once its regular season ends, and who has been knocked out since. */
function setField(state: BetaState, field: AdvanceInput["field"] | null, live: LivePoints | null): BetaState {
  if (!state.ss) return state;
  const old = state.ss.field;
  const next = !old?.final && field && JSON.stringify(field) !== JSON.stringify(old) ? field : null;
  const lost =
    live && live.season === state.season && liveNow(state, live)
      ? Object.entries(live.games)
          .filter(([, g]) => g.state === "post" && (g.score ?? 0) < (g.oppScore ?? 0))
          .map(([t]) => t)
      : [];
  const out = [...new Set([...(state.ss.out ?? []), ...lost])].sort();
  if (!next && out.length === (state.ss.out?.length ?? 0)) return state;
  const s = clone(state);
  if (next) s.ss!.field = next;
  if (out.length) s.ss!.out = out;
  return s;
}

/**
 * After the Wild Card round nobody is on a bye, so the bench goes. Benched players step into the spots of
 * players who were just knocked out. A team that still can't fit everyone (too many good players, or two
 * quarterbacks) is left alone: its manager has until the next kickoff to drop someone.
 */
function benchStepsUp(s: BetaState, now: number) {
  for (const team of Object.values(s.teams)) {
    if (!team.roster.some((r) => r.slot === "BN")) continue;
    let left = team.roster;
    const drops: RosterEntry[] = [];
    let fit = fitLineup(s, left);
    while (!fit) {
      const gone = left.filter((r) => eliminated(s, r));
      if (!gone.length) break;
      // The knocked-out player whose spot lets everyone fit, or any of them.
      const drop =
        gone.find((g) =>
          fitLineup(
            s,
            left.filter((r) => r !== g),
          ),
        ) ?? gone[0];
      drops.push(drop);
      left = left.filter((r) => r !== drop);
      fit = fitLineup(s, left);
    }
    // Nobody is dropped unless it gets everyone else a spot.
    if (!fit) continue;
    team.roster = fit;
    for (const d of drops)
      log(
        s,
        "drop",
        `${team.manager} dropped ${d.name} (${d.pos} · ${d.team}). His team is out, and a benched player took his spot.`,
        now,
      );
  }
}

/** At a round's first kickoff, a team still over 7 loses knocked-out players, then whoever has scored the least this season. */
function lastCall(
  state: BetaState,
  season: SeasonPoints | null,
  firstKickoff: number | null | undefined,
  now: number,
): BetaState {
  if (!state.ss?.cut || state.week === FIRST_ROUND || !firstKickoff || now < firstKickoff) return state;
  if (!Object.values(state.teams).some((t) => t.roster.some((r) => r.slot === "BN"))) return state;
  const s = clone(state);
  const worth = seasonTotals(season);
  for (const team of Object.values(s.teams)) {
    let fit = fitLineup(s, team.roster);
    while (!fit && team.roster.length) {
      const byWorth = [...team.roster].sort(
        (a, b) => Number(eliminated(s, b)) - Number(eliminated(s, a)) || worth(a) - worth(b),
      );
      const drop =
        byWorth.find((x) =>
          fitLineup(
            s,
            team.roster.filter((r) => r !== x),
          ),
        ) ?? byWorth[0];
      removeFrom(team, drop.id);
      putOnWaivers(s, drop, now);
      log(
        s,
        "drop",
        `${team.manager} dropped ${drop.name} (${drop.pos} · ${drop.team}): only 7 players once byes are over.`,
        now,
      );
      fit = fitLineup(s, team.roster);
    }
    if (fit) team.roster = fit;
  }
  return s;
}

// --- Scoring --------------------------------------------------------------------

/** Where the live file is, in our week numbers. The Pro Bowl's week falls between the last two rounds. */
const liveWeek = (live: LivePoints) =>
  ROUNDS.find((r) => r.espn === live.week)?.week ?? (live.week === 4 ? LAST_ROUND - 0.5 : 0);

/** Scores the round from ESPN's live data and closes it once every game is over, as autoScore does for a week. */
function scoreRound(state: BetaState, live: LivePoints | null, now: number): BetaState {
  if (!state.ss?.cut || !live || live.seasonType !== 3 || live.season !== state.season) return state;
  const at = liveWeek(live);
  if (!at) return state;
  // A closed round stays as it was, stat corrections included: the loser's players are already on waivers.
  if (state.ss.done || at < state.week) return state;
  const s = clone(state);
  let changed = false;
  // ESPN moved on before this round was closed: close it with the points locked in so far.
  if (at > s.week) return closeRound(s, null, now);
  const wk = String(s.week);
  const frozen = ((s.frozen ??= {})[wk] ??= {});
  for (const t of Object.values(s.teams)) {
    const mine = (frozen[t.manager] ??= {});
    for (const r of t.roster) {
      if (r.slot === "BN") continue;
      const game = live.games[r.team];
      if (game?.state !== "post" || game.unscored || (!liveEntryOf(live, r) && r.id in mine)) continue;
      const points = round2(livePointsOf(live, r));
      if (mine[r.id] !== points) {
        mine[r.id] = points;
        changed = true;
      }
    }
  }
  const games = Object.values(live.games);
  const over =
    games.length > 0 &&
    games.every((g) => g.state === "post" && !g.unscored && (!g.start || now - Date.parse(g.start) >= POST_GAME_MS));
  if (over && !s.scores[wk]) return closeRound(s, live, now);
  return changed ? s : state;
}

function closeRound(s: BetaState, live: LivePoints | null, now: number): BetaState {
  const wk = String(s.week);
  const frozen = s.frozen?.[wk] ?? {};
  s.scores[wk] = Object.fromEntries(
    Object.values(s.teams)
      .filter((t) => !knockedOut(s, t.manager))
      .map((t) => [
        t.manager,
        round2(t.roster.filter((r) => r.slot !== "BN").reduce((n, r) => n + (frozen[t.manager]?.[r.id] ?? 0), 0)),
      ]),
  );
  (s.boxes ??= {})[wk] = boxScores(s, frozen, live);
  log(s, "score", `${weekName(s, s.week)} is final.`, now);
  return endRound(s, s.week, now);
}

/** Commissioner: closes the round being played with these scores. */
export function finalizeRound(state: BetaState, week: number, scores: Record<string, number>, now: number): Result {
  if (!state.ss?.cut) return { ok: false, error: "Teams haven't been cut to 7 yet." };
  if (state.ss.done || week !== state.week)
    return { ok: false, error: roundClosed(state, week) ?? "That round hasn't started." };
  const r = finalizeWeek(state, week, scores, now);
  return r.ok ? { ok: true, state: endRound(r.state, week, now) } : r;
}

/** Why a finished round's points can't be changed, or null if it isn't finished. */
export const roundClosed = (state: BetaState, week: number): string | null =>
  state.scores[String(week)]
    ? `The ${weekName(state, week)} round is final, and its losers' players are already on waivers.`
    : null;

/** Once a round's scores are in: its losers are out, and the next round's games are set. */
function endRound(s: BetaState, week: number, now: number): BetaState {
  delete s.frozen?.[String(week)];
  for (const [a, b] of s.matchups[String(week)] ?? []) {
    const [x, y] = [weekScore(s, week, a) ?? 0, weekScore(s, week, b) ?? 0];
    // A tie goes to the better draw.
    const aWins = x !== y ? x > y : drawOf(s, a) < drawOf(s, b);
    knockOut(
      s,
      aWins ? b : a,
      aWins ? a : b,
      week,
      `${Math.max(x, y).toFixed(2)} to ${Math.min(x, y).toFixed(2)}`,
      now,
    );
  }
  if (week >= LAST_ROUND) {
    s.ss!.done = true;
    return s;
  }
  s.week = week + 1;
  s.matchups[String(s.week)] = bracketGames(s, s.week);
  benchStepsUp(s, now);
  return s;
}

/** The guillotine: his whole team goes to waivers, and he has no more claims or trades. */
function knockOut(s: BetaState, loser: string, winner: string, week: number, score: string, now: number) {
  (s.ss!.gone ??= {})[loser] = week;
  if (week >= LAST_ROUND) {
    log(s, "score", `${winner} beat ${loser} ${score} and won Second Season.`, now);
    return;
  }
  const team = s.teams[loser];
  const roster = team.roster;
  team.roster = [];
  for (const r of roster) putOnWaivers(s, r, now);
  const wanted = roster.filter((r) => !eliminated(s, r)).map((r) => r.name);
  s.claims = s.claims.filter((c) => c.manager !== loser);
  s.waiverPriority = s.waiverPriority.filter((m) => m !== loser);
  delete s.block?.[loser];
  for (const t of s.trades)
    if ((t.status === "proposed" || t.status === "review") && partiesOf(t).includes(loser)) {
      t.status = "cancelled";
      t.reason = `${loser} was knocked out.`;
      t.resolvedAt = now;
    }
  log(
    s,
    "score",
    `${winner} beat ${loser} ${score}. ${loser} is out.${wanted.length ? ` On waivers: ${wanted.join(", ")}.` : ""}`,
    now,
  );
}

// --- FAAB for using the app -----------------------------------------------------

/** Pays each bonus once. Not logged: a payment for a claim would give away that there was one. */
export function payAll(state: BetaState, earned: (readonly [manager: string, id: BonusId])[]): BetaState {
  const due = earned.filter(
    ([m, id]) => state.ss && state.teams[m] && !knockedOut(state, m) && !state.ss.earned[m]?.includes(id),
  );
  if (!due.length) return state;
  const s = clone(state);
  for (const [m, id] of due) {
    const mine = (s.ss!.earned[m] ??= []);
    if (mine.includes(id)) continue;
    mine.push(id);
    s.teams[m].faab += BONUSES.find((b) => b.id === id)!.faab;
  }
  return s;
}

/** Bonuses that show in the league itself: offers sent, trades done, and the trade block. */
export const payMoves = (state: BetaState): BetaState =>
  payAll(state, [
    ...state.trades.map((t) => [t.from, "offer"] as const),
    ...state.trades
      .filter((t) => t.status === "completed")
      .flatMap((t) => partiesOf(t).map((m) => [m, "trade"] as const)),
    ...Object.entries(state.block ?? {})
      .filter(([, ids]) => ids.length)
      .map(([m]) => [m, "block"] as const),
  ]);
