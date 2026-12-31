import type { SeasonPoints } from "../live/season";
import { POST_GAME_MS, type SeasonGame } from "../live/season";
import { nameKey, type LivePoints } from "../live/types";
import { SECOND_SEASON } from "../season/config";
import { optimalLineup } from "./lineup";
import {
  type AdvanceInput,
  type IsOut,
  asPlayer,
  boxScores,
  clone,
  finalizeWeek,
  livePointsOf,
  liveEntryOf,
  log,
  nightAfter,
  openWeeklyWaivers,
  ownerOf,
  partiesOf,
  processTrades,
  processWaivers,
  recordRuns,
  putOnWaivers,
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
  keeping,
  knockedOut,
  LAST_ROUND,
  liveNow,
  losersThrough,
  ROUNDS,
  rulesOf,
  seedOf,
  SS_FAAB_START,
  SS_SPOTS,
  weekName,
  SS_TRADE_REVIEW_HOURS,
} from "./rules";
import { type BetaPlayer, type BetaState, type BetaTeam, type RosterEntry } from "./types";

// Second Season: the league's game over the real NFL playoffs, and a trial run of the app for next year.
// Everyone starts with his Yahoo roster and keeps 7 players (the best of his Week 17 starters unless he picks others);
// the rest go to waivers. Only playoff games score. It's a guillotine bracket, drawn at random: lose your
// matchup and you're out, and your whole team goes to waivers for whoever is left. Everyone plays in the Wild
// Card round, where the losers with the most points go through too (rules.ts has the bracket).
// It runs on the beta's engine with its own rules (rules.ts) and its own saved state, chat included.
// Everything here happens on its own: nobody has to open the page for their team to keep going.

/** A manager's roster as the league site has it from Yahoo. */
export interface SecondSeed {
  manager: string;
  wins: number;
  roster: RosterEntry[];
}

/** 11:59 PM Mountain on keep-7 day (src/lib/season/config.ts), once the NFL's regular season is over: when teams are cut to 7. */
const KEEP_DEADLINE = nightAfter(SECOND_SEASON.keepDay, 0);

/**
 * When the waivers after the cut clear: 11:59 PM Mountain two nights after the keep-7 deadline (Thursday,
 * for a Tuesday deadline). It's counted from the deadline, not from the minute the cut runs, so it's the same
 * night whenever the cut happens to run. A cut that runs very late (the server was down) still gets a day.
 */
export function openingClear(keepUntil: number, now: number): number {
  const clear = nightAfter(keepUntil, 2);
  return clear - now >= 24 * 3_600_000 ? clear : nightAfter(now, 1);
}

/**
 * Every NFL player is on waivers from the start until they clear after the cut: there are no free agents
 * before then, so everyone can put in claims and rank them from day one, and nobody can grab anyone first.
 */
const openingWaivers = (keepUntil: number) => ({
  week: FIRST_ROUND,
  until: nightAfter(keepUntil, 2),
  teams: [] as string[],
  all: true as const,
});

/** A league started before the opening waivers existed gets them, until it's cut to 7. */
function openWaivers(state: BetaState): BetaState {
  if (!state.ss || state.ss.cut) return state;
  const want = openingWaivers(state.ss.keepUntil);
  if (JSON.stringify(state.weekly) === JSON.stringify(want)) return state;
  return { ...clone(state), weekly: want };
}

/**
 * When the rosters change under them (the final Yahoo ones), each manager's claims stay, in his order: the ones
 * on players who still aren't on a team. A drop he no longer keeps is left off, and a bid is capped at his FAAB.
 */
function keepClaims(s: BetaState) {
  s.claims = s.claims.flatMap((c) => {
    const team = s.teams[c.manager];
    if (!team || ownerOf(s, c.player.id) || eliminated(s, c.player)) return [];
    const dropId = c.dropId && keeping(s, team.roster).some((r) => r.id === c.dropId) ? c.dropId : null;
    return [{ ...c, dropId, bid: Math.min(c.bid, team.faab) }];
  });
}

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
    `The bracket was drawn at random. ${weekName(s, FIRST_ROUND)}: ${gamesText(s, FIRST_ROUND)}.${byes.length ? ` Bye: ${byes.join(", ")}.` : ""}`,
    now,
  );
}

