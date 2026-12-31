import { nameKey, playerKey, type LivePoints } from "../live/types";
import { POST_GAME_MS, type SeasonPoints, type StatCorrection } from "../live/season";
import { seedTeams, type SeededTeam } from "../playoffs/seed";
import {
  type Adjustment,
  type BetaPlayer,
  type BoxEntry,
  type BetaSeed,
  type BetaState,
  type BetaTeam,
  type BetaTrade,
  type TradeMessage,
  type Claim,
  type ClaimResult,
  type Game,
  type LogEntry,
  type RosterEntry,
  type RoundGames,
  type TradeAssets,
  type TradeLeg,
  type MoveUndo,
  type SeasonArchive,
  ACTIVE_SIZE,
  ELIGIBLE,
  FAAB_BUDGET,
  LAST_WEEK,
  MAX_LOG,
  POSITIONS,
  REGULAR_SEASON_WEEKS,
  TRADE_EXPIRY_MS,
  TRADE_KEEP_MS,
  TRADE_ROOM_MS,
} from "./types";
import {
  addsClosed,
  canBench,
  eliminated,
  fitLineup,
  keeping,
  knockedOut,
  LAST_ROUND,
  liveNow,
  overBy,
  rulesOf,
  weekName,
  reviewHours,
  tradeDeadline,
  deadlineText,
} from "./rules";

// The league's rules as pure functions over BetaState. The Lambda runs these
// against the stored state; the page imports the same helpers to show who can
// do what. Nothing here talks to Yahoo.

export type Result = { ok: true; state: BetaState } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
export const round2 = (n: number) => Math.round(n * 100) / 100;

export function log(state: BetaState, kind: LogEntry["kind"], text: string, at: number) {
  const entry: LogEntry = { at, kind, text };
  state.log.unshift(entry);
  if (state.log.length > MAX_LOG) state.log.length = MAX_LOG;
  return entry;
}

/** What changed between two sets of teams, so a move can be undone: players, FAAB and picks. */
function diffMove(before: Record<string, BetaTeam>, after: Record<string, BetaTeam>): MoveUndo {
  const where = (teams: Record<string, BetaTeam>) => {
    const out = new Map<string, { m: string; r: RosterEntry }>();
    for (const t of Object.values(teams)) for (const r of t.roster) out.set(r.id, { m: t.manager, r });
    return out;
  };
  const a = where(before);
  const b = where(after);
  const players: MoveUndo["players"] = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(id);
    const y = b.get(id);
    if (x?.m === y?.m) continue;
    players.push({ player: asPlayer((x ?? y)!.r), slot: x?.r.slot ?? "BN", from: x?.m ?? null, to: y?.m ?? null });
  }
  const faab: Record<string, number> = {};
  const picks: MoveUndo["picks"] = [];
  for (const m of Object.keys(after)) {
    const d = after[m].faab - (before[m]?.faab ?? 0);
    if (d) faab[m] = d;
    for (const pick of after[m].picks ?? []) {
      const from = Object.values(before).find((t) => t.picks?.includes(pick))?.manager;
      if (from && from !== m) picks.push({ pick, from, to: m });
    }
  }
  return { players, faab, picks };
}

export function ownerOf(state: BetaState, playerId: string): string | null {
  for (const t of Object.values(state.teams)) if (t.roster.some((r) => r.id === playerId)) return t.manager;
  return null;
}

export function isPlayer(p: unknown): p is BetaPlayer {
  const o = p as BetaPlayer;
  return (
    !!o &&
    // The id has to be the one made from his name and team, so a made-up player can't use another's id.
    typeof o.name === "string" &&
    typeof o.team === "string" &&
    o.id === playerKey(o.name, o.team) &&
    typeof o.id === "string" &&
    o.id.length > 0 &&
    o.id.length <= 80 &&
    typeof o.name === "string" &&
    o.name.length > 0 &&
    o.name.length <= 60 &&
    POSITIONS.includes(o.pos) &&
    typeof o.team === "string" &&
    /^[A-Z]{2,4}$/.test(o.team)
  );
}

export const asPlayer = (p: BetaPlayer): BetaPlayer => ({ id: p.id, name: p.name, pos: p.pos, team: p.team });

function slotCount(team: BetaTeam, slot: string, except?: string) {
  return team.roster.filter((r) => r.slot === slot && r.id !== except).length;
}

/** Everyone but the player on IR. At most ACTIVE_SIZE. */
export const activeCount = (team: BetaTeam, except?: string | null) =>
  team.roster.filter((r) => r.slot !== "IR" && r.id !== except).length;

const isStarter = (r: { slot: string }) => r.slot !== "BN" && r.slot !== "IR";

const STARTER_KINDS = ["QB", "RB", "WR", "TE", "W/R/T", "K", "DEF"];

/**
 * New players land on the bench (or IR if asked), like Yahoo; the manager moves them up. A player
 * whose game has started (`parkOnly`) can only go to the bench or IR, never into a starting spot.
 */
function openSlot(
  state: BetaState,
  team: BetaTeam,
  player: BetaPlayer,
  opts: { ir?: boolean; parkOnly?: boolean },
): string | null {
  const rules = rulesOf(state);
  if (!opts.ir && activeCount(team) >= rules.activeSize) return null;
  const order = opts.ir ? ["IR"] : opts.parkOnly ? ["BN"] : ["BN", ...STARTER_KINDS];
  for (const slot of order) {
    if (!rules.eligible[slot].includes(player.pos)) continue;
    if (slotCount(team, slot) < rules.slotLimits[slot]) return slot;
  }
  return null;
}

function put(
  state: BetaState,
  team: BetaTeam,
  player: BetaPlayer,
  opts: { ir?: boolean; parkOnly?: boolean } = {},
): boolean {
  if (state.ss?.cut) {
    // Second Season's IR spot, if it's open.
    if (opts.ir) {
      if (team.roster.some((r) => r.slot === "IR")) return false;
      team.roster.push({ ...asPlayer(player), slot: "IR" });
      return true;
    }
    // Second Season has no bench to park him on: everyone moves over to make a spot, or he can't join.
    const fit = opts.parkOnly ? null : fitLineup(state, [...team.roster, asPlayer(player)]);
    if (fit) team.roster = fit;
    return !!fit;
  }
  const slot = openSlot(state, team, player, opts);
  if (!slot) return false;
  team.roster.push({ ...asPlayer(player), slot });
  return true;
}

/** Whether a team can take him (with someone dropped), without breaking its roster limits. */
export function roomFor(state: BetaState, team: BetaTeam, player: BetaPlayer, dropId?: string | null): boolean {
  if (state.ss?.cut) return !!fitLineup(state, [...team.roster.filter((r) => r.id !== dropId), asPlayer(player)]);
  // Second Season before the cut: a claim settles after it, so it has to fit the 7 he's keeping.
  if (state.ss) {
    const after = { ...state, ss: { ...state.ss, cut: true } };
    return !!fitLineup(after, [...keeping(state, team.roster).filter((r) => r.id !== dropId), asPlayer(player)]);
  }
  return activeCount(team, dropId) < rulesOf(state).activeSize;
}

/** Second Season: anyone on the bench steps into a spot that has just opened. */
function stepUp(state: BetaState, team: BetaTeam) {
  if (state.ss?.cut) team.roster = fitLineup(state, team.roster) ?? team.roster;
}

// Waivers clear at 11:59 PM Mountain, the league's time zone. A dropped player clears on the second
// night after the day he's dropped, so he always gets at least 2 full days. Anyone whose NFL team has
// kicked off this week stays on waivers until Tuesday night, whatever day he played. So a player
// dropped by Sunday after he played clears Tuesday night, one dropped Monday clears Wednesday night.
const LEAGUE_TZ = "America/Denver";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function leagueDay(ms: number) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: LEAGUE_TZ,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    hourCycle: "h23",
    weekday: "short",
  });
  const o: Record<string, string> = {};
  for (const x of f.formatToParts(new Date(ms))) o[x.type] = x.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour, dow: DAYS.indexOf(o.weekday) };
}

/** 11:59 PM Mountain, `days` days after the day `from` falls on. */
export function nightAfter(from: number, days: number): number {
  const t = leagueDay(from);
  // 11:59 PM Mountain is 05:59 or 06:59 UTC the next day, depending on daylight saving: try both.
  for (const offset of [7, 6]) {
    const guess = Date.UTC(t.y, t.m - 1, t.d + days, 23 + offset, 59);
    if (leagueDay(guess).h === 23) return guess;
  }
  return Date.UTC(t.y, t.m - 1, t.d + days, 30, 59);
}

/** When a player dropped at `now` has had his 2 days: 11:59 PM Mountain, two days later. */
export const waiverClearTime = (now: number): number => nightAfter(now, 2);

/**
 * The Tuesday night after a week's last kickoff (11:59 PM Mountain, the midnight before Wednesday), when weekly
 * waivers clear. A week whose last game is on a Tuesday clears the next night.
 */
export const weeklyClearTime = (lastKickoff: number): number =>
  nightAfter(lastKickoff, (2 - leagueDay(lastKickoff).dow + 7) % 7 || 1);

/** "Thursday, Jan 14 at 11:59 PM Mountain": the day a player clears, with its date. */
export const clearAt = (until: number) =>
  `${new Date(until).toLocaleDateString("en-US", { timeZone: LEAGUE_TZ, weekday: "long", month: "short", day: "numeric" })} at 11:59 PM Mountain`;

/**
 * When a player nobody owns clears waivers, or null if he's a free agent. It's the later of his own
 * 2 days (if he was dropped) and Tuesday night (if his NFL team has played this week).
 */
export function waiverUntil(state: BetaState, p: { id: string; team: string }, now: number): number | null {
  const own = state.onWaivers[p.id]?.until ?? 0;
  const weekly = state.weekly && (state.weekly.all || state.weekly.teams.includes(p.team)) ? state.weekly.until : 0;
  const until = Math.max(own, weekly);
  return until > now ? until : null;
}

/**
 * Yahoo's "game time to Tuesday" waivers from the NFL schedule alone, for the league site, which can't see
 * Yahoo's waiver list: in the week under way (its first kickoff to the Tuesday night after its last game),
 * the teams that have kicked off, whose players nobody owns are on waivers until then. Null between weeks.
 */
export function gameTimeWaivers(
  weeks: Record<string, Record<string, number>>,
  now: number,
): { until: number; teams: string[] } | null {
  for (const games of Object.values(weeks)) {
    const starts = Object.values(games);
    if (!starts.length) continue;
    const until = weeklyClearTime(Math.max(...starts));
    if (Math.min(...starts) > now || until <= now) continue;
    const teams = Object.keys(games).filter((t) => games[t] <= now);
    return { until, teams: teams.sort() };
  }
  return null;
}

/** Puts the players of every NFL team that has kicked off this week on waivers until Tuesday night. */
export function openWeeklyWaivers(
  state: BetaState,
  started: ReadonlySet<string>,
  lastKickoff: number | null | undefined,
  now: number,
): BetaState {
  if (!started.size || !lastKickoff) return state;
  const until = weeklyClearTime(lastKickoff);
  const old = state.weekly;
  // Second Season's opening waivers (everyone, after the cut) settle on their own night first.
  if (old?.all) return state;
  // Last week's have to settle before this week's open.
  if (until <= now || (old && old.week !== state.week)) return state;
  const teams = [...new Set([...(old?.teams ?? []), ...started])].sort();
  if (old && old.until === until && old.teams.length === teams.length) return state;
  return { ...clone(state), weekly: { week: state.week, until, teams } };
}

export function putOnWaivers(state: BetaState, player: BetaPlayer, now: number) {
  // Second Season: nobody wants a player whose team is out, so he's just gone.
  if (eliminated(state, player)) return;
  state.onWaivers[player.id] = { player: asPlayer(player), until: waiverClearTime(now) };
}

export function removeFrom(team: BetaTeam, id: string): RosterEntry | null {
  const i = team.roster.findIndex((r) => r.id === id);
  return i < 0 ? null : team.roster.splice(i, 1)[0];
}

// --- Lineup -----------------------------------------------------------------

// Lineups lock player by player at kickoff: once a player's NFL game has started this week, he stays
// in the slot he had until the next week, and a starter can't be dropped. A bench or IR player can be
// dropped after he plays (the league doesn't lock bench players); he's on waivers until Tuesday night.
// `started` is the set of NFL team abbreviations whose game has kicked off (the Lambda gets it from ESPN).
const NO_GAMES: ReadonlySet<string> = new Set();
/** A starter whose game has kicked off: he can't be dropped until next week. */
const isLocked = (r: RosterEntry, started: ReadonlySet<string>) => isStarter(r) && started.has(r.team);
const lockedMsg = (p: BetaPlayer) => `${p.name}'s game has started, so he's locked where he is until next week.`;

/** NFL teams whose game this week has kicked off, from the live-points file (if it's for this week). */
export function startedFromLive(state: BetaState, live: LivePoints | null | undefined): Set<string> {
  const out = new Set<string>();
  if (!live || !liveNow(state, live) || live.season !== state.season) return out;
  for (const [team, g] of Object.entries(live.games)) if (g.state !== "pre") out.add(team);
  return out;
}

const union = (a: ReadonlySet<string>, b: ReadonlySet<string>) => new Set([...a, ...b]);

/** Whether the injury report lists him as Out or on Injured Reserve. Only those players can go on IR. */
export type IsOut = (p: BetaPlayer) => boolean;

/** The injury report's statuses that make a player IR-eligible: Out and Injured Reserve. */
export const isOutStatus = (status: string | undefined | null) =>
  /^(out|injured reserve)$/i.test((status ?? "").trim());

/**
 * Whether someone already on IR can stay there. Looser than going on it: any listing that isn't one of
 * these (Out, injured reserve, PUP, suspended) keeps his spot. Not on the report at all means healthy.
 */
export const staysOnIr = (status: string | undefined | null) =>
  !!status && !/^(active|healthy|probable|questionable|doubtful|day-to-day)$/i.test(status.trim());

/** A healthy player sitting in the IR spot blocks every add and claim until he's moved or dropped. */
export function irProblem(team: BetaTeam, stays: IsOut | undefined, dropId?: string | null): string | null {
  const r = stays && team.roster.find((x) => x.slot === "IR" && x.id !== dropId && !stays(x));
  return r
    ? `${r.name} is healthy but still in the IR spot. Move him to the bench or drop him before adding anyone.`
    : null;
}

const irMsg = (p: BetaPlayer) => `Only players listed as Out or on injured reserve can go on IR, and ${p.name} isn't.`;

export function setLineup(
  state: BetaState,
  manager: string,
  slots: { id: string; slot: string }[],
  now: number,
  started: ReadonlySet<string> = NO_GAMES,
  isOut?: IsOut,
): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("You don't have a team in the beta.");
  if (s.settings.lineupsLocked) return fail("Lineups are locked right now.");
  if (!Array.isArray(slots) || slots.length !== team.roster.length)
    return fail("That lineup doesn't match your roster.");
  const rules = rulesOf(s);
  const counts: Record<string, number> = {};
  const seen = new Set<string>();
  for (const a of slots) {
    const entry = team.roster.find((r) => r.id === a?.id);
    if (!entry || seen.has(entry.id)) return fail("That lineup doesn't match your roster.");
    seen.add(entry.id);
    if (typeof a.slot !== "string" || !rules.eligible[a.slot]) return fail("Unknown lineup slot.");
    if (!rules.eligible[a.slot].includes(entry.pos)) return fail(`${entry.name} can't play ${a.slot}.`);
    // Coming off IR to the bench is always allowed: neither spot scores.
    if (a.slot !== entry.slot && started.has(entry.team) && !(entry.slot === "IR" && a.slot === "BN"))
      return fail(lockedMsg(entry));
    if (a.slot === "BN" && entry.slot !== "BN" && !canBench(s, entry))
      return fail(`Only players on a bye can be benched, and ${entry.name} isn't on one.`);
    // Moving someone onto IR needs him listed as Out or on injured reserve. Anyone already there can stay.
    if (a.slot === "IR" && entry.slot !== "IR" && isOut && !isOut(entry)) return fail(irMsg(entry));
    counts[a.slot] = (counts[a.slot] ?? 0) + 1;
    if (counts[a.slot] > rules.slotLimits[a.slot])
      return fail(`Too many players in ${a.slot === "BN" ? "the bench" : a.slot}.`);
  }
  const active = slots.filter((a) => a.slot !== "IR").length;
  if (active > rules.activeSize && active > activeCount(team))
    return fail(
      `That would put you at ${active} active players and the limit is ${rules.activeSize}. Drop someone first.`,
    );
  for (const a of slots) team.roster.find((r) => r.id === a.id)!.slot = a.slot;
  // Several saves in a row show as one line in Activity.
  const text = `${manager} set a lineup.`;
  if (s.log[0]?.kind === "lineup" && s.log[0].text === text && now - s.log[0].at < 60 * 60_000) s.log[0].at = now;
  else log(s, "lineup", text, now);
  return { ok: true, state: s };
}

// --- Adds, drops and waivers ------------------------------------------------

export function dropPlayer(
  state: BetaState,
  manager: string,
  playerId: string,
  now: number,
  started: ReadonlySet<string> = NO_GAMES,
): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("You don't have a team in the beta.");
  const locked = team.roster.find((r) => r.id === playerId && isLocked(r, started));
  if (locked) return fail(lockedMsg(locked));
  const dropped = removeFrom(team, playerId);
  if (!dropped) return fail("That player isn't on your team.");
  putOnWaivers(s, dropped, now);
  stepUp(s, team);
  const until = waiverUntil(s, dropped, now);
  log(
    s,
    "drop",
    `${manager} dropped ${dropped.name} (${dropped.pos} · ${dropped.team}). ${until === null ? "His team is out of the playoffs." : `He's on waivers until ${clearAt(until)}.`}`,
    now,
  ).undo = diffMove(state.teams, s.teams);
  return { ok: true, state: s };
}

export interface AddInput {
  player: BetaPlayer;
  dropId?: string | null;
  bid?: number;
  toIr?: boolean;
}

/**
 * Adds a free agent right away, or enters a waiver claim if he's on waivers (dropped in the last 2
 * days, or his NFL team has played this week). A claim is private: nothing is logged until it settles.
 */
export function addPlayer(
  state: BetaState,
  manager: string,
  input: AddInput,
  now: number,
  claimId: string,
  started: ReadonlySet<string> = NO_GAMES,
  isOut?: IsOut,
  stays?: IsOut,
): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("You don't have a team in the beta.");
  if (!isPlayer(input.player)) return fail("Pick a player.");
  const player = asPlayer(input.player);
  const dropId = input.dropId || null;
  const toIr = !!input.toIr;
  const closed = addsClosed(s, manager);
  if (closed) return fail(closed);
  if (eliminated(s, player)) return fail(`${player.name}'s team is out of the playoffs.`);
  if (toIr && isOut && !isOut(player)) return fail(irMsg(player));
  if (ownerOf(s, player.id)) return fail(`${player.name} is already on a team.`);
  const drop = dropId ? team.roster.find((r) => r.id === dropId) : undefined;
  if (dropId && !drop) return fail("The player you're dropping isn't on your team.");
  if (drop && !keeping(s, [drop]).length)
    return fail(`${drop.name} is on your bench, so he goes at the cut anyway. Drop one of the players you're keeping.`);
  const healthy = irProblem(team, stays, dropId);
  if (healthy) return fail(healthy);
  const waiting = waiverUntil(s, player, now) !== null;
  if (toIr && team.roster.some((r) => r.slot === "IR" && r.id !== dropId)) return fail("Your IR spot is taken.");
  if (s.ss && drop && !toIr && !roomFor(s, team, player, dropId))
    return fail(`Dropping ${drop.name} doesn't open a spot ${player.name} can play. Pick someone else to drop.`);
  if (!toIr && !roomFor(s, team, player, dropId))
    return fail(
      drop?.slot === "IR"
        ? "Dropping your IR player doesn't open an active spot. Pick someone else to drop."
        : `Your roster is full. Pick a player to drop${waiting ? " if this claim wins" : ""}.`,
    );

  if (waiting) {
    const bid = input.bid ?? 0;
    if (!Number.isInteger(bid) || bid < 0 || bid > team.faab)
      return fail(`Bid a whole number from $0 to $${team.faab}.`);
    const old = s.claims.find((c) => c.manager === manager && c.player.id === player.id);
    s.claims = s.claims.filter((c) => !(c.manager === manager && c.player.id === player.id));
    const next = Math.max(-1, ...s.claims.filter((c) => c.manager === manager).map((c) => c.priority ?? 0)) + 1;
    s.claims.push({ id: claimId, manager, player, bid, dropId, toIr, createdAt: now, priority: old?.priority ?? next });
    return { ok: true, state: s };
  }

  // Second Season has no free agents before the cut: everyone is on waivers (this only catches an old league).
  if (s.ss && !s.ss.cut) return fail("Nobody is a free agent before the cut. Try again in a minute.");
  // Free agent: immediate. (Once his game starts he's on waivers, so this only catches a missing kickoff time.)
  if (started.has(player.team))
    return fail(`${player.name}'s game has started, so he can't be added right now. Try a claim in a minute.`);
  if (drop && isLocked(drop, started)) return fail(lockedMsg(drop));
  delete s.onWaivers[player.id];
  const dropped = drop ? removeFrom(team, drop.id) : null;
  if (!put(s, team, player, { ir: toIr })) return fail("No open roster spot for him. Drop someone first.");
  if (dropped) putOnWaivers(s, dropped, now);
  log(
    s,
    "add",
    `${manager} added ${player.name} (${player.pos} · ${player.team})${dropped ? ` and dropped ${dropped.name}` : ""}.`,
    now,
  ).undo = diffMove(state.teams, s.teams);
  return { ok: true, state: s };
}

export function cancelClaim(state: BetaState, manager: string, claimId: string): Result {
  const s = clone(state);
  const before = s.claims.length;
  s.claims = s.claims.filter((c) => !(c.id === claimId && c.manager === manager));
  return s.claims.length === before ? fail("That claim doesn't exist.") : { ok: true, state: s };
}

/** Set the players a manager is shopping on the trade block. */
export function setTradeBlock(state: BetaState, manager: string, ids: unknown): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("You don't have a team in the beta.");
  if (!Array.isArray(ids) || ids.some((x) => typeof x !== "string" || !team.roster.some((r) => r.id === x)))
    return fail("You can only shop players on your own team.");
  (s.block ??= {})[manager] = [...new Set(ids as string[])];
  return { ok: true, state: s };
}

/** Put a manager's own claims in the order they choose: the first is settled before the second, and so on. */
export function reorderClaims(state: BetaState, manager: string, ids: unknown): Result {
  const s = clone(state);
  const mine = s.claims.filter((c) => c.manager === manager);
  if (!Array.isArray(ids) || ids.length !== mine.length || !mine.every((c) => ids.includes(c.id)))
    return fail("Those aren't your claims.");
  ids.forEach((id, i) => {
    s.claims.find((c) => c.id === id)!.priority = i;
  });
  return { ok: true, state: s };
}

function claimOrder(state: BetaState, claims: Claim[]): Claim[] {
  const rank = (m: string) => {
    const i = state.waiverPriority.indexOf(m);
    return i < 0 ? 999 : i;
  };
  return [...claims].sort((a, b) => b.bid - a.bid || rank(a.manager) - rank(b.manager) || a.createdAt - b.createdAt);
}

/** How many waiver runs each manager's report keeps. */
const RUNS_KEPT = 10;

/** Saves each manager's results from a waiver run, in the order he ranked his claims. */
export function recordRuns(s: BetaState, at: number, done: { claim: Claim; result: ClaimResult }[]) {
  const by = new Map<string, { claim: Claim; result: ClaimResult }[]>();
  for (const d of done) by.set(d.claim.manager, [...(by.get(d.claim.manager) ?? []), d]);
  for (const [m, list] of by) {
    const results = list
      .sort((a, b) => (a.claim.priority ?? a.claim.createdAt) - (b.claim.priority ?? b.claim.createdAt))
      .map((d) => d.result);
    const runs = ((s.waiverRuns ??= {})[m] ??= []);
    if (runs[0]?.at === at) runs[0].results.push(...results);
    else runs.unshift({ at, results });
    runs.splice(RUNS_KEPT);
  }
}

/**
 * The highest bid on a player wins him (as on Yahoo and Sleeper), even when it's not its manager's first claim. That
 * claim waits (and the player with it) until the manager's higher-ranked claims are settled, so his order
 * still decides which he gets if he runs out of FAAB or roster spots. This is the best bid on any player
 * whose manager has nothing ranked above it, or undefined if every best bid is waiting on another.
 */
function topBidReady(state: BetaState, queue: Claim[], isFirst: (c: Claim) => boolean): Claim | undefined {
  const seen = new Set<string>();
  for (const c of claimOrder(state, queue)) {
    if (seen.has(c.player.id)) continue;
    seen.add(c.player.id);
    if (isFirst(c)) return c;
  }
  return undefined;
}

/**
 * Settles every waiver that has reached its time (or all the claims, with `force`), the way Yahoo and
 * Sleeper do: the highest FAAB bid on a player wins him, and a team's own claims settle in the order it
 * ranked them (topBidReady). If every top bid is waiting on its team's earlier claims, the biggest bid in
 * the league settles first, as on Sleeper. A tie goes to whoever is first on the rolling list, and only then does the
 * winner drop to the back of it (Yahoo: "waiver order doesn't change except in the event of a tie"). A
 * claim that can't be filled (not enough FAAB, no roster spot, a player he already dropped, a healthy
 * player on IR) fails with its reason and that team's next claim is tried. Players nobody claims become
 * free agents. Results, every bid included, are public once they settle.
 */