/** "Noah vs Ray, Bo vs Al". */
const gamesText = (s: BetaState, week: number) =>
  (s.matchups[String(week)] ?? []).map(([a, b]) => `${a} vs ${b}`).join(", ");

/** `final`: Week 17 is over, so these are the final Yahoo rosters. `draw` is the bracket's order, random unless a test sets it. `points` decide which of a team's Yahoo starters start here. */
export function newSecondSeason(
  seed: SecondSeed[],
  season: number,
  now: number,
  final: boolean,
  draw?: string[] | null,
  points?: SeasonPoints | null,
): BetaState {
  const teams: Record<string, BetaTeam> = {};
  for (const t of seed) {
    // Anyone on Yahoo's IR waits on the bench: his manager can move him to the IR spot if he's still listed as Out.
    const roster = t.roster.map((r) => ({ ...asPlayer(r), slot: r.slot === "IR" ? "BN" : r.slot }));
    teams[t.manager] = { manager: t.manager, faab: SS_FAAB_START, roster, picks: [], base: { w: 0, l: 0, t: 0 } };
  }
  const managers = seed.map((t) => t.manager);
  const keepUntil = Math.max(KEEP_DEADLINE, nightAfter(now, 1));
  const s: BetaState = {
    ss: {
      ...(final ? { rolled: true as const } : {}),
      kickers: true,
      keepUntil,
      cut: false,
      earned: {},
    },
    season,
    week: FIRST_ROUND,
    // Trades follow the beta's rules: the commissioner has 48 hours to veto one once it's accepted (reviewHours).
    settings: { tradeReviewHours: SS_TRADE_REVIEW_HOURS, tradeDeadline: null, lineupsLocked: false },
    teams,
    onWaivers: {},
    weekly: openingWaivers(keepUntil),
    claims: [],
    // The regular season's worst team picks first.
    waiverPriority: [...seed].sort((a, b) => a.wins - b.wins).map((t) => t.manager),
    trades: [],
    matchups: {},
    scores: {},
    adjustments: [],
    log: [],
  };
  const worth = seasonTotals(points ?? null);
  for (const team of Object.values(teams)) team.roster = bestSeven(s, team.roster, worth);
  log(s, "commish", `Second Season started from everyone's ${final ? "final" : "current"} Yahoo roster.`, now);
  setDraw(s, draw ?? shuffle(managers), now);
  return s;
}

/**
 * Once, when Week 17 is final: every team gets its final Yahoo roster. The bracket, the chat and earned FAAB
 * stay, and so do a manager's picks for the players he still has; a spot left open goes to his best player for
 * it. Trades and drops made before this don't carry over, so neither does the FAAB in them. Waiver claims do.
 */
export function rollOver(state: BetaState, seed: SecondSeed[], points: SeasonPoints | null, now: number): BetaState {
  if (!state.ss || state.ss.rolled) return state;
  const s = clone(state);
  s.ss!.rolled = true;
  s.ss!.kickers = true;
  if (s.ss!.cut) return s;
  const worth = seasonTotals(points);
  const { starterSlots, eligible } = rulesOf(s);
  for (const { manager, roster } of seed) {
    const team = s.teams[manager];
    if (!team) continue;
    const was = new Map(team.roster.map((r) => [r.id, r.slot]));
    team.roster = roster.map((r) => ({ ...asPlayer(r), slot: was.get(r.id) ?? "BN" }));
    for (const slot of starterSlots) {
      if (team.roster.some((r) => r.slot === slot)) continue;
      const best = team.roster
        .filter((r) => r.slot === "BN" && eligible[slot]?.includes(r.pos))
        .sort((a, b) => worth(b) - worth(a))[0];
      if (best) best.slot = slot;
    }
    team.faab =
      SS_FAAB_START + BONUSES.filter((b) => s.ss!.earned[manager]?.includes(b.id)).reduce((n, b) => n + b.faab, 0);
  }
  s.onWaivers = {};
  // Claims stay: everyone has been putting them in since the start (every NFL player is on waivers).
  keepClaims(s);
  delete s.block;
  for (const t of s.trades)
    if (t.status === "proposed" || t.status === "review") {
      t.status = "cancelled";
      t.reason = "Rosters were updated to the final Yahoo ones.";
      t.resolvedAt = now;
    }
  // Moves made on the old rosters can't be undone on these.
  for (const l of s.log) delete l.undo;
  log(s, "commish", "Week 17 is final. Every team now has its final Yahoo roster.", now);
  return s;
}