/** What the waiver record keeps for one claim. */
export interface RecordedClaim {
  /** 1 is the manager's first claim, the one settled first. */
  order: number;
  player: { id: string; name: string; pos: string; team: string };
  bid: number;
  drop: { id: string; name: string } | null;
  toIr: boolean;
  /** When the claim was made (ISO). */
  made: string;
}

/**
 * The record of a waiver run as it stood when the waivers closed, before anything was settled: every
 * manager's claims in his own order, the rolling list, and everyone's FAAB. It's written once, to storage
 * that can't be changed or deleted (lambda/auth/waiver-record.ts), so it settles any argument later.
 */
export interface WaiverRecord {
  league: string;
  season: number;
  week: number;
  /** When these waivers closed (ISO): the latest waiver time among the claims being settled. */
  closed: string;
  /** When the record was written (ISO), just before the run. */
  recorded: string;
  /** The rolling list, first to last: it breaks ties between equal bids. */
  waiverOrder: string[];
  faab: Record<string, number>;
  /** Every manager, with his claims being settled in this run (an empty list if he made none). */
  claims: Record<string, RecordedClaim[]>;
}

/**
 * The waiver record for a run that's due now, or null if no claim is due. Read from the league as it
 * was saved, so it's taken before anything in this run happens.
 */
export function waiverRecord(state: BetaState, now: number, league: string): WaiverRecord | null {
  const due = state.claims.filter((c) => waiverUntil(state, c.player, now) === null);
  if (!due.length) return null;
  // When each one's waivers ended: his own 2 days, or Tuesday night if his team had played.
  const endOf = (c: Claim) =>
    Math.max(
      state.onWaivers[c.player.id]?.until ?? 0,
      state.weekly && (state.weekly.all || state.weekly.teams.includes(c.player.team)) ? state.weekly.until : 0,
    );
  const closed = Math.max(...due.map(endOf)) || now;
  const nameOf = (m: string, id: string) => state.teams[m]?.roster.find((r) => r.id === id)?.name ?? id;
  const managers = Object.keys(state.teams).sort((a, b) => a.localeCompare(b));
  const claims = Object.fromEntries(
    managers.map((m) => [
      m,
      due
        .filter((c) => c.manager === m)
        // His own order, the one the run follows.
        .sort((a, b) => (a.priority ?? a.createdAt) - (b.priority ?? b.createdAt) || a.createdAt - b.createdAt)
        .map((c, i): RecordedClaim => ({
          order: i + 1,
          player: { id: c.player.id, name: c.player.name, pos: c.player.pos, team: c.player.team },
          bid: c.bid,
          drop: c.dropId ? { id: c.dropId, name: nameOf(m, c.dropId) } : null,
          toIr: c.toIr,
          made: new Date(c.createdAt).toISOString(),
        })),
    ]),
  );
  return {
    league,
    season: state.season,
    week: state.week,
    closed: new Date(closed).toISOString(),
    recorded: new Date(now).toISOString(),
    waiverOrder: [...state.waiverPriority],
    faab: Object.fromEntries(managers.map((m) => [m, state.teams[m].faab])),
    claims,
  };
}