/**
 * Once, for a league started when kickers and defenses didn't count: every team gets its own back from Yahoo,
 * with nothing else touched. A team that has since filled the spot, or whose player is on another team, is
 * left alone. Before the cut a second kicker or defense comes back too, on the bench.
 */
export function addKickers(state: BetaState, seed: SecondSeed[], now: number): BetaState {
  if (!state.ss || state.ss.kickers) return state;
  const s = clone(state);
  s.ss!.kickers = true;
  if (s.ss!.done) return s;
  for (const { manager, roster } of seed) {
    const team = s.teams[manager];
    if (!team || knockedOut(s, manager)) continue;
    const back: RosterEntry[] = [];
    for (const pos of ["K", "DEF"] as const) {
      if (team.roster.some((r) => r.pos === pos)) continue;
      const his = roster
        .filter((r) => r.pos === pos && !ownerOf(s, r.id))
        .sort((a, b) => Number(b.slot === pos) - Number(a.slot === pos));
      his.slice(0, s.ss!.cut ? 1 : undefined).forEach((r, i) => back.push({ ...asPlayer(r), slot: i ? "BN" : pos }));
    }
    if (!back.length) continue;
    team.roster.push(...back);
    for (const r of back) {
      delete s.onWaivers[r.id];
      // Someone else's claim on him can't go through now.
      s.claims = s.claims.filter((c) => c.player.id !== r.id);
    }
    log(s, "commish", `${manager} got ${back.map((r) => r.name).join(" and ")} back from Yahoo.`, now);
  }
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
  let s = cutTeams(newSpots(openWaivers(keepDay(drawBracket(state, now))), season ?? null, now), season ?? null, now);
  s = setField(s, input.field ?? null, live ?? null, now);
  s = setGames(s, input.games ?? null);
  s = lastCall(s, season ?? null, input.firstKickoff, now);
  s = openWeeklyWaivers(s, started, input.lastKickoff, now);
  const scored = scoreRound(s, live ?? null, now);
  // If the round just closed, its games don't lock anyone in the next one.
  const locked = scored.week === s.week ? started : new Set<string>();
  return payMoves(processTrades(settleClaims(scored, now, locked, false, input.isOut, input.stays), now, locked));
}

/**
 * Until the first round is played its games follow the draw: a league started before there was a bracket
 * gets one, and one drawn when the top of the draw had byes is paired again, so that everyone plays.
 */
function drawBracket(state: BetaState, now: number): BetaState {
  if (!state.ss || state.week !== FIRST_ROUND || state.scores[String(FIRST_ROUND)]) return state;
  if (state.ss.draw) {
    const games = bracketGames(state, FIRST_ROUND);
    if (JSON.stringify(games) === JSON.stringify(state.matchups[String(FIRST_ROUND)] ?? [])) return state;
    const s = clone(state);
    s.matchups[String(FIRST_ROUND)] = games;
    log(s, "commish", `Everyone plays in the ${weekName(s, FIRST_ROUND)} round: ${gamesText(s, FIRST_ROUND)}.`, now);
    return s;
  }
  const s = clone(state);
  setDraw(s, shuffle(Object.keys(s.teams)), now);
  return s;
}

/** No team is cut before the NFL's regular season is over: a league started with an earlier deadline gets this one. */
function keepDay(state: BetaState): BetaState {
  if (!state.ss || state.ss.cut || state.ss.keepUntil >= KEEP_DEADLINE) return state;
  return { ...state, ss: { ...state.ss, keepUntil: KEEP_DEADLINE } };
}

/**
 * Settles the claims that are due, and pays everyone who had one for using waivers: those settled now, and
 * those whose claims failed early because their player's team was knocked out (paid here, with everyone
 * else's, so a bonus never gives away that someone had a claim before the waivers clear).
 */
export function settleClaims(
  state: BetaState,
  now: number,
  started: ReadonlySet<string>,
  force = false,
  isOut?: IsOut,
  stays?: IsOut,
): BetaState {
  const after = processWaivers(state, now, force, started, isOut, stays);
  if (after === state) return state;
  const left = new Set(after.claims.map((c) => c.id));
  const settled = state.claims.filter((c) => !left.has(c.id)).map((c) => c.manager);
  const failedEarly = Object.keys(after.waiverRuns ?? {});
  return payAll(
    after,
    [...new Set([...settled, ...failedEarly])].map((m) => [m, "claim"]),
  );
}

// --- The cut to 7 ---------------------------------------------------------------

/** Season points by player and team, to pick for anyone who hasn't. */
function seasonTotals(season: SeasonPoints | null): (p: BetaPlayer) => number {
  const games: SeasonGame[] = Object.values(season?.games ?? {});
  return (p) => {
    const key = nameKey(p.name);
    return games.reduce(
      (n, g) => n + (p.pos === "DEF" ? (g.defenses[p.team] ?? 0) : p.team in g.defenses ? (g.players[key] ?? 0) : 0),
      0,
    );
  };
}

/**
 * Before the cut: a Yahoo lineup has two more starters than there are spots here (2 RB and 2 WR), so the ones
 * with the most points this season keep a spot and the others wait on the bench. The manager can change it.
 * Anyone in the IR spot stays there.
 */
function bestSeven(s: BetaState, roster: RosterEntry[], worth: (p: BetaPlayer) => number): RosterEntry[] {
  const slots = optimalLineup(
    roster
      .filter((r) => r.slot !== "BN" && r.slot !== "IR")
      .map((r) => ({
        id: r.id,
        name: r.name,
        pos: r.pos,
        slot: r.slot,
        proj: worth(r),
        locked: false,
        unusable: false,
      })),
    rulesOf(s).starterSlots,
  );
  return roster.map((r) => (r.slot === "IR" ? r : { ...r, slot: slots[r.id] ?? "BN" }));
}

/**
 * Drops whoever a team can't fit: it keeps the players with the most points this season that all have a spot,
 * ones still in the playoffs first. Returns who was dropped.
 */
function trim(s: BetaState, team: BetaTeam, worth: (p: BetaPlayer) => number, now: number): RosterEntry[] {
  const best = [...team.roster].sort(
    (a, b) => Number(eliminated(s, a)) - Number(eliminated(s, b)) || worth(b) - worth(a),
  );
  let kept: RosterEntry[] = [];
  const drops: RosterEntry[] = [];
  for (const r of best) {
    const fit = fitLineup(s, [...kept, r]);
    if (fit) kept = fit;
    else drops.push(r);
  }
  team.roster = kept;
  for (const d of drops) putOnWaivers(s, d, now);
  return drops;
}

/**
 * A league started when the lineup was a superflex, 2 RB, 2 WR, TE and FLEX: its teams move to today's spots.
 * Kickers and defenses weren't kept then, so those spots start empty.
 */
function newSpots(state: BetaState, season: SeasonPoints | null, now: number): BetaState {
  if (!state.ss || state.ss.done) return state;
  const { slotLimits, eligible } = rulesOf(state);
  const old = (t: BetaTeam) =>
    t.roster.some(
      (r) =>
        r.slot !== "BN" &&
        (!eligible[r.slot]?.includes(r.pos) || t.roster.filter((x) => x.slot === r.slot).length > slotLimits[r.slot]),
    );
  if (!Object.values(state.teams).some(old)) return state;
  const s = clone(state);
  const worth = seasonTotals(season);
  for (const team of Object.values(s.teams).filter(old)) {
    if (!s.ss!.cut) {
      team.roster = bestSeven(s, team.roster, worth);
      continue;
    }
    const drops = trim(s, team, worth, now);
    if (drops.length)
      log(
        s,
        "drop",
        `${team.manager} dropped ${drops.map((d) => d.name).join(" and ")}: the lineup is now QB, RB, WR, TE, FLEX, K and DEF.`,
        now,
      );
  }
  return s;
}