export function processWaivers(
  state: BetaState,
  now: number,
  force = false,
  started: ReadonlySet<string> = NO_GAMES,
  isOut?: IsOut,
  stays?: IsOut,
): BetaState {
  const cleared = (p: BetaPlayer) => force || waiverUntil(state, p, now) === null;
  const dueDrops = Object.values(state.onWaivers)
    .filter((w) => cleared(w.player))
    .sort((a, b) => a.until - b.until);
  const dueClaims = state.claims.filter((c) => cleared(c.player));
  const weeklyDone = !!state.weekly && state.weekly.until <= now;
  if (!dueDrops.length && !dueClaims.length && !weeklyDone) return state;
  const s = clone(state);
  const dueIds = new Set(dueClaims.map((c) => c.player.id));
  const total: Record<string, number> = {};
  let queue = s.claims.filter((c) => dueIds.has(c.player.id));
  for (const c of queue) total[c.player.id] = (total[c.player.id] ?? 0) + 1;
  // Clear what's due first, so a player dropped by a winning claim keeps his own new 2 days.
  for (const w of dueDrops) delete s.onWaivers[w.player.id];
  if (weeklyDone) delete s.weekly;

  // How each claim went, for its manager's report: won, lost (to whom) or failed (why).
  const results = new Map<Claim, ClaimResult>();
  // Claims that failed, by player: a win shows them with the other bids.
  const failedOn: Record<string, { manager: string; bid: number; why: string }[]> = {};
  // This run's wins and drops by manager, to say why a later claim of his doesn't fit.
  const wonBy: Record<string, string[]> = {};
  const droppedFor: Record<string, { name: string; for: string }> = {};
  const nameOf = (m: string, id: string) =>
    state.teams[m]?.roster.find((r) => r.id === id)?.name ??
    state.onWaivers[id]?.player.name ??
    "the player you were dropping";

  while (queue.length) {
    // A team's claims go in the order it set: its first one has to be settled before its next is looked at.
    const first = new Map<string, number>();
    for (const x of queue) first.set(x.manager, Math.min(first.get(x.manager) ?? Infinity, x.priority ?? x.createdAt));
    const isFirst = (x: Claim) => (x.priority ?? x.createdAt) === first.get(x.manager);
    // When nobody's top bid is his next claim (two teams each waiting on the other), the biggest bid in
    // the league goes first, as on Sleeper, so the higher bid still wins.
    const c = topBidReady(s, queue, isFirst) || claimOrder(s, queue)[0];
    queue = queue.filter((x) => x.id !== c.id);
    const player = c.player;
    const team = s.teams[c.manager];
    if (!team) continue;
    const failed = (why: string) => {
      log(s, "waiver", `${c.manager}'s claim for ${player.name} failed: ${why}`, now);
      results.set(c, { player, bid: c.bid, outcome: "failed", why: why.replace(/\.$/, "") });
      (failedOn[player.id] ??= []).push({ manager: c.manager, bid: c.bid, why: why.replace(/\.$/, "") });
    };
    const owner = ownerOf(s, player.id);
    if (owner) {
      failed(`he's already on ${owner === c.manager ? "your" : `${owner}'s`} team.`);
      continue;
    }
    // Second Season: his team lost before the claim settled.
    if (eliminated(s, player)) {
      failed("his team is out of the playoffs.");
      continue;
    }
    const mine = wonBy[c.manager] ?? [];
    if (c.bid > team.faab) {
      failed(
        `not enough FAAB: $${c.bid} bid, $${team.faab} left${mine.length ? ` after you won ${mine.join(" and ")}` : ""}.`,
      );
      continue;
    }
    const drop = c.dropId ? team.roster.find((r) => r.id === c.dropId) : undefined;
    if (c.dropId && !drop) {
      const gone = droppedFor[`${c.manager}|${c.dropId}`];
      failed(
        gone
          ? `you already dropped ${gone.name} when you won ${gone.for}.`
          : `${nameOf(c.manager, c.dropId)} isn't on your team anymore.`,
      );
      continue;
    }
    if (drop && isLocked(drop, started)) {
      failed(`${drop.name}'s game has started, so he can't be dropped.`);
      continue;
    }
    const healthy = irProblem(team, stays, drop?.id);
    if (healthy) {
      failed("a healthy player was in the IR spot.");
      continue;
    }
    const before = clone(s.teams);
    const dropped = drop ? removeFrom(team, drop.id) : null;
    // Someone claimed for IR who has recovered since goes to the bench instead.
    const ir = c.toIr && (!isOut || isOut(player));
    if (!put(s, team, player, { ir, parkOnly: started.has(player.team) })) {
      if (dropped) team.roster.push(dropped);
      failed(
        ir && team.roster.some((r) => r.slot === "IR")
          ? "your IR spot is taken."
          : mine.length
            ? `no spot for him after you won ${mine.join(" and ")}${dropped ? "" : ". Pick someone to drop"}.`
            : dropped
              ? `dropping ${dropped.name} doesn't open a spot he can play.`
              : "no roster spot. Pick someone to drop.",
      );
      continue;
    }
    team.faab -= c.bid;
    if (dropped) putOnWaivers(s, dropped, now);
    // As on Yahoo with FAB: the rolling list only moves when it broke a tie (someone else bid the same on him).
    if (queue.some((x) => x.player.id === player.id && x.manager !== c.manager && x.bid === c.bid))
      s.waiverPriority = [...s.waiverPriority.filter((m) => m !== c.manager), c.manager];
    const n = total[player.id] ?? 1;
    const won = log(
      s,
      "waiver",
      `${c.manager} won ${player.name} (${player.pos} · ${player.team}) for $${c.bid}${dropped ? `, dropping ${dropped.name}` : ""}. ${n} claim${n === 1 ? "" : "s"}.`,
      now,
    );
    won.undo = diffMove(before, s.teams);
    results.set(c, { player, bid: c.bid, outcome: "won", ...(dropped ? { dropped: dropped.name } : {}) });
    (wonBy[c.manager] ??= []).push(player.name);
    if (dropped) droppedFor[`${c.manager}|${dropped.id}`] = { name: dropped.name, for: player.name };
    const beaten = queue.filter((x) => x.player.id === player.id);
    const losers = [...new Set(beaten.filter((x) => x.manager !== c.manager).map((x) => x.manager))];
    if (losers.length) won.losers = losers;
    // Every claim on him: the winner's, the ones that lost to it, and any that failed first (a higher bid without the FAAB, say).
    won.bids = [
      { manager: c.manager, bid: c.bid },
      ...[...beaten.map((x) => ({ manager: x.manager, bid: x.bid })), ...(failedOn[player.id] ?? [])].sort(
        (a, b) => b.bid - a.bid,
      ),
    ];
    // Everyone else's claim on him lost.
    for (const x of beaten)
      results.set(x, {
        player,
        bid: x.bid,
        outcome: "lost",
        why:
          x.manager === c.manager
            ? `you already won him`
            : `${c.manager} got him for $${c.bid}${x.bid === c.bid ? " (same bid: ahead of you on the waiver priority list)" : ""}`,
      });
    queue = queue.filter((x) => x.player.id !== player.id);
  }
  recordRuns(
    s,
    now,
    [...results].map(([c, r]) => ({ claim: c, result: r })),
  );

  for (const { player } of dueDrops)
    if (!ownerOf(s, player.id) && waiverUntil(s, player, now) === null && !eliminated(s, player))
      log(s, "waiver", `${player.name} cleared waivers and is a free agent.`, now);
  s.claims = s.claims.filter((c) => !dueIds.has(c.player.id));
  return s;
}

// --- Trades -----------------------------------------------------------------
// A trade is two or three teams. Each "leg" is what one team sends another, so a two-team trade has
// up to two legs and a three-way trade up to six. Trades from before three-way trades only have
// from/to/give/get; the helpers below read both kinds the same way.

/** Everyone in the trade, the proposer first. */
export const partiesOf = (t: BetaTrade): string[] => t.parties ?? [t.from, t.to];

/** Who sends what to whom. */
export function legsOf(t: BetaTrade): TradeLeg[] {
  if (t.legs) return t.legs;
  return [
    { from: t.from, to: t.to, ...t.give },
    { from: t.to, to: t.from, ...t.get },
  ].filter((l) => sizeOf(l) > 0);
}

/** The players a team drops to make room for the trade. */
export const dropsOf = (t: BetaTrade, manager: string): string[] =>
  t.drops?.[manager] ?? (manager === t.from ? t.fromDrops : manager === t.to ? t.toDrops : []);

/** The teams that still have to accept an open offer. */
export const waitingOn = (t: BetaTrade): string[] =>
  t.status !== "proposed"
    ? []
    : partiesOf(t)
        .slice(1)
        .filter((m) => !(t.accepted ?? []).includes(m));

/** Everything a team sends in the trade, to anyone. */
export const sentBy = (t: BetaTrade, manager: string): TradeAssets =>
  merge(legsOf(t).filter((l) => l.from === manager));

/** Everything a team gets in the trade, from anyone. */
export const sentTo = (t: BetaTrade, manager: string): TradeAssets => merge(legsOf(t).filter((l) => l.to === manager));

const sizeOf = (a: TradeAssets) => a.players.length + a.picks.length + (a.faab > 0 ? 1 : 0);

function merge(list: TradeAssets[]): TradeAssets {
  return {
    players: list.flatMap((a) => a.players),
    picks: list.flatMap((a) => a.picks),
    faab: list.reduce((n, a) => n + a.faab, 0),
  };
}

/** What `propose` takes: the legs (who sends what to whom). The older two-team shape (to, give, get) still works. */
export interface ProposeInput {
  legs?: unknown;
  to?: string;
  give?: Partial<TradeAssets>;
  get?: Partial<TradeAssets>;
  fromDrops?: string[];
  note?: string;
  /** An offer waiting on this manager that this one answers: it's turned down in the same step. */
  counterOf?: string;
}

const cleanAssets = (a: Partial<TradeAssets> | undefined): TradeAssets => ({
  players: Array.isArray(a?.players) ? a.players.filter((x) => typeof x === "string") : [],
  picks: Array.isArray(a?.picks) ? a.picks.filter((x) => typeof x === "string") : [],
  faab: Number.isInteger(a?.faab) ? (a!.faab as number) : 0,
});

function assetsProblem(state: BetaState, manager: string, a: TradeAssets): string | null {
  const team = state.teams[manager];
  if (!team) return `${manager} isn't in the league.`;
  if (a.faab < 0 || a.faab > team.faab) return `${manager} doesn't have $${a.faab} FAAB.`;
  for (const id of a.players)
    if (!team.roster.some((r) => r.id === id)) return `${manager} no longer has every player in this trade.`;
  for (const p of a.picks) if (!team.picks.includes(p)) return `${manager} no longer owns ${p}.`;
  return null;
}

/** Each sender has everything they're sending, and nothing goes to two teams. */
function legsProblem(s: BetaState, t: Pick<BetaTrade, "legs" | "parties">): string | null {
  const legs = t.legs ?? [];
  for (const m of t.parties ?? []) {
    const problem = assetsProblem(s, m, merge(legs.filter((l) => l.from === m)));
    if (problem) return problem;
  }
  const items = legs.flatMap((l) => [...l.players, ...l.picks]);
  if (new Set(items).size !== items.length) return "Each player or pick can only go to one team.";
  return null;
}

/** How many active players (everyone but IR) a team would have after the trade, with the given drops. */
export function sizeAfter(s: BetaState, t: BetaTrade, m: string, drops: string[]): number {
  const gone = new Set([...sentBy(t, m).players, ...drops]);
  return s.teams[m].roster.filter((r) => r.slot !== "IR" && !gone.has(r.id)).length + sentTo(t, m).players.length;
}

/** Who a team would have after the trade, with the given drops. */
function rosterAfter(s: BetaState, t: BetaTrade, m: string, drops: string[]): BetaPlayer[] {
  const gone = new Set([...sentBy(t, m).players, ...drops]);
  const arriving = new Set(sentTo(t, m).players);
  return [
    ...s.teams[m].roster.filter((r) => !gone.has(r.id)),
    ...partiesOf(t).flatMap((x) => (x === m ? [] : s.teams[x].roster.filter((r) => arriving.has(r.id)).map(asPlayer))),
  ];
}

/** How many players a team still has to drop for the trade to fit (0 or less when it does). */
export const overAfter = (s: BetaState, t: BetaTrade, m: string, drops: string[]): number =>
  s.ss?.cut ? overBy(s, rosterAfter(s, t, m, drops)) : sizeAfter(s, t, m, drops) - rulesOf(s).activeSize;

const roomProblem = (s: BetaState, t: BetaTrade, m: string, drops: string[]) => {
  const over = overAfter(s, t, m, drops);
  if (over > 0 && s.ss?.cut) return `Those players don't all fit in your 7 spots. Drop ${over} to make room.`;
  return over > 0
    ? `That would put you at ${rulesOf(s).activeSize + over} active players. Drop ${over} to make room.`
    : null;
};

/** "Kittle, 2027 R3 (Daniel), $10 FAAB" */
function describe(t: BetaTrade, a: TradeAssets) {
  const bits = [
    ...a.players.map((id) => t.names[id] ?? id.split("|")[0]),
    ...a.picks,
    ...(a.faab ? [`$${a.faab} FAAB`] : []),
  ];
  return bits.join(", ") || "nothing";
}

/** "Daniel and Ray", "Daniel, Ray and Zach" */
const and = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
const tradeName = (t: BetaTrade) => `${partiesOf(t).join("–")} trade`;

/** Each player's name, by id, from whoever has him now. */
function namesOf(s: BetaState, ids: string[]): Record<string, string> {
  const want = new Set(ids);
  const out: Record<string, string> = {};
  for (const team of Object.values(s.teams)) for (const r of team.roster) if (want.has(r.id)) out[r.id] = r.name;
  return out;
}

export function proposeTrade(state: BetaState, manager: string, input: ProposeInput, now: number, id: string): Result {
  const s = clone(state);
  if (!s.teams[manager]) return fail("Pick another manager to trade with.");
  const deadline = tradeDeadline(s);
  if (deadline !== null && now > deadline) return fail(deadlineText(deadline));
  const original = input.counterOf ? s.trades.find((x) => x.id === input.counterOf) : undefined;
  if (
    input.counterOf &&
    (!original || original.status !== "proposed" || !partiesOf(original).slice(1).includes(manager))
  )
    return fail("You can only counter an open offer that was sent to you.");
  // The older two-team shape: what you give and what you get from one other team.
  const raw: unknown[] = Array.isArray(input.legs)
    ? input.legs
    : [
        { from: manager, to: input.to, ...input.give },
        { from: input.to, to: manager, ...input.get },
      ];
  // Clean each leg and fold together any that go the same way.
  const legs: TradeLeg[] = [];
  for (const r of raw) {
    const x = (r ?? {}) as Partial<TradeLeg>;
    const from = typeof x.from === "string" ? x.from : "";
    const to = typeof x.to === "string" ? x.to : "";
    if (!s.teams[from] || !s.teams[to] || from === to) return fail("Pick another manager to trade with.");
    const a = cleanAssets(x);
    if (sizeOf(a) === 0) continue;
    const same = legs.find((l) => l.from === from && l.to === to);
    if (same) Object.assign(same, merge([same, a]));
    else legs.push({ from, to, ...a });
  }
  if (legs.length === 0) return fail("Add something to the trade.");
  const parties = [manager, ...new Set(legs.flatMap((l) => [l.from, l.to]).filter((m) => m !== manager))];
  if (!legs.some((l) => l.from === manager || l.to === manager))
    return fail("You have to be one of the teams in the trade.");
  if (parties.length > 3) return fail("A trade can have at most three teams.");
  const gone = parties.find((m) => knockedOut(s, m));
  if (gone)
    return fail(
      `${gone === manager ? "You've" : `${gone} has`} been knocked out of Second Season, so there's nobody to trade.`,
    );
  const problem = legsProblem(s, { legs, parties });
  if (problem) return fail(problem);
  const fromDrops = Array.isArray(input.fromDrops) ? input.fromDrops.filter((x) => typeof x === "string") : [];
  const outgoing = legs.flatMap((l) => l.players);
  if (fromDrops.some((d) => !s.teams[manager].roster.some((r) => r.id === d) || outgoing.includes(d)))
    return fail("You can only drop players who are on your own team.");
  // Names for what the trade moves and drops only, so it still reads after they've moved.
  const names = namesOf(s, [...outgoing, ...fromDrops]);
  const t: BetaTrade = {
    id,
    from: manager,
    to: parties[1],
    give: { players: [], picks: [], faab: 0 },
    get: { players: [], picks: [], faab: 0 },
    fromDrops,
    toDrops: [],
    note: cleanMessage(input.note),
    status: "proposed",
    createdAt: now,
    names,
    parties,
    legs,
    accepted: [],
    drops: { [manager]: fromDrops },
  };
  t.give = sentBy(t, manager);
  t.get = sentTo(t, manager);
  const room = roomProblem(s, t, manager, fromDrops);
  if (room) return fail(room);
  // The note starts the trade's private thread.
  t.messages = t.note ? [{ at: now, manager, text: t.note }] : [];
  if (original) {
    // A counter turns the original down and takes its place. The talk so far carries on with it, unless
    // the counter brings in a team that wasn't in it.
    const same = parties.every((m) => partiesOf(original).includes(m));
    t.messages = [
      ...(same ? threadOf(original) : []),
      { at: now, manager, text: t.note, kind: "counter" as const },
    ].slice(-MAX_TRADE_MESSAGES);
    original.messages = [...threadOf(original), { at: now, manager, text: t.note, kind: "counter" as const }].slice(
      -MAX_TRADE_MESSAGES,
    );
    t.counterOf = original.id;
    original.status = "rejected";
    original.reason = `Countered by ${manager}.`;
    original.resolvedAt = now;
  }
  s.trades.unshift(t);
  const what = parties.length === 2 ? `a trade to ${parties[1]}` : `a three-way trade with ${and(parties.slice(1))}`;
  log(
    s,
    "trade",
    original ? `${manager} countered ${original.from}'s offer with ${what}.` : `${manager} proposed ${what}.`,
    now,
  );
  return { ok: true, state: s };
}

// --- Trade threads ------------------------------------------------------------

/** The longest message in a trade's thread. */
export const MAX_TRADE_MESSAGE = 500;
/** The most messages a trade's thread keeps. */
const MAX_TRADE_MESSAGES = 100;
/** How long after a trade is settled its teams can still write in its thread. */
export const TRADE_TALK_MS = 3 * 86_400_000;

/** A trade's private thread, oldest first: its note, then what was said on it (and on the offers it countered). */
export const threadOf = (t: BetaTrade): TradeMessage[] =>
  t.messages ?? (t.note ? [{ at: t.createdAt, manager: t.from, text: t.note }] : []);

/** Whether a trade's teams can still write in its thread: while it's open, and for a few days after. */
export const canTalk = (t: BetaTrade, now: number) =>
  t.status === "proposed" || t.status === "review" || now - (t.resolvedAt ?? t.createdAt) < TRADE_TALK_MS;

const cleanMessage = (text: unknown) => (typeof text === "string" ? text.trim().slice(0, MAX_TRADE_MESSAGE) : "");

/** One of a trade's teams writes in its private thread. */
export function tradeMessage(state: BetaState, manager: string, id: string, text: unknown, now: number): Result {
  const s = clone(state);
  const t = s.trades.find((x) => x.id === id);
  if (!t || !partiesOf(t).includes(manager)) return fail("Only the teams in a trade can write about it.");
  if (!canTalk(t, now)) return fail("This trade's thread is closed.");
  const body = cleanMessage(text);
  if (!body) return fail("Write something first.");
  t.messages = [...threadOf(t), { at: now, manager, text: body }].slice(-MAX_TRADE_MESSAGES);
  return { ok: true, state: s };
}

/** The first player in a trade (traded or dropped) whose game has started, if any. */
function lockedInTrade(s: BetaState, t: BetaTrade, started: ReadonlySet<string>): RosterEntry | null {
  if (!started.size) return null;
  const parties = partiesOf(t);
  const ids = [...legsOf(t).flatMap((l) => l.players), ...parties.flatMap((m) => dropsOf(t, m))];
  for (const m of parties)
    for (const r of s.teams[m]?.roster ?? []) if (ids.includes(r.id) && started.has(r.team)) return r;
  return null;
}

function executeTrade(s: BetaState, t: BetaTrade, now: number): string | null {
  const parties = partiesOf(t);
  const legs = legsOf(t);
  const problem = legsProblem(s, { legs, parties });
  if (problem) return problem;
  const outgoing = legs.flatMap((l) => l.players);
  for (const m of parties) {
    if (!dropsOf(t, m).every((id) => s.teams[m].roster.some((r) => r.id === id) && !outgoing.includes(id)))
      return "A player dropped for this trade isn't available.";
  }
  for (const m of parties)
    if (overAfter(s, t, m, dropsOf(t, m)) > 0)
      return s.ss?.cut
        ? `${m} wouldn't have a spot for everyone.`
        : `${m} would be over ${rulesOf(s).activeSize} active players.`;

  // Everyone's outgoing players leave first, then the drops, then the arrivals find spots.
  const arriving: Record<string, BetaPlayer[]> = Object.fromEntries(parties.map((m) => [m, []]));
  for (const l of legs) for (const id of l.players) arriving[l.to].push(removeFrom(s.teams[l.from], id)!);
  for (const m of parties) {
    for (const id of dropsOf(t, m)) {
      const d = removeFrom(s.teams[m], id);
      if (d) putOnWaivers(s, d, now);
    }
  }
  for (const m of parties)
    for (const p of arriving[m]) if (!put(s, s.teams[m], p, {})) return `No spot for ${p.name} on ${m}.`;
  for (const m of parties) stepUp(s, s.teams[m]);
  for (const l of legs) {
    s.teams[l.from].picks = s.teams[l.from].picks.filter((p) => !l.picks.includes(p));
    s.teams[l.to].picks.push(...l.picks);
    s.teams[l.from].faab -= l.faab;
    s.teams[l.to].faab += l.faab;
  }
  return null;
}

function finishTrade(s: BetaState, t: BetaTrade, now: number) {
  const snapshot = clone(s);
  const error = executeTrade(s, t, now);
  if (error) {
    // Undo any half-applied moves.
    s.teams = snapshot.teams;
    s.onWaivers = snapshot.onWaivers;
    t.status = "failed";
    t.reason = error;
    log(s, "trade", `The ${tradeName(t)} fell through: ${error}`, now);
  } else {
    t.status = "completed";
    const parties = partiesOf(t);
    if (parties.length === 2) {
      const [a, b] = parties;
      log(
        s,
        "trade",
        `Trade done: ${a} sent ${describe(t, sentBy(t, a))} to ${b} for ${describe(t, sentBy(t, b))}.`,
        now,
      ).undo = diffMove(snapshot.teams, s.teams);
    } else {
      // "Trade done between A, B and C: A sent X to B; B sent Y to C; C sent Z to A." (the player
      // card's History reads this back, one "sent ... to" part at a time).
      const parts = legsOf(t).map((l) => `${l.from} sent ${describe(t, l)} to ${l.to}`);
      log(s, "trade", `Trade done between ${and(parties)}: ${parts.join("; ")}.`, now).undo = diffMove(
        snapshot.teams,
        s.teams,
      );
    }
  }
  t.resolvedAt = now;
}

/** A team in the trade answers it (or the proposer takes it back). Everyone has to accept before it goes through. */
export function respondTrade(
  state: BetaState,
  manager: string,
  id: string,
  action: "accept" | "reject" | "cancel",
  opts: { drops?: string[]; reason?: unknown },
  now: number,
  started: ReadonlySet<string> = NO_GAMES,
): Result {
  const s = clone(state);
  const t = s.trades.find((x) => x.id === id);
  if (!t || t.status !== "proposed") return fail("That trade isn't open anymore.");
  const parties = partiesOf(t);
  const others = parties.slice(1);
  if (action === "cancel") {
    if (manager !== t.from) return fail("Only the sender can take it back.");
    t.status = "cancelled";
    t.resolvedAt = now;
    log(s, "trade", `${t.from} withdrew a trade offer to ${and(others)}.`, now);
    return { ok: true, state: s };
  }
  if (!others.includes(manager)) return fail("Only the managers it was sent to can answer.");
  if (action === "reject") {
    t.status = "rejected";
    t.resolvedAt = now;
    // Why, if they said: it goes in the trade's private thread, not the league's log.
    t.messages = [...threadOf(t), { at: now, manager, text: cleanMessage(opts.reason), kind: "reject" as const }].slice(
      -MAX_TRADE_MESSAGES,
    );
    log(
      s,
      "trade",
      parties.length === 2
        ? `${manager} turned down ${t.from}'s trade offer.`
        : `${manager} turned down ${t.from}'s three-way trade.`,
      now,
    );
    return { ok: true, state: s };
  }
  if ((t.accepted ?? []).includes(manager)) return fail("You've already accepted this trade.");
  const deadline = tradeDeadline(s);
  if (deadline !== null && now > deadline) return fail(deadlineText(deadline));
  const drops = Array.isArray(opts.drops) ? opts.drops.filter((x) => typeof x === "string") : [];
  if (drops.some((d) => !s.teams[manager].roster.some((r) => r.id === d) || sentBy(t, manager).players.includes(d)))
    return fail("You can only drop players who are on your own team.");
  const problem = legsProblem(s, { legs: legsOf(t), parties });
  if (problem) return fail(problem);
  const room = roomProblem(s, t, manager, drops);
  if (room) return fail(room);
  setDrops(t, manager, drops);
  Object.assign(t.names, namesOf(s, drops));
  t.accepted = [...(t.accepted ?? []), manager];
  const still = others.filter((m) => !t.accepted!.includes(m));
  if (still.length) {
    log(s, "trade", `${manager} accepted ${t.from}'s three-way trade. Still waiting on ${and(still)}.`, now);
    return { ok: true, state: s };
  }
  const who =
    parties.length === 2
      ? `${manager} accepted ${t.from}'s trade.`
      : `${and(others)} accepted ${t.from}'s three-way trade.`;
  const hours = reviewHours(s);
  if (hours > 0) {
    t.status = "review";
    t.reviewUntil = now + hours * 3_600_000;
    log(s, "trade", `${who} The commissioner has ${hours} hours to veto it.`, now);
  } else {
    const locked = lockedInTrade(s, t, started);
    if (locked) return fail(`${lockedMsg(locked)} Accept the trade once his game week is over.`);
    // No review: it goes through now, or waits for a team that's since run out of room.
    t.status = "review";
    t.reviewUntil = now;
    goThrough(s, t, now);
  }
  return { ok: true, state: s };
}

/** Sets the players a team drops for a trade (and the older two-team fields, which some pages still read). */
function setDrops(t: BetaTrade, manager: string, drops: string[]) {
  t.drops = { ...Object.fromEntries(partiesOf(t).map((m) => [m, dropsOf(t, m)])), [manager]: drops };
  if (manager === t.from) t.fromDrops = drops;
  if (manager === t.to) t.toDrops = drops;
}

/** The teams that don't have room for everyone the trade brings in, with the drops they've picked. */
export const shortOf = (s: BetaState, t: BetaTrade): string[] =>
  partiesOf(t).filter((m) => s.teams[m] && overAfter(s, t, m, dropsOf(t, m)) > 0);

/** A trade that can't go through. */
function fallThrough(s: BetaState, t: BetaTrade, reason: string, now: number) {
  t.status = "failed";
  t.reason = reason;
  t.resolvedAt = now;
  log(s, "trade", `The ${tradeName(t)} fell through: ${reason}`, now);
}

/**
 * A trade whose review is over goes through, unless a team has run out of room since it said yes (it added a
 * player): then it waits TRADE_ROOM_MS for that team to drop someone, and falls through if it doesn't.
 */
function goThrough(s: BetaState, t: BetaTrade, now: number) {
  const short = shortOf(s, t);
  if (!short.length) {
    delete t.room;
    finishTrade(s, t, now);
    return;
  }
  if (!t.room) {
    t.room = { until: now + TRADE_ROOM_MS, managers: short };
    log(s, "trade", `The ${tradeName(t)} is waiting on ${and(short)} to make room.`, now);
  } else if (now >= t.room.until) {
    fallThrough(s, t, `${and(short)} didn't make room in time.`, now);
  } else t.room.managers = short;
}

/** A team drops players so a trade that's waiting on it has room; it goes through once every team has. */
export function makeRoom(
  state: BetaState,
  manager: string,
  id: string,
  drops: unknown,
  now: number,
  started: ReadonlySet<string> = NO_GAMES,
): Result {
  const s = clone(state);
  const t = s.trades.find((x) => x.id === id);
  if (!t || t.status !== "review" || !t.room) return fail("That trade isn't waiting on anyone to make room.");
  if (!partiesOf(t).includes(manager)) return fail("Only the teams in a trade can make room for it.");
  const team = s.teams[manager];
  const picked = Array.isArray(drops) ? drops.filter((x): x is string => typeof x === "string") : [];
  if (!picked.length) return fail("Pick who to drop.");
  if (picked.some((d) => !team.roster.some((r) => r.id === d) || sentBy(t, manager).players.includes(d)))
    return fail("You can only drop players who are on your own team.");
  const locked = team.roster.find((r) => picked.includes(r.id) && started.has(r.team));
  if (locked) return fail(lockedMsg(locked));
  const all = [...new Set([...dropsOf(t, manager), ...picked])];
  const room = roomProblem(s, t, manager, all);
  if (room) return fail(room);
  setDrops(t, manager, all);
  Object.assign(t.names, namesOf(s, picked));
  log(s, "trade", `${manager} made room for the ${tradeName(t)}.`, now);
  if (!lockedInTrade(s, t, started)) goThrough(s, t, now);
  return { ok: true, state: s };
}

/** Commissioner: approve a trade in review now, or veto it. */
export function reviewTrade(
  state: BetaState,
  id: string,
  action: "approve" | "veto",
  now: number,
  started: ReadonlySet<string> = NO_GAMES,
): Result {
  const s = clone(state);
  const t = s.trades.find((x) => x.id === id);
  if (!t || t.status !== "review") return fail("That trade isn't in review.");
  if (action === "veto") {
    t.status = "vetoed";
    t.resolvedAt = now;
    log(s, "trade", `The commissioner vetoed the ${tradeName(t)}.`, now);
  } else {
    const locked = lockedInTrade(s, t, started);
    if (locked) return fail(`${lockedMsg(locked)} The trade goes through on its own once his game week is over.`);
    goThrough(s, t, now);
  }
  return { ok: true, state: s };
}

/** A player or pick in an open trade that its team doesn't have anymore, so it can never go through. */
function goneFrom(s: BetaState, t: BetaTrade): string | null {
  for (const l of legsOf(t)) {
    const team = s.teams[l.from];
    if (!team) continue;
    const id = l.players.find((p) => !team.roster.some((r) => r.id === p));
    if (id) return `${t.names[id] ?? id.split("|")[0]} isn't on ${l.from}'s team anymore.`;
    const pick = l.picks.find((p) => !team.picks.includes(p));
    if (pick) return `${l.from} doesn't own ${pick} anymore.`;
  }
  return null;
}

/** Drops picked for an open trade that its team doesn't have anymore (or that are now in the trade). */
const goneDrops = (s: BetaState, t: BetaTrade) => {
  const outgoing = new Set(legsOf(t).flatMap((l) => l.players));
  return partiesOf(t).some((m) =>
    dropsOf(t, m).some((id) => outgoing.has(id) || !s.teams[m]?.roster.some((r) => r.id === id)),
  );
};

/** Names a trade keeps that it doesn't need: older trades kept every roster's. */
const extraNames = (t: BetaTrade) => {
  const need = new Set([...legsOf(t).flatMap((l) => l.players), ...partiesOf(t).flatMap((m) => dropsOf(t, m))]);
  return Object.keys(t.names).some((id) => !need.has(id));
};

const isOpen = (t: BetaTrade) => t.status === "proposed" || t.status === "review";
const reviewOver = (t: BetaTrade, now: number) => t.status === "review" && (!!t.room || (t.reviewUntil ?? 0) <= now);
const sameTeams = (a: string[], b: string[]) => a.length === b.length && a.every((m) => b.includes(m));
/**
 * A trade whose review is over and has something to do: go through, start or stop waiting for room, or fall
 * through. One waiting on a game, or on the same teams to make room, has nothing to save.
 */
const reviewDue = (s: BetaState, t: BetaTrade, now: number, started: ReadonlySet<string>) =>
  reviewOver(t, now) &&
  !lockedInTrade(s, t, started) &&
  (!t.room || now >= t.room.until || !sameTeams(shortOf(s, t), t.room.managers));
/** An offer that didn't go through, listed long enough. */
const stale = (t: BetaTrade, now: number) =>
  !isOpen(t) && t.status !== "completed" && now - (t.resolvedAt ?? t.createdAt) > TRADE_KEEP_MS;

/**
 * Trades as time passes: reviews that are over go through (or wait for a team to make room), offers that can't go
 * through anymore because a player or pick in them has moved fall through, offers still open at the trade deadline
 * or after 7 days close, and offers that didn't go through leave the list after a while.
 */
export function processTrades(state: BetaState, now: number, started: ReadonlySet<string> = NO_GAMES): BetaState {
  const deadline = tradeDeadline(state);
  const late = deadline !== null && now > deadline;
  const due = (t: BetaTrade) =>
    extraNames(t) ||
    stale(t, now) ||
    (isOpen(t) &&
      (reviewDue(state, t, now, started) ||
        goneDrops(state, t) ||
        goneFrom(state, t) !== null ||
        (t.status === "proposed" && (late || now - t.createdAt > TRADE_EXPIRY_MS))));
  if (!state.trades.some(due)) return state;
  const s = clone(state);
  // Reviews that are over, the longest-waiting first. A trade that would move a locked player waits until his
  // game week is over.
  for (const t of [...s.trades].reverse()) {
    if (!reviewDue(s, t, now, started)) continue;
    const gone = goneFrom(s, t);
    if (gone) fallThrough(s, t, gone, now);
    else goThrough(s, t, now);
  }
  for (const t of s.trades) {
    if (isOpen(t)) {
      // A drop that's gone is let go of; if the team's then short, it can make room when the review's over.
      if (goneDrops(s, t)) {
        const outgoing = new Set(legsOf(t).flatMap((l) => l.players));
        for (const m of partiesOf(t))
          setDrops(
            t,
            m,
            dropsOf(t, m).filter((id) => !outgoing.has(id) && s.teams[m]?.roster.some((r) => r.id === id)),
          );
      }
      const gone = goneFrom(s, t);
      if (gone) fallThrough(s, t, gone, now);
      else if (t.status === "proposed" && (late || now - t.createdAt > TRADE_EXPIRY_MS)) {
        t.status = "cancelled";
        t.resolvedAt = now;
        t.reason = late ? "The trade deadline passed." : "Expired after 7 days.";
      }
    }
    if (extraNames(t)) {
      const need = new Set([...legsOf(t).flatMap((l) => l.players), ...partiesOf(t).flatMap((m) => dropsOf(t, m))]);
      t.names = Object.fromEntries(Object.entries(t.names).filter(([id]) => need.has(id)));
    }
  }
  s.trades = s.trades.filter((t) => !stale(t, now));
  return s;
}

/** What the Lambda knows besides ESPN's scores: the week's last kickoff, scores from before the beta, and who's hurt. */
export interface AdvanceInput {
  lastKickoff?: number | null;
  /** Second Season: the round's first kickoff, and the NFL's playoff teams. */
  firstKickoff?: number | null;
  field?: { teams: string[]; byes: string[]; final: boolean; out?: string[] } | null;
  /** Second Season: the NFL games of the round in this week, once ESPN lists them. */
  games?: { week: number; teams: RoundGames } | null;
  /** Final scores of regular-season weeks played on Yahoo: week, then manager. */
  past?: Record<string, Record<string, number>>;
  isOut?: IsOut;
  stays?: IsOut;
}

/** Everything that happens on its own as time passes. */
export const advance = (
  state: BetaState,
  now: number,
  live?: LivePoints | null,
  started: ReadonlySet<string> = NO_GAMES,
  season?: SeasonPoints | null,
  input: AdvanceInput = {},
) => {
  const locked = union(started, startedFromLive(state, live));
  const open = openWeeklyWaivers(fillPastScores(state, input.past), locked, input.lastKickoff, now);
  const scored = applyCorrections(autoScore(open, live ?? null, now), season ?? null, now);
  // If the week just closed, `locked` was last week's games: nobody is locked in the new one yet.
  const nowLocked = scored.week === state.week ? locked : NO_GAMES;
  return processTrades(processWaivers(scored, now, false, nowLocked, input.isOut, input.stays), now, nowLocked);
};

/**
 * Weeks 1-14 played on Yahoo before the beta started. Their points count toward the Most Points race and
 * break ties in the seeding. Their wins and losses are already in each team's `base` record, so only
 * weeks the beta has no games for are filled in.
 */
export function fillPastScores(state: BetaState, past?: Record<string, Record<string, number>>): BetaState {
  if (!past) return state;
  let s: BetaState | null = null;
  for (let w = 1; w <= REGULAR_SEASON_WEEKS && w < state.week; w++) {
    const wk = String(w);
    const scores = past[wk];
    if (!scores || state.scores[wk] || state.matchups[wk]?.length) continue;
    if (!Object.keys(state.teams).every((m) => typeof scores[m] === "number")) continue;
    s ??= clone(state);
    s.scores[wk] = Object.fromEntries(Object.keys(state.teams).map((m) => [m, round2(scores[m])]));
  }
  return s ?? state;
}

// --- Automatic scoring and the postseason ----------------------------------

/** Points a player has scored this week in ESPN's live data. */
export function livePointsOf(live: LivePoints, p: { name: string; team: string; pos: string }): number {
  return liveEntryOf(live, p)?.points ?? 0;
}

/** His line in ESPN's live data this week, if he has one. */
export function liveEntryOf(live: LivePoints, p: { name: string; team: string; pos: string }) {
  return p.pos === "DEF" ? live.defenses[p.team] : live.players[playerKey(p.name, p.team)];
}

/**
 * Each team's box score for a week that just went final: every rostered player, where he sat and what he
 * scored. Starters get the points locked in as their games ended (the ones that count); the bench and IR
 * get ESPN's live points when there are any.
 */
export function boxScores(
  state: BetaState,
  frozen: Record<string, Record<string, number>>,
  live: LivePoints | null,
): Record<string, BoxEntry[]> {
  const out: Record<string, BoxEntry[]> = {};
  for (const t of Object.values(state.teams)) {
    const mine = frozen[t.manager] ?? {};
    out[t.manager] = t.roster.map((r) => {
      const starter = r.slot !== "BN" && r.slot !== "IR";
      const entry = live ? liveEntryOf(live, r) : undefined;
      const points = starter ? (mine[r.id] ?? (live ? 0 : null)) : live ? round2(entry?.points ?? 0) : null;
      return { ...r, points, ...(entry?.line ? { line: entry.line } : {}) };
    });
  }
  return out;
}

/** Seeds from the regular season only (weeks 1-14); they don't move once the postseason starts. */
export function seedingOf(state: BetaState): SeededTeam[] {
  const early: BetaState = {
    ...state,
    scores: Object.fromEntries(Object.entries(state.scores).filter(([w]) => Number(w) <= 14)),
    matchups: Object.fromEntries(Object.entries(state.matchups).filter(([w]) => Number(w) <= 14)),
    adjustments: state.adjustments.filter((a) => a.week <= 14),
  };
  return seedTeams(
    standings(early).map((r) => ({
      manager: r.manager,
      wins: r.w,
      losses: r.l,
      ties: r.t,
      pointsFor: r.pf,
      pointsAgainst: 0,
      streak: "",
    })),
  );
}

/**
 * The league's postseason pairings for a week (15-17), once the rounds before it are final. Playoffs: 3v6
 * and 4v5, then the 1 seed plays the lowest remaining seed, then the championship. Toilet Bowl: 7v10 and
 * 8v9, the losers play 11 and 12, then the two losers of that round meet. A tied game goes to the higher seed.
 * Teams out of a bracket play for their final place: 5th and 7th in Week 16, 3rd and 9th in Week 17.
 */
export function postseasonGames(state: BetaState, week: number): Game[] | null {
  const seeded = seedingOf(state);
  const m = (seed: number) => seeded.find((t) => t.seed === seed)?.manager;
  const seedOf = (name: string) => seeded.find((t) => t.manager === name)!.seed;
  const pair = (a: number, b: number, bracket: "playoffs" | "toiletbowl"): Game | null => {
    const x = m(a);
    const y = m(b);
    return x && y ? [x, y, bracket] : null;
  };
  if (seeded.length < 12) return null;
  // Winner and loser of each game in a finished week and bracket (a tie goes to the higher seed).
  const results = (wk: number, bracket: string) => {
    const games = (state.matchups[String(wk)] ?? []).filter((g) => g[2] === bracket && !g[3]);
    if (!games.length) return null;
    const out: { win: string; lose: string }[] = [];
    for (const [a, b] of games) {
      const sa = weekScore(state, wk, a);
      const sb = weekScore(state, wk, b);
      if (sa === null || sb === null) return null;
      const aWins = sa !== sb ? sa > sb : seedOf(a) < seedOf(b);
      out.push(aWins ? { win: a, lose: b } : { win: b, lose: a });
    }
    return out;
  };
  const forPlace = (place: number, bracket: "playoffs" | "toiletbowl", teams: string[]): Game | null => {
    const [a, b] = [...teams].sort((x, y) => seedOf(x) - seedOf(y));
    return teams.length === 2 ? [a, b, bracket, place] : null;
  };
  const clean = (g: (Game | null)[]) => (g.every((x) => x) ? (g as Game[]) : null);
  if (week === 15) {
    return clean([pair(3, 6, "playoffs"), pair(4, 5, "playoffs"), pair(7, 10, "toiletbowl"), pair(8, 9, "toiletbowl")]);
  }
  if (week === 16) {
    const p = results(15, "playoffs");
    const t = results(15, "toiletbowl");
    if (!p || !t) return null;
    const alive = p.map((r) => seedOf(r.win)).sort((a, b) => a - b); // two Round 1 winners, best first
    const losers = t.map((r) => seedOf(r.lose)).sort((a, b) => a - b); // two Round 1 losers, higher seed first
    return clean([
      pair(1, alive[1], "playoffs"),
      pair(2, alive[0], "playoffs"),
      pair(12, losers[0], "toiletbowl"),
      pair(11, losers[1], "toiletbowl"),
      forPlace(
        5,
        "playoffs",
        p.map((r) => r.lose),
      ),
      forPlace(
        7,
        "toiletbowl",
        t.map((r) => r.win),
      ),
    ]);
  }
  if (week === 17) {
    const p = results(16, "playoffs");
    const t = results(16, "toiletbowl");
    if (!p || !t) return null;
    const final: (Game | null)[] = [
      p.length === 2 ? [p[0].win, p[1].win, "playoffs"] : null,
      t.length === 2 ? [t[0].lose, t[1].lose, "toiletbowl"] : null,
      forPlace(
        3,
        "playoffs",
        p.map((r) => r.lose),
      ),
      forPlace(
        9,
        "toiletbowl",
        t.map((r) => r.win),
      ),
    ];
    return clean(final);
  }
  return null;
}

/**
 * Scores the week from ESPN's live data, with no one entering anything. As each NFL game ends, the points of the
 * starters in it are locked in. When every game of the week is over the week is final: scores are saved, the week
 * advances, and the next postseason round is set up.
 */
export function autoScore(state: BetaState, live: LivePoints | null, now: number): BetaState {
  if (!live || live.seasonType === 1 || live.season !== state.season) return state;
  // ESPN moved on to the next week before the beta saw this one go final (nobody had it open):
  // close it with the points locked in so far. The re-checks fill in the rest (applyCorrections).
  if (live.week > state.week && state.matchups[String(state.week)]?.length && !state.scores[String(state.week)]) {
    const s = clone(state);
    closeWeek(s, s.frozen?.[String(s.week)] ?? {}, null, now);
    return s;
  }
  if (live.week !== state.week) return state;
  const s = clone(state);
  const wk = String(s.week);
  let changed = false;

  if (!s.matchups[wk]?.length) {
    const games = postseasonGames(s, s.week);
    if (games) {
      s.matchups[wk] = games;
      changed = true;
    }
  }

  // A starter's points lock in when his game ends, then follow ESPN's re-checks of the game (late stat
  // changes) until the week goes final.
  const frozen = ((s.frozen ??= {})[wk] ??= {});
  for (const t of Object.values(s.teams)) {
    const mine = (frozen[t.manager] ??= {});
    for (const r of t.roster) {
      if (r.slot === "BN" || r.slot === "IR") continue;
      const game = live.games[r.team];
      if (game?.state !== "post" || game.unscored) continue;
      // Missing from ESPN's data after he already had points: what he had stands.
      if (!liveEntryOf(live, r) && r.id in mine) continue;
      const points = round2(livePointsOf(live, r));
      if (mine[r.id] !== points) {
        mine[r.id] = points;
        changed = true;
      }
    }
  }

  // The week goes final once every game is over and past its post-game check (the live file stops
  // re-reading a game POST_GAME_MS after kickoff). The NFL's stat corrections come after that. A game
  // ESPN hasn't given stats for holds it open, so nobody's week is closed with zeros that aren't real.
  const games = Object.values(live.games);
  const over =
    games.length > 0 &&
    games.every((g) => g.state === "post" && !g.unscored && (!g.start || now - Date.parse(g.start) >= POST_GAME_MS));
  if (over && s.matchups[wk]?.length && !s.scores[wk]) {
    closeWeek(s, frozen, live, now);
    changed = true;
  }
  return changed ? s : state;
}

/** Saves the current week's scores and box scores from the locked-in points, and moves on a week. */
function closeWeek(s: BetaState, frozen: Record<string, Record<string, number>>, live: LivePoints | null, now: number) {
  const wk = String(s.week);
  s.scores[wk] = Object.fromEntries(
    // Only the starters he finished with count (the commissioner may have changed the roster mid-week).
    Object.values(s.teams).map((t) => [
      t.manager,
      round2(t.roster.filter(isStarter).reduce((x, r) => x + (frozen[t.manager]?.[r.id] ?? 0), 0)),
    ]),
  );
  (s.boxes ??= {})[wk] = boxScores(s, frozen, live);
  s.week += 1;
  log(s, "score", `Week ${wk} is final.`, now);
  const next = postseasonGames(s, s.week);
  if (next && !s.matchups[String(s.week)]?.length) s.matchups[String(s.week)] = next;
  delete s.frozen?.[wk];
  (s.correcting ??= {})[wk] = true;
}

/** "45 Rec Yds, 1 Rec TD" as label → number. */
function statsOf(line: string | undefined): Map<string, number> {
  const out = new Map<string, number>();
  for (const part of (line ?? "").split(",")) {
    const m = part.trim().match(/^(-?\d+(?:\.\d+)?) (.+)$/);
    if (m) out.set(m[2], Number(m[1]));
  }
  return out;
}

/** "Bhayshul Tuten (Isaiah): 14.40 → 14.50 (Rec Yds 45 → 46)", with "bench" for a player who didn't count. */
export function correctionText(e: BoxEntry, manager: string, after: number, fix: StatCorrection): string {
  const was = statsOf(e.line);
  const now = statsOf(fix.line);
  const diffs = [...new Set([...was.keys(), ...now.keys()])]
    .filter((k) => (was.get(k) ?? 0) !== (now.get(k) ?? 0))
    .map((k) => `${k} ${was.get(k) ?? 0} → ${now.get(k) ?? 0}`);
  const bench = e.slot === "BN" || e.slot === "IR" ? ", bench" : "";
  const what = e.line && diffs.length ? ` (${diffs.join(", ")})` : "";
  return `${e.name} (${manager}${bench}): ${(e.points ?? 0).toFixed(2)} → ${after.toFixed(2)}${what}`;
}

/**
 * The NFL's stat corrections for a week the beta scored itself: when ESPN's re-checked points in
 * data/season-points.json differ from the week's box scores, the box scores and final scores follow,
 * and the log says whose score changed. A week stops taking corrections once every one of its games
 * has had the Tuesday check (the week is in weeksDone), or two weeks on. Weeks imported from Yahoo are never touched.
 */
export function applyCorrections(state: BetaState, season: SeasonPoints | null, now: number): BetaState {
  if (!season || season.season !== state.season || !state.correcting) return state;
  let s: BetaState | null = null;
  const edit = () => (s ??= clone(state));

  for (const wk of Object.keys(state.correcting)) {
    const games = Object.values(season.games).filter((g) => g.week === Number(wk));
    // Only games re-checked after the post-game window; the first scoring is no better than the beta's.
    const gameOf = (team: string) => games.find((g) => team in g.defenses && (g.checks ?? 0) >= 1);
    const boxes = state.boxes?.[wk];
    const changes: string[] = [];
    const items: string[] = [];
    if (boxes) {
      for (const [manager, entries] of Object.entries(boxes)) {
        entries.forEach((e, i) => {
          const g = gameOf(e.team);
          const key = e.pos === "DEF" ? e.team : nameKey(e.name);
          // A player missing from a game he played in had no stats: 0. One whose team didn't play stays as is.
          const v = !g
            ? undefined
            : e.pos === "DEF"
              ? g.defenses[e.team]
              : (g.players[key] ?? (e.points === null ? 0 : undefined));
          if (v === undefined || (e.points !== null && Math.abs(v - e.points) < 0.005)) return;
          const next = edit();
          const fix = g!.corrections?.filter((c) => c.key === key).at(-1);
          next.boxes![wk][manager][i] = { ...e, points: round2(v), ...(fix?.line ? { line: fix.line } : {}) };
          // Only a correction ESPN's re-check found is news; filling in points the week closed without isn't.
          if (e.points !== null && fix) items.push(correctionText(e, manager, round2(v), fix));
        });
        if (!s) continue;
        const total = round2(
          (s as BetaState)
            .boxes![wk][manager].filter((e) => e.slot !== "BN" && e.slot !== "IR")
            .reduce((x, e) => x + (e.points ?? 0), 0),
        );
        const was = state.scores[wk]?.[manager];
        if (was !== undefined && Math.abs(total - was) >= 0.005) {
          (s as BetaState).scores[wk][manager] = total;
          changes.push(`${manager} ${was.toFixed(2)} → ${total.toFixed(2)}`);
        }
      }
    }
    if (items.length) {
      const next = edit();
      const notice = {
        id: `correction-${wk}-${now}`,
        at: now,
        title: `Stat corrections for Week ${wk}`,
        items: [...items, ...changes.map((c) => `Score: ${c}`)],
      };
      next.notices = [...(next.notices ?? []), notice].slice(-10);
    }
    if (changes.length) {
      const next = edit();
      log(next, "score", `Week ${wk} stat corrections: ${changes.join(", ")}.`, now);
      // A postseason round set from this week's results is set again if nobody has played in it yet.
      const nextWeek = String(Number(wk) + 1);
      const played = Object.values(next.frozen?.[nextWeek] ?? {}).some((m) => Object.keys(m).length > 0);
      const pairs = postseasonGames(next, Number(nextWeek));
      if (
        pairs &&
        !played &&
        next.matchups[nextWeek]?.length &&
        JSON.stringify(pairs) !== JSON.stringify(next.matchups[nextWeek])
      ) {
        next.matchups[nextWeek] = pairs;
        log(next, "score", `Week ${nextWeek} matchups were set again after the corrections.`, now);
      }
    }
    if (season.weeksDone.includes(Number(wk)) || Number(wk) < state.week - 2) delete edit().correcting![wk];
  }
  return s ?? state;
}

// --- Scores and standings ---------------------------------------------------

export function finalizeWeek(state: BetaState, week: number, scores: Record<string, number>, now: number): Result {
  const s = clone(state);
  const games = s.matchups[String(week)];
  if (!games?.length) return fail(`Week ${week} has no games set up.`);
  const clean: Record<string, number> = {};
  for (const m of Object.keys(s.teams)) {
    if (knockedOut(s, m)) continue;
    const v = scores[m];
    if (typeof v !== "number" || !Number.isFinite(v)) return fail(`Missing a score for ${m}.`);
    clean[m] = round2(v);
  }
  s.scores[String(week)] = clean;
  // Keep the lineups as they stood, with whatever player points were locked in, unless the week already has a box score.
  if (!s.boxes?.[String(week)]) (s.boxes ??= {})[String(week)] = boxScores(s, s.frozen?.[String(week)] ?? {}, null);
  s.week = Math.max(s.week, s.ss ? Math.min(week + 1, LAST_ROUND) : week + 1);
  if (s.ss && week === LAST_ROUND) s.ss.done = true;
  log(s, "score", s.ss ? `${weekName(s, week)} is final.` : `Week ${week} is final.`, now);
  return { ok: true, state: s };
}

/** Commissioner: set a week's games (for example the playoff and Toilet Bowl rounds). */
export function setMatchups(state: BetaState, week: number, games: unknown, now: number): Result {
  const s = clone(state);
  if (!Number.isInteger(week) || week < 1 || week > 30 || !Array.isArray(games))
    return fail("Pick a week and its games.");
  const clean: Game[] = [];
  const used = new Set<string>();
  for (const g of games) {
    const [a, b, bracket, place] = g as Game;
    if (!s.teams[a] || !s.teams[b] || a === b || used.has(a) || used.has(b))
      return fail("Each manager can play once a week.");
    used.add(a);
    used.add(b);
    const post = bracket === "playoffs" || bracket === "toiletbowl";
    clean.push(
      !post
        ? [a, b]
        : typeof place === "number" && [3, 5, 7, 9].includes(place)
          ? [a, b, bracket, place]
          : [a, b, bracket],
    );
  }
  s.matchups[String(week)] = clean;
  log(s, "commish", `Commissioner set the Week ${week} games.`, now);
  return { ok: true, state: s };
}

/**
 * A round-robin schedule: every team plays every other team once in each cycle of n-1 weeks (the circle
 * method), and the cycle repeats from the start when the season is longer. `order` is the managers in the
 * order to schedule them (shuffle it for a random schedule). An odd count gives one team a bye each week.
 */
export function roundRobin(order: readonly string[], weeks: number): Game[][] {
  const teams: (string | null)[] = [...order];
  if (teams.length % 2) teams.push(null);
  const n = teams.length;
  const rounds: Game[][] = [];
  for (let r = 0; r < n - 1; r++) {
    const games: Game[] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = teams[i];
      const b = teams[n - 1 - i];
      // Swap home and away on alternate rounds so the fixed team isn't always listed first.
      if (a && b) games.push(r % 2 && i === 0 ? [b, a] : [a, b]);
    }
    rounds.push(games);
    // Keep the first team fixed and rotate the rest one place.
    teams.splice(1, 0, teams.pop()!);
  }
  return Array.from({ length: weeks }, (_, w) => rounds[w % rounds.length] ?? []);
}