/**
 * At the deadline each team keeps the players in its starting spots, and anyone in its IR spot on top of them;
 * empty spots are filled with its best
 * bench players, ones whose NFL team made the playoffs first (the field is set by then). Then every NFL player
 * who isn't on a team is on waivers until the same night (openingClear): the ones just cut and the ones nobody
 * had alike, so nobody can grab anyone first and every claim settles together, highest bid first.
 */
function cutTeams(state: BetaState, season: SeasonPoints | null, now: number): BetaState {
  if (!state.ss || state.ss.cut || now < state.ss.keepUntil) return state;
  const s = clone(state);
  s.ss!.cut = true;
  const worth = seasonTotals(season);
  const clear = openingClear(s.ss!.keepUntil, now);
  for (const team of Object.values(s.teams)) {
    let kept = team.roster.filter((r) => r.slot !== "BN");
    const bench = team.roster
      .filter((r) => r.slot === "BN")
      .sort((a, b) => Number(eliminated(s, a)) - Number(eliminated(s, b)) || worth(b) - worth(a));
    const cut: RosterEntry[] = [];
    const active = () => kept.filter((r) => r.slot !== "IR");
    for (const r of bench) {
      const fit = active().length < SS_SPOTS ? fitLineup(s, [...kept, asPlayer(r)]) : null;
      if (fit) kept = fit;
      else cut.push(r);
    }
    team.roster = kept;
    for (const r of cut) if (!eliminated(s, r)) s.onWaivers[r.id] = { player: asPlayer(r), until: clear };
    const ir = kept.find((r) => r.slot === "IR");
    log(
      s,
      "commish",
      `${team.manager} is down to ${active().length}: ${active()
        .map((r) => r.name)
        .join(", ")}${ir ? `, with ${ir.name} on IR` : ""}.`,
      now,
    );
  }
  s.weekly = { week: s.week, until: clear, teams: [], all: true };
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

/** The round's NFL games as ESPN lists them: saved when they change, and never emptied by a bad answer. */
function setGames(state: BetaState, games: AdvanceInput["games"] | null): BetaState {
  if (!state.ss || !games || !Object.keys(games.teams).length) return state;
  const key = String(games.week);
  if (JSON.stringify(state.ss.games?.[key]) === JSON.stringify(games.teams)) return state;
  const s = clone(state);
  s.ss!.games = { ...s.ss!.games, [key]: games.teams };
  return s;
}

/** The NFL's playoff teams, who can't make it anymore while its regular season is on, and who has been knocked out since. */
function setField(
  state: BetaState,
  field: AdvanceInput["field"] | null,
  live: LivePoints | null,
  now: number,
): BetaState {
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
  return offTheMarket(s, now);
}

/**
 * Players whose team is out aren't free agents or on waivers: they come off waivers, and claims on them fail
 * now rather than when they would have settled, so nobody pays for a player who won't score again. Only the
 * claimant hears (his own report): claims are private until they settle, so nothing goes in the public log,
 * and the bonus it earns waits for the next waiver run (settleClaims).
 */
function offTheMarket(s: BetaState, now: number): BetaState {
  for (const [id, w] of Object.entries(s.onWaivers)) if (eliminated(s, w.player)) delete s.onWaivers[id];
  const dead = s.claims.filter((c) => eliminated(s, c.player));
  // Kept for the record as a claim entry, which viewFor hides from everyone.
  for (const c of dead)
    log(s, "claim", `${c.manager}'s claim for ${c.player.name} failed: his team is out of the playoffs.`, now);
  recordRuns(
    s,
    now,
    dead.map((c) => ({
      claim: c,
      result: { player: c.player, bid: c.bid, outcome: "failed" as const, why: "his team is out of the playoffs" },
    })),
  );
  s.claims = s.claims.filter((c) => !eliminated(s, c.player));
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
    const fit = fitLineup(s, team.roster);
    if (fit) {
      team.roster = fit;
      continue;
    }
    for (const drop of trim(s, team, worth, now))
      log(
        s,
        "drop",
        `${team.manager} dropped ${drop.name} (${drop.pos} · ${drop.team}): only 7 players once byes are over.`,
        now,
      );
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
      if (r.slot === "BN" || r.slot === "IR") continue;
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
        round2(
          t.roster
            .filter((r) => r.slot !== "BN" && r.slot !== "IR")
            .reduce((n, r) => n + (frozen[t.manager]?.[r.id] ?? 0), 0),
        ),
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

/**
 * Once a round's scores are in: its losers are out (in the Wild Card round, all but the ones with the most
 * points), and the next round's games are set.
 */
function endRound(s: BetaState, week: number, now: number): BetaState {
  delete s.frozen?.[String(week)];
  const games = (s.matchups[String(week)] ?? []).map(([a, b]) => {
    const [x, y] = [weekScore(s, week, a) ?? 0, weekScore(s, week, b) ?? 0];
    // A tie goes to the better seed (in the Wild Card round, the better draw).
    const aWins = x !== y ? x > y : seedOf(s, a) < seedOf(s, b);
    return {
      winner: aWins ? a : b,
      loser: aWins ? b : a,
      score: `${Math.max(x, y).toFixed(2)} to ${Math.min(x, y).toFixed(2)}`,
    };
  });
  const saved = week === FIRST_ROUND ? reseed(s, games) : new Set<string>();
  for (const g of games)
    if (saved.has(g.loser))
      log(
        s,
        "score",
        `${g.winner} beat ${g.loser} ${g.score}, but that was ${saved.size === 1 ? "the best score" : `one of the ${saved.size} best scores`} among the losers, so ${g.loser} is through too.`,
        now,
      );
    else knockOut(s, g.loser, g.winner, week, g.score, now);
  if (week >= LAST_ROUND) {
    s.ss!.done = true;
    return s;
  }
  s.week = week + 1;
  s.matchups[String(s.week)] = bracketGames(s, s.week);
  if (week === FIRST_ROUND && s.matchups[String(s.week)].length)
    log(
      s,
      "commish",
      `Seeded by the ${weekName(s, week)} round. ${weekName(s, s.week)}: ${gamesText(s, s.week)}.`,
      now,
    );
  benchStepsUp(s, now);
  return s;
}

/**
 * After the Wild Card round: everyone ranked by it, every winner ahead of every loser and each by points (a
 * tie to the better draw). Returns the losers who go through: the best of them, enough to fill the bracket.
 * Nobody meets the manager who just beat them: if one of them would, they trade places with each other.
 */
function reseed(s: BetaState, games: { winner: string; loser: string }[]): Set<string> {
  const pts = (m: string) => weekScore(s, FIRST_ROUND, m) ?? 0;
  const better = (a: string, b: string) => pts(b) - pts(a) || drawOf(s, a) - drawOf(s, b);
  // With an odd number of managers, the one who sat out goes through with the winners.
  const up = [...games.map((g) => g.winner), ...bracketByes(s, FIRST_ROUND)].sort(better);
  const down = games.map((g) => g.loser).sort(better);
  const through = down.slice(0, losersThrough(s));
  const beat = new Map(games.map((g) => [g.loser, g.winner]));
  const rematch = (order: string[]) => {
    s.ss!.seeds = [...up, ...order, ...down.slice(through.length)];
    return bracketGames(s, FIRST_ROUND + 1).some(([a, b]) => beat.get(a) === b || beat.get(b) === a);
  };
  // In order of points first, so they only move if they have to.
  const order = orders(through).find((o) => !rematch(o)) ?? through;
  s.ss!.seeds = [...up, ...order, ...down.slice(through.length)];
  return new Set(through);
}

/** Every order of a short list, starting with the list as it is. */
const orders = (list: string[]): string[][] =>
  list.length <= 1 ? [list] : list.flatMap((x, i) => orders(list.filter((_, j) => j !== i)).map((o) => [x, ...o]));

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