/**
 * Commissioner: fill the regular season (through Week 14) with a round-robin schedule. Only weeks that are
 * still to come and have no games set get filled, unless `replace` is set, which redoes every regular-season
 * week from the current one on. Finished weeks are never touched.
 */
export function generateSchedule(state: BetaState, order: unknown, replace: boolean, now: number): Result {
  const s = clone(state);
  const managers = Object.keys(s.teams);
  if (
    !Array.isArray(order) ||
    order.length !== managers.length ||
    new Set(order).size !== order.length ||
    !order.every((m) => typeof m === "string" && s.teams[m])
  )
    return fail("The schedule needs every manager once.");
  if (s.week > REGULAR_SEASON_WEEKS)
    return fail("The regular season is over. The playoff and Toilet Bowl games set themselves up.");
  const rounds = roundRobin(order as string[], REGULAR_SEASON_WEEKS);
  const filled: number[] = [];
  for (let w = s.week; w <= REGULAR_SEASON_WEEKS; w++) {
    const key = String(w);
    if (s.scores[key] || (!replace && s.matchups[key]?.length)) continue;
    s.matchups[key] = rounds[w - 1];
    filled.push(w);
  }
  if (!filled.length)
    return fail(
      "Every week left in the regular season already has games. Choose to replace them to redo the schedule.",
    );
  const span = filled.length === 1 ? `Week ${filled[0]}` : `Weeks ${filled[0]}–${filled[filled.length - 1]}`;
  log(s, "commish", `Commissioner set the regular-season schedule for ${span}.`, now);
  return { ok: true, state: s };
}

export function adjustPoints(state: BetaState, adj: Omit<Adjustment, "at">, now: number): Result {
  const s = clone(state);
  if (!s.teams[adj.manager]) return fail("Unknown manager.");
  if (!Number.isFinite(adj.delta) || Math.abs(adj.delta) > 100) return fail("Adjust by a number between -100 and 100.");
  s.adjustments.push({ ...adj, delta: round2(adj.delta), note: adj.note.slice(0, 120), at: now });
  log(
    s,
    "commish",
    `Commissioner adjusted ${adj.manager}'s ${weekName(s, adj.week)} points by ${adj.delta > 0 ? "+" : ""}${round2(adj.delta)}${adj.note ? ` (${adj.note.slice(0, 120)})` : ""}.`,
    now,
  );
  return { ok: true, state: s };
}

export interface StandingRow {
  manager: string;
  w: number;
  l: number;
  t: number;
  /** Points from Week 1 to 17, byes included (the Most Points prize), with commissioner adjustments. */
  pf: number;
}

export const weekScore = (state: BetaState, week: number, manager: string): number | null => {
  const base = state.scores[String(week)]?.[manager];
  if (base === undefined) return null;
  return round2(
    base + state.adjustments.filter((a) => a.week === week && a.manager === manager).reduce((x, a) => x + a.delta, 0),
  );
};

export function standings(state: BetaState): StandingRow[] {
  const rows: Record<string, StandingRow> = {};
  /** Points from the regular season only, which break ties in the standings. */
  const early: Record<string, number> = {};
  for (const t of Object.values(state.teams)) {
    rows[t.manager] = { manager: t.manager, ...t.base, pf: 0 };
    early[t.manager] = 0;
  }
  // The Most Points prize counts every team's score from Week 1 through Week 17, byes included.
  for (const wk of Object.keys(state.scores)) {
    if (Number(wk) > 17 && !state.ss) continue;
    for (const m of Object.keys(rows)) {
      const points = weekScore(state, Number(wk), m) ?? 0;
      rows[m].pf = round2(rows[m].pf + points);
      if (Number(wk) <= REGULAR_SEASON_WEEKS) early[m] = round2(early[m] + points);
    }
  }
  for (const [wk, games] of Object.entries(state.matchups)) {
    const week = Number(wk);
    // Records are the regular season's. Playoff and Toilet Bowl games are in the brackets.
    if (week > REGULAR_SEASON_WEEKS && !state.ss) continue;
    for (const [a, b] of games) {
      const sa = weekScore(state, week, a);
      const sb = weekScore(state, week, b);
      if (sa === null || sb === null || !rows[a] || !rows[b]) continue;
      if (sa === sb) {
        rows[a].t++;
        rows[b].t++;
      } else {
        rows[sa > sb ? a : b].w++;
        rows[sa > sb ? b : a].l++;
      }
    }
  }
  // Second Season is a knockout: whoever is still in, then whoever lasted longest, then points.
  const lasted = (m: string) => state.ss?.gone?.[m] ?? LAST_ROUND + 1;
  if (state.ss)
    return Object.values(rows).sort((x, y) => lasted(y.manager) - lasted(x.manager) || y.pf - x.pf || y.w - x.w);
  // Ties go by points from the regular season, as the playoff seeds do, so the order doesn't move after Week 14.
  return Object.values(rows).sort((x, y) => y.w - x.w || x.l - y.l || early[y.manager] - early[x.manager]);
}

// --- Commissioner: rosters and undo ------------------------------------------

/**
 * Commissioner: sets one team's roster and lineup to exactly this list. Players taken off go on waivers;
 * players added can't be on another team. Game locks don't apply.
 */
export function editRoster(state: BetaState, manager: string, entries: unknown, now: number): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("Pick a manager.");
  if (knockedOut(s, manager)) return fail(`${manager} has been knocked out of Second Season.`);
  if (!Array.isArray(entries)) return fail("That roster isn't valid.");
  const rules = rulesOf(s);
  let roster: RosterEntry[] = [];
  const counts: Record<string, number> = {};
  for (const e of entries as { player?: unknown; slot?: unknown }[]) {
    const p = e?.player;
    const slot = e?.slot;
    if (!isPlayer(p) || typeof slot !== "string" || !rules.eligible[slot])
      return fail("A player on that roster isn't valid.");
    if (!rules.eligible[slot].includes(p.pos)) return fail(`${p.name} can't play ${slot}.`);
    if (roster.some((r) => r.id === p.id)) return fail(`${p.name} is on there twice.`);
    const owner = ownerOf(s, p.id);
    if (owner && owner !== manager) return fail(`${p.name} is on ${owner}'s team. Take him off there first.`);
    counts[slot] = (counts[slot] ?? 0) + 1;
    // Second Season finds everyone a spot below.
    if (!s.ss?.cut && counts[slot] > rules.slotLimits[slot]) return fail(`Too many players in ${slot}.`);
    roster.push({ ...asPlayer(p), slot });
  }
  if (s.ss?.cut) {
    const fit = fitLineup(s, roster);
    if (!fit)
      return fail(
        "Those players don't all fit: QB, RB, WR, TE, FLEX, K and DEF, plus up to 2 benched on a bye and 1 on IR.",
      );
    roster = fit;
  } else if (roster.filter((r) => r.slot !== "IR").length > rules.activeSize)
    return fail(`A team can have ${rules.activeSize} active players, plus one on IR.`);
  const added = roster.filter((r) => !team.roster.some((x) => x.id === r.id));
  const removed = team.roster.filter((r) => !roster.some((x) => x.id === r.id));
  team.roster = roster;
  for (const r of added) delete s.onWaivers[r.id];
  for (const r of removed) putOnWaivers(s, r, now);
  const names = (list: RosterEntry[]) => and(list.map((r) => r.name));
  const bits = [added.length ? `added ${names(added)}` : "", removed.length ? `dropped ${names(removed)}` : ""].filter(
    Boolean,
  );
  const entry = log(
    s,
    "commish",
    bits.length
      ? `Commissioner edited ${manager}'s roster: ${bits.join(" and ")}.`
      : `Commissioner set ${manager}'s lineup.`,
    now,
  );
  if (bits.length) entry.undo = diffMove(state.teams, s.teams);
  return { ok: true, state: s };
}

/**
 * Commissioner: puts one move back (an add, drop, waiver win, trade or roster edit): the players, FAAB
 * and picks return to where they were. Refused if a player or pick has moved again since.
 */
export function undoMove(
  state: BetaState,
  at: number,
  text: string,
  now: number,
  started: ReadonlySet<string> = NO_GAMES,
): Result {
  const s = clone(state);
  const entry = s.log.find((l) => l.at === at && l.text === text);
  const u = entry?.undo;
  if (!entry || !u || entry.undone) return fail("That move can't be undone.");
  const gone = u.players.flatMap((x) => [x.from, x.to]).find((m) => m && knockedOut(s, m));
  if (gone) return fail(`${gone} has been knocked out of Second Season since, so this can't be undone.`);
  for (const x of u.players)
    if (ownerOf(s, x.player.id) !== x.to)
      return fail(`${x.player.name} has moved again since, so this can't be undone.`);
  for (const x of u.picks)
    if (!s.teams[x.to]?.picks.includes(x.pick))
      return fail(`${x.pick} has moved again since, so this can't be undone.`);
  for (const [m, d] of Object.entries(u.faab))
    if (!s.teams[m] || s.teams[m].faab - d < 0) return fail(`${m} has already spent that FAAB.`);

  for (const x of u.players) if (x.to) removeFrom(s.teams[x.to], x.player.id);
  for (const x of u.players) {
    if (!x.from) continue;
    const team = s.teams[x.from];
    if (!team) return fail(`${x.from} isn't in the league.`);
    delete s.onWaivers[x.player.id];
    // Back to his old spot if it's open. A player whose game has started can't go back into a starting spot.
    const open =
      slotCount(team, x.slot) < rulesOf(s).slotLimits[x.slot] && !(isStarter(x) && started.has(x.player.team));
    team.roster.push({ ...x.player, slot: open ? x.slot : "BN" });
  }
  for (const m of new Set(u.players.map((x) => x.from))) {
    if (!m) continue;
    if (s.ss?.cut) {
      const fit = fitLineup(s, s.teams[m].roster);
      if (!fit) return fail(`${m} wouldn't have a spot for everyone. Open one first.`);
      s.teams[m].roster = fit;
    } else if (activeCount(s.teams[m]) > rulesOf(s).activeSize)
      return fail(`${m} would have more than ${rulesOf(s).activeSize} active players. Open a spot first.`);
  }
  for (const x of u.picks) {
    s.teams[x.to].picks = s.teams[x.to].picks.filter((p) => p !== x.pick);
    s.teams[x.from].picks.push(x.pick);
  }
  for (const [m, d] of Object.entries(u.faab)) s.teams[m].faab -= d;
  entry.undone = true;
  const trade = s.trades.find((t) => t.status === "completed" && t.resolvedAt === at);
  if (trade && text.startsWith("Trade done")) {
    trade.status = "cancelled";
    trade.reason = "Undone by the commissioner.";
    trade.resolvedAt = now;
  }
  log(s, "commish", `Commissioner undid a move: ${text}`, now);
  return { ok: true, state: s };
}

// --- Next season -------------------------------------------------------------

/** Commissioner: opens or closes keeper picks and sets how many players each team can keep. */
export function setKeeperRules(state: BetaState, open: boolean, limit: number, now: number): Result {
  if (!Number.isInteger(limit) || limit < 0 || limit > ACTIVE_SIZE)
    return fail(`Pick a number of keepers from 0 to ${ACTIVE_SIZE}.`);
  const s = clone(state);
  const picks = s.keepers?.picks ?? {};
  s.keepers = {
    open,
    limit,
    picks: Object.fromEntries(Object.entries(picks).map(([m, ids]) => [m, ids.slice(0, limit)])),
  };
  log(
    s,
    "commish",
    open ? `Commissioner opened keeper picks: up to ${limit} per team.` : "Commissioner closed keeper picks.",
    now,
  );
  return { ok: true, state: s };
}

/** A manager picks who to keep for next season. */
export function setKeepers(state: BetaState, manager: string, ids: unknown): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("You don't have a team in the beta.");
  if (!s.keepers?.open) return fail("Keeper picks aren't open right now.");
  if (!Array.isArray(ids) || ids.some((x) => typeof x !== "string" || !team.roster.some((r) => r.id === x)))
    return fail("You can only keep players on your own team.");
  const unique = [...new Set(ids as string[])];
  if (unique.length > s.keepers.limit) return fail(`You can keep up to ${s.keepers.limit}.`);
  s.keepers.picks[manager] = unique;
  return { ok: true, state: s };
}

/**
 * Commissioner: files this season away and starts the next one. Each team keeps its keepers (on the
 * bench), its FAAB goes back to $100 and its record to 0-0, and waiver priority runs from the worst team
 * to the best. The league drafts in person, so drafted players go in with the roster editor.
 */
export function startNextSeason(state: BetaState, now: number): Result {
  if (!state.scores[String(LAST_WEEK)])
    return fail(`The season isn't over yet. This opens once Week ${LAST_WEEK} is final.`);
  const s = clone(state);
  const final = standings(state);
  const kept = (m: string) =>
    (state.keepers?.picks[m] ?? []).filter((id) => state.teams[m].roster.some((r) => r.id === id));
  const done: SeasonArchive = {
    season: state.season,
    standings: final,
    scores: state.scores,
    matchups: state.matchups,
    keepers: Object.fromEntries(Object.keys(state.teams).map((m) => [m, kept(m)])),
  };
  const season = state.season + 1;
  s.archive = [...(state.archive ?? []), done];
  s.draft = { year: season, picks: Object.fromEntries(Object.values(state.teams).map((t) => [t.manager, t.picks])) };
  for (const t of Object.values(s.teams)) {
    const keep = new Set(kept(t.manager));
    t.roster = t.roster.filter((r) => keep.has(r.id)).map((r) => ({ ...r, slot: "BN" }));
    t.faab = FAAB_BUDGET;
    t.base = { w: 0, l: 0, t: 0 };
    t.picks = Array.from({ length: 5 }, (_, i) => `${season + 1} R${i + 1} (${t.manager})`);
  }
  s.season = season;
  s.week = 1;
  s.waiverPriority = final.map((r) => r.manager).reverse();
  s.onWaivers = {};
  delete s.weekly;
  s.claims = [];
  s.block = {};
  s.trades = [];
  s.matchups = {};
  s.scores = {};
  s.frozen = {};
  s.correcting = {};
  s.boxes = {};
  s.notices = [];
  s.adjustments = [];
  s.keepers = { open: false, limit: state.keepers?.limit ?? 0, picks: {} };
  s.log = [];
  log(s, "commish", `The ${season} season is set up. Each team starts with its keepers.`, now);
  return { ok: true, state: s };
}

// --- Starting the beta ------------------------------------------------------

export function newState(seed: BetaSeed, managers: string[], draftYear: number, now: number): BetaState | string {
  if (!seed?.teams || typeof seed.week !== "number") return "That seed isn't valid.";
  const teams: Record<string, BetaTeam> = {};
  for (const m of managers) {
    const t = seed.teams[m];
    if (!t || !Array.isArray(t.roster)) return `The seed has no roster for ${m}.`;
    const roster: RosterEntry[] = [];
    for (const r of t.roster) {
      if (!isPlayer(r) || typeof r.slot !== "string" || !ELIGIBLE[r.slot]) return `A player on ${m} isn't valid.`;
      roster.push({ ...asPlayer(r), slot: r.slot });
    }
    const w = t.record?.w ?? 0;
    const l = t.record?.l ?? 0;
    const tie = t.record?.t ?? 0;
    teams[m] = {
      manager: m,
      faab: Number.isInteger(t.faab) ? t.faab : 0,
      roster,
      picks: Array.from({ length: 5 }, (_, i) => `${draftYear} R${i + 1} (${m})`),
      base: { w, l, t: tie },
    };
  }
  return {
    season: seed.season,
    week: seed.week,
    settings: { tradeReviewHours: 48, tradeDeadline: null, lineupsLocked: false },
    teams,
    onWaivers: {},
    claims: [],
    waiverPriority: [...managers].sort((a, b) => teams[a].base.w - teams[b].base.w),
    trades: [],
    matchups: seed.matchups ?? {},
    scores: {},
    adjustments: [],
    log: [
      {
        at: now,
        kind: "commish",
        text: "The beta started from the league's Yahoo rosters. Nothing here changes Yahoo.",
      },
    ],
  };
}

/**
 * The commissioner puts every roster and FAAB balance back to Yahoo's (the seed: the league site's own
 * copy of the Yahoo rosters and of src/content/faab.ts). Records, scores, schedule, picks and the log
 * stay. Anything that would move players around afterwards goes: players on waivers, waiver claims, the
 * trade block and open trades.
 */
export function resetRosters(state: BetaState, seed: BetaSeed, now: number): Result {
  if (!seed?.teams) return fail("That seed isn't valid.");
  const s = clone(state);
  for (const m of Object.keys(s.teams)) {
    const t = seed.teams[m];
    if (!t || !Array.isArray(t.roster)) return fail(`The seed has no roster for ${m}.`);
    if (!Number.isInteger(t.faab) || t.faab < 0) return fail(`The seed has no FAAB for ${m}.`);
    const roster: RosterEntry[] = [];
    for (const r of t.roster) {
      if (!isPlayer(r) || typeof r.slot !== "string" || !ELIGIBLE[r.slot]) return fail(`A player on ${m} isn't valid.`);
      roster.push({ ...asPlayer(r), slot: r.slot });
    }
    s.teams[m].roster = roster;
    // The beta's FAAB is the league site's (Yahoo's): claims won here don't carry past a reset.
    s.teams[m].faab = t.faab;
  }
  s.onWaivers = {};
  s.claims = [];
  s.block = {};
  // Moves from before the reset can't be undone onto the new rosters.
  for (const l of s.log) delete l.undo;
  for (const t of s.trades)
    if (t.status === "proposed" || t.status === "review") {
      t.status = "cancelled";
      t.reason = "The commissioner reset the rosters.";
      t.resolvedAt = now;
    }
  log(
    s,
    "commish",
    `Commissioner reset every roster and FAAB balance to Yahoo's (Week ${seed.week}). Waivers, claims and open trades were cleared.`,
    now,
  );
  return { ok: true, state: s };
}

/**
 * What one manager gets to see. Waiver claims are private until they settle: nobody else is told that a
 * player has a claim on him, not even the commissioner. (Claims used to be logged, so old lines are left out.)
 */
export function viewFor(state: BetaState, manager: string): BetaState {
  return {
    ...state,
    claims: state.claims.filter((c) => c.manager === manager),
    // Your own waiver report only.
    waiverRuns: state.waiverRuns?.[manager] ? { [manager]: state.waiverRuns[manager] } : undefined,
    log: state.log.filter((l) => l.kind !== "claim"),
    // A trade's thread is between its teams (the commissioner included only when in it).
    trades: state.trades.map((t) =>
      partiesOf(t).includes(manager) || (!t.messages && !t.note) ? t : { ...t, note: "", messages: [] },
    ),
  };
}
