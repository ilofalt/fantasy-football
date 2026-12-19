import { playerKey, type LivePoints } from "../live/types";
import { seedTeams, type SeededTeam } from "../playoffs/seed";
import {
  type Adjustment,
  type BetaPlayer,
  type BoxEntry,
  type BetaSeed,
  type BetaState,
  type BetaTeam,
  type BetaTrade,
  type Claim,
  type Game,
  type LogEntry,
  type RosterEntry,
  type TradeAssets,
  ELIGIBLE,
  MAX_LOG,
  POSITIONS,
  REGULAR_SEASON_WEEKS,
  ROSTER_SIZE,
  SLOT_LIMITS,
  TRADE_EXPIRY_MS,
  WAIVER_PERIOD_MS,
} from "./types";

// The league's rules as pure functions over BetaState. The Lambda runs these
// against the stored state; the page imports the same helpers to show who can
// do what. Nothing here talks to Yahoo.


export type Result = { ok: true; state: BetaState } | { ok: false; error: string };

const fail = (error: string): Result => ({ ok: false, error });
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const round2 = (n: number) => Math.round(n * 100) / 100;

function log(state: BetaState, kind: LogEntry["kind"], text: string, at: number) {
  state.log.unshift({ at, kind, text });
  if (state.log.length > MAX_LOG) state.log.length = MAX_LOG;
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

const asPlayer = (p: BetaPlayer): BetaPlayer => ({ id: p.id, name: p.name, pos: p.pos, team: p.team });

function slotCount(team: BetaTeam, slot: string, except?: string) {
  return team.roster.filter((r) => r.slot === slot && r.id !== except).length;
}

const STARTER_KINDS = ["QB", "RB", "WR", "TE", "W/R/T", "K", "DEF"];

/**
 * New players land on the bench (or IR if asked), like Yahoo; the manager moves them up. A player
 * whose game has started (`parkOnly`) can only go to the bench or IR, never into a starting spot.
 */
function openSlot(team: BetaTeam, player: BetaPlayer, opts: { ir?: boolean; parkOnly?: boolean }): string | null {
  const order = opts.ir ? ["IR"] : opts.parkOnly ? ["BN"] : ["BN", ...STARTER_KINDS];
  for (const slot of order) {
    if (!ELIGIBLE[slot].includes(player.pos)) continue;
    if (slotCount(team, slot) < SLOT_LIMITS[slot]) return slot;
  }
  return null;
}

function put(team: BetaTeam, player: BetaPlayer, opts: { ir?: boolean; parkOnly?: boolean } = {}): boolean {
  const slot = openSlot(team, player, opts);
  if (!slot) return false;
  team.roster.push({ ...asPlayer(player), slot });
  return true;
}

/** Yahoo processes waivers overnight at a set time, 3:00 AM Eastern. */
const PROCESS_HOUR_ET = 3;

function etParts(ms: number) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    hourCycle: "h23",
    weekday: "short",
  });
  const o: Record<string, string> = {};
  for (const x of f.formatToParts(new Date(ms))) o[x.type] = x.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour, wd: o.weekday };
}

/**
 * When a player dropped at `now` clears waivers: 3:00 AM Eastern, 2 days later. A player dropped on
 * Sunday (game time through Tuesday, per the league rules) clears Wednesday at 3:00 AM.
 */
export function waiverClearTime(now: number): number {
  const t = etParts(now);
  const days = WAIVER_PERIOD_MS / 86_400_000 + (t.wd === "Sun" ? 1 : 0);
  // 3:00 AM Eastern is 07:00 or 08:00 UTC depending on daylight saving: try both.
  for (const utcHour of [PROCESS_HOUR_ET + 5, PROCESS_HOUR_ET + 4]) {
    const guess = Date.UTC(t.y, t.m - 1, t.d + days, utcHour);
    if (etParts(guess).h === PROCESS_HOUR_ET) return guess;
  }
  return now + WAIVER_PERIOD_MS;
}

function putOnWaivers(state: BetaState, player: BetaPlayer, now: number) {
  state.onWaivers[player.id] = { player: asPlayer(player), until: waiverClearTime(now) };
}

function removeFrom(team: BetaTeam, id: string): RosterEntry | null {
  const i = team.roster.findIndex((r) => r.id === id);
  return i < 0 ? null : team.roster.splice(i, 1)[0];
}

/** Players still on waivers (their period hasn't ended). */
export const isOnWaivers = (state: BetaState, id: string, now: number) => {
  const w = state.onWaivers[id];
  return !!w && w.until > now;
};

// --- Lineup -----------------------------------------------------------------

// Lineups lock player by player at kickoff: once a player's NFL game has started this week, he stays
// in the slot he had and can't be dropped until the next week. `started` is the set of NFL team
// abbreviations whose game has kicked off (the Lambda gets it from ESPN).
const NO_GAMES: ReadonlySet<string> = new Set();
const lockedMsg = (p: BetaPlayer) => `${p.name}'s game has started, so he's locked where he is until next week.`;

/** NFL teams whose game this week has kicked off, from the live-points file (if it's for this week). */
export function startedFromLive(state: BetaState, live: LivePoints | null | undefined): Set<string> {
  const out = new Set<string>();
  if (!live || live.seasonType !== 2 || live.week !== state.week || live.season !== state.season) return out;
  for (const [team, g] of Object.entries(live.games)) if (g.state !== "pre") out.add(team);
  return out;
}

const union = (a: ReadonlySet<string>, b: ReadonlySet<string>) => new Set([...a, ...b]);

/** Whether the injury report lists him as Out or on Injured Reserve. Only those players can go on IR. */
export type IsOut = (p: BetaPlayer) => boolean;

/** The injury report's statuses that make a player IR-eligible: Out and Injured Reserve. */
export const isOutStatus = (status: string | undefined | null) => /^(out|injured reserve)$/i.test((status ?? "").trim());

const irMsg = (p: BetaPlayer) => `Only players listed as Out or on injured reserve can go on IR, and ${p.name} isn't.`;

export function setLineup(
  state: BetaState,
  manager: string,
  slots: { id: string; slot: string }[],
  now: number,
  started: ReadonlySet<string> = NO_GAMES,
  isOut?: IsOut
): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("You don't have a team in the beta.");
  if (s.settings.lineupsLocked) return fail("Lineups are locked right now.");
  if (!Array.isArray(slots) || slots.length !== team.roster.length) return fail("That lineup doesn't match your roster.");
  const counts: Record<string, number> = {};
  const seen = new Set<string>();
  for (const a of slots) {
    const entry = team.roster.find((r) => r.id === a?.id);
    if (!entry || seen.has(entry.id)) return fail("That lineup doesn't match your roster.");
    seen.add(entry.id);
    if (typeof a.slot !== "string" || !ELIGIBLE[a.slot]) return fail("Unknown lineup slot.");
    if (!ELIGIBLE[a.slot].includes(entry.pos)) return fail(`${entry.name} can't play ${a.slot}.`);
    if (a.slot !== entry.slot && started.has(entry.team)) return fail(lockedMsg(entry));
    // Moving someone onto IR needs him listed as Out or on injured reserve. Anyone already there can stay.
    if (a.slot === "IR" && entry.slot !== "IR" && isOut && !isOut(entry)) return fail(irMsg(entry));
    counts[a.slot] = (counts[a.slot] ?? 0) + 1;
    if (counts[a.slot] > SLOT_LIMITS[a.slot]) return fail(`Too many players in ${a.slot}.`);
  }
  for (const a of slots) team.roster.find((r) => r.id === a.id)!.slot = a.slot;
  log(s, "lineup", `${manager} set a lineup.`, now);
  return { ok: true, state: s };
}

// --- Adds, drops and waivers ------------------------------------------------

export function dropPlayer(state: BetaState, manager: string, playerId: string, now: number, started: ReadonlySet<string> = NO_GAMES): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("You don't have a team in the beta.");
  const locked = team.roster.find((r) => r.id === playerId && started.has(r.team));
  if (locked) return fail(lockedMsg(locked));
  const dropped = removeFrom(team, playerId);
  if (!dropped) return fail("That player isn't on your team.");
  putOnWaivers(s, dropped, now);
  log(s, "drop", `${manager} dropped ${dropped.name} (${dropped.pos} · ${dropped.team}). He's on waivers for 2 days.`, now);
  return { ok: true, state: s };
}

export interface AddInput {
  player: BetaPlayer;
  dropId?: string | null;
  bid?: number;
  toIr?: boolean;
}

/**
 * Adds a free agent right away, or enters a waiver claim if he's on waivers.
 * Dropped players go on waivers for 2 days (the league's rule).
 */
export function addPlayer(
  state: BetaState,
  manager: string,
  input: AddInput,
  now: number,
  claimId: string,
  started: ReadonlySet<string> = NO_GAMES,
  isOut?: IsOut
): Result {
  const s = clone(state);
  const team = s.teams[manager];
  if (!team) return fail("You don't have a team in the beta.");
  if (!isPlayer(input.player)) return fail("Pick a player.");
  const player = asPlayer(input.player);
  const dropId = input.dropId || null;
  const toIr = !!input.toIr;
  if (toIr && isOut && !isOut(player)) return fail(irMsg(player));
  if (ownerOf(s, player.id)) return fail(`${player.name} is already on a team.`);
  if (dropId && !team.roster.some((r) => r.id === dropId)) return fail("The player you're dropping isn't on your team.");
  const lockedDrop = team.roster.find((r) => r.id === dropId && started.has(r.team));
  if (lockedDrop && !isOnWaivers(s, player.id, now)) return fail(lockedMsg(lockedDrop));

  const waiver = s.onWaivers[player.id];
  if (waiver && waiver.until > now) {
    const bid = input.bid ?? 0;
    if (!Number.isInteger(bid) || bid < 0 || bid > team.faab) return fail(`Bid a whole number from $0 to $${team.faab}.`);
    if (!toIr && team.roster.length >= ROSTER_SIZE && !dropId) return fail("Your roster is full. Pick a player to drop if this claim wins.");
    const old = s.claims.find((c) => c.manager === manager && c.player.id === player.id);
    s.claims = s.claims.filter((c) => !(c.manager === manager && c.player.id === player.id));
    const next = Math.max(-1, ...s.claims.filter((c) => c.manager === manager).map((c) => c.priority ?? 0)) + 1;
    s.claims.push({ id: claimId, manager, player, bid, dropId, toIr, createdAt: now, priority: old?.priority ?? next });
    log(s, "claim", `${manager} put in a waiver claim for ${player.name}.`, now);
    return { ok: true, state: s };
  }

  // Free agent: immediate, unless his game has started (then he's locked until next week).
  if (started.has(player.team)) return fail(`${player.name}'s game has started, so he can't be added until next week.`);
  delete s.onWaivers[player.id];
  let dropped: RosterEntry | null = null;
  if (team.roster.length >= ROSTER_SIZE) {
    if (!dropId) return fail("Your roster is full. Pick a player to drop.");
    dropped = removeFrom(team, dropId);
  } else if (dropId) {
    dropped = removeFrom(team, dropId);
  }
  if (!put(team, player, { ir: toIr })) {
    return fail(toIr ? "Your IR spot is taken." : "No open roster spot for him. Drop someone first.");
  }
  if (dropped) putOnWaivers(s, dropped, now);
  log(
    s,
    "add",
    `${manager} added ${player.name} (${player.pos} · ${player.team})${dropped ? ` and dropped ${dropped.name}` : ""}.`,
    now
  );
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
  if (!Array.isArray(ids) || ids.some((x) => typeof x !== "string" || !team.roster.some((r) => r.id === x))) return fail("You can only shop players on your own team.");
  (s.block ??= {})[manager] = [...new Set(ids as string[])];
  return { ok: true, state: s };
}

/** Put a manager's own claims in the order they choose: the first is settled before the second, and so on. */
export function reorderClaims(state: BetaState, manager: string, ids: unknown): Result {
  const s = clone(state);
  const mine = s.claims.filter((c) => c.manager === manager);
  if (!Array.isArray(ids) || ids.length !== mine.length || !mine.every((c) => ids.includes(c.id))) return fail("Those aren't your claims.");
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

/**
 * Settles every waiver that has reached its processing time (or all of them, with `force`), the way
 * Yahoo does: all claims are ranked together, highest FAAB bid first. Ties go to whoever is first on
 * the rolling list, and a winner drops to the back of it before the next claim is looked at. A claim
 * that can't be filled (not enough FAAB, no roster spot, drop player gone) is skipped and that team's
 * next claim is tried. Players nobody claims become free agents.
 */
export function processWaivers(state: BetaState, now: number, force = false, started: ReadonlySet<string> = NO_GAMES): BetaState {
  const due = Object.values(state.onWaivers)
    .filter((w) => force || w.until <= now)
    .sort((a, b) => a.until - b.until);
  if (!due.length) return state;
  const s = clone(state);
  const dueIds = new Set(due.map((w) => w.player.id));
  const total: Record<string, number> = {};
  let queue = s.claims.filter((c) => dueIds.has(c.player.id));
  for (const c of queue) total[c.player.id] = (total[c.player.id] ?? 0) + 1;
  const won = new Set<string>();

  while (queue.length) {
    // A team's claims go in the order it set: its first one has to be settled before its next is looked at.
    const first = new Map<string, number>();
    for (const x of queue) first.set(x.manager, Math.min(first.get(x.manager) ?? Infinity, x.priority ?? x.createdAt));
    const c = claimOrder(s, queue.filter((x) => (x.priority ?? x.createdAt) === first.get(x.manager)))[0];
    queue = queue.filter((x) => x.id !== c.id);
    const player = c.player;
    const team = s.teams[c.manager];
    if (!team || ownerOf(s, player.id)) continue;
    if (c.bid > team.faab) {
      log(s, "waiver", `${c.manager}'s claim for ${player.name} failed: not enough FAAB.`, now);
      continue;
    }
    const lockedDrop = c.dropId ? team.roster.find((r) => r.id === c.dropId && started.has(r.team)) : undefined;
    if (lockedDrop) {
      log(s, "waiver", `${c.manager}'s claim for ${player.name} failed: ${lockedDrop.name}'s game has started, so he can't be dropped.`, now);
      continue;
    }
    let dropped: RosterEntry | null = null;
    if (!c.toIr && team.roster.length >= ROSTER_SIZE) {
      if (!c.dropId || !team.roster.some((r) => r.id === c.dropId)) {
        log(s, "waiver", `${c.manager}'s claim for ${player.name} failed: no roster spot.`, now);
        continue;
      }
      dropped = removeFrom(team, c.dropId);
    } else if (c.dropId && team.roster.some((r) => r.id === c.dropId) && team.roster.length >= ROSTER_SIZE) {
      dropped = removeFrom(team, c.dropId);
    }
    if (!put(team, player, { ir: c.toIr, parkOnly: started.has(player.team) })) {
      if (dropped) team.roster.push(dropped);
      log(s, "waiver", `${c.manager}'s claim for ${player.name} failed: no open spot.`, now);
      continue;
    }
    team.faab -= c.bid;
    if (dropped) putOnWaivers(s, dropped, now);
    s.waiverPriority = [...s.waiverPriority.filter((m) => m !== c.manager), c.manager];
    won.add(player.id);
    const n = total[player.id] ?? 1;
    log(
      s,
      "waiver",
      `${c.manager} won ${player.name} (${player.pos} · ${player.team}) for $${c.bid}${dropped ? `, dropping ${dropped.name}` : ""}. ${n} claim${n === 1 ? "" : "s"}.`,
      now
    );
    // Everyone else's claim on him lost.
    queue = queue.filter((x) => x.player.id !== player.id);
  }

  for (const { player } of due) {
    if (!won.has(player.id) && !ownerOf(s, player.id)) log(s, "waiver", `${player.name} cleared waivers and is a free agent.`, now);
    delete s.onWaivers[player.id];
  }
  s.claims = s.claims.filter((c) => !dueIds.has(c.player.id));
  return s;
}

// --- Trades -----------------------------------------------------------------

export interface ProposeInput {
  to: string;
  give: Partial<TradeAssets>;
  get: Partial<TradeAssets>;
  fromDrops?: string[];
  note?: string;
}

const cleanAssets = (a: Partial<TradeAssets> | undefined): TradeAssets => ({
  players: Array.isArray(a?.players) ? a.players.filter((x) => typeof x === "string") : [],
  picks: Array.isArray(a?.picks) ? a.picks.filter((x) => typeof x === "string") : [],
  faab: Number.isInteger(a?.faab) ? (a!.faab as number) : 0,
});

function assetsProblem(state: BetaState, manager: string, a: TradeAssets): string | null {
  const team = state.teams[manager];
  if (a.faab < 0 || a.faab > team.faab) return `${manager} doesn't have $${a.faab} FAAB.`;
  for (const id of a.players) if (!team.roster.some((r) => r.id === id)) return `${manager} no longer has every player in this trade.`;
  for (const p of a.picks) if (!team.picks.includes(p)) return `${manager} no longer owns ${p}.`;
  return null;
}

export function proposeTrade(state: BetaState, manager: string, input: ProposeInput, now: number, id: string): Result {
  const s = clone(state);
  if (!s.teams[manager] || !s.teams[input.to] || manager === input.to) return fail("Pick another manager to trade with.");
  const give = cleanAssets(input.give);
  const get = cleanAssets(input.get);
  const total = (a: TradeAssets) => a.players.length + a.picks.length + (a.faab > 0 ? 1 : 0);
  if (!total(give) && !total(get)) return fail("Add something to the trade.");
  const problem = assetsProblem(s, manager, give) ?? assetsProblem(s, input.to, get);
  if (problem) return fail(problem);
  const fromDrops = Array.isArray(input.fromDrops) ? input.fromDrops.filter((x) => typeof x === "string") : [];
  if (fromDrops.some((id) => !s.teams[manager].roster.some((r) => r.id === id) || give.players.includes(id)))
    return fail("You can only drop players who are on your own team.");
  const names: Record<string, string> = {};
  for (const m of [manager, input.to]) for (const r of s.teams[m].roster) names[r.id] = r.name;
  s.trades.unshift({
    id,
    from: manager,
    to: input.to,
    give,
    get,
    fromDrops,
    toDrops: [],
    note: typeof input.note === "string" ? input.note.slice(0, 280) : "",
    status: "proposed",
    createdAt: now,
    names,
  });
  log(s, "trade", `${manager} proposed a trade to ${input.to}.`, now);
  return { ok: true, state: s };
}

function describe(t: BetaTrade, a: TradeAssets) {
  const bits = [
    ...a.players.map((id) => t.names[id] ?? id.split("|")[0]),
    ...a.picks,
    ...(a.faab ? [`$${a.faab} FAAB`] : []),
  ];
  return bits.join(", ") || "nothing";
}

/** The first player in a trade (traded or dropped) whose game has started, if any. */
function lockedInTrade(s: BetaState, t: BetaTrade, started: ReadonlySet<string>): RosterEntry | null {
  if (!started.size) return null;
  const ids = [...t.give.players, ...t.get.players, ...t.fromDrops, ...t.toDrops];
  for (const m of [t.from, t.to]) for (const r of s.teams[m]?.roster ?? []) if (ids.includes(r.id) && started.has(r.team)) return r;
  return null;
}

function executeTrade(s: BetaState, t: BetaTrade, now: number): string | null {
  const a = s.teams[t.from];
  const b = s.teams[t.to];
  const problem = assetsProblem(s, t.from, t.give) ?? assetsProblem(s, t.to, t.get);
  if (problem) return problem;
  const dropsOk = (team: BetaTeam, drops: string[]) => drops.every((id) => team.roster.some((r) => r.id === id) && !t.give.players.includes(id) && !t.get.players.includes(id));
  if (!dropsOk(a, t.fromDrops) || !dropsOk(b, t.toDrops)) return "A player dropped for this trade isn't available.";
  const size = (team: BetaTeam, out: TradeAssets, inn: TradeAssets, drops: string[]) =>
    team.roster.length - out.players.length - drops.length + inn.players.length;
  if (size(a, t.give, t.get, t.fromDrops) > ROSTER_SIZE) return `${t.from}'s roster would be over ${ROSTER_SIZE}.`;
  if (size(b, t.get, t.give, t.toDrops) > ROSTER_SIZE) return `${t.to}'s roster would be over ${ROSTER_SIZE}.`;

  const moved: Record<string, BetaPlayer[]> = { [t.from]: [], [t.to]: [] };
  for (const id of t.give.players) moved[t.to].push(removeFrom(a, id)!);
  for (const id of t.get.players) moved[t.from].push(removeFrom(b, id)!);
  for (const [team, drops] of [[a, t.fromDrops], [b, t.toDrops]] as const) {
    for (const id of drops) {
      const d = removeFrom(team, id);
      if (d) putOnWaivers(s, d, now);
    }
  }
  for (const p of moved[t.to]) if (!put(b, p, {})) return `No spot for ${p.name} on ${t.to}.`;
  for (const p of moved[t.from]) if (!put(a, p, {})) return `No spot for ${p.name} on ${t.from}.`;
  a.picks = [...a.picks.filter((p) => !t.give.picks.includes(p)), ...t.get.picks];
  b.picks = [...b.picks.filter((p) => !t.get.picks.includes(p)), ...t.give.picks];
  a.faab += t.get.faab - t.give.faab;
  b.faab += t.give.faab - t.get.faab;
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
    log(s, "trade", `The ${t.from}–${t.to} trade fell through: ${error}`, now);
  } else {
    t.status = "completed";
    log(s, "trade", `Trade done: ${t.from} sent ${describe(t, t.give)} to ${t.to} for ${describe(t, t.get)}.`, now);
  }
  t.resolvedAt = now;
}

/** The receiving manager answers a proposal (or the sender takes it back). */
export function respondTrade(
  state: BetaState,
  manager: string,
  id: string,
  action: "accept" | "reject" | "cancel",
  opts: { drops?: string[] },
  now: number,
  started: ReadonlySet<string> = NO_GAMES
): Result {
  const s = clone(state);
  const t = s.trades.find((x) => x.id === id);
  if (!t || t.status !== "proposed") return fail("That trade isn't open anymore.");
  if (action === "cancel") {
    if (manager !== t.from) return fail("Only the sender can take it back.");
    t.status = "cancelled";
    t.resolvedAt = now;
    log(s, "trade", `${t.from} withdrew a trade offer to ${t.to}.`, now);
    return { ok: true, state: s };
  }
  if (manager !== t.to) return fail("Only the manager it was sent to can answer.");
  if (action === "reject") {
    t.status = "rejected";
    t.resolvedAt = now;
    log(s, "trade", `${t.to} turned down ${t.from}'s trade offer.`, now);
    return { ok: true, state: s };
  }
  t.toDrops = Array.isArray(opts.drops) ? opts.drops.filter((x) => typeof x === "string") : [];
  if (t.toDrops.some((id) => !s.teams[manager].roster.some((r) => r.id === id) || t.get.players.includes(id)))
    return fail("You can only drop players who are on your own team.");
  const problem = assetsProblem(s, t.from, t.give) ?? assetsProblem(s, t.to, t.get);
  if (problem) return fail(problem);
  if (s.settings.tradeReviewHours > 0) {
    t.status = "review";
    t.reviewUntil = now + s.settings.tradeReviewHours * 3_600_000;
    log(s, "trade", `${t.to} accepted ${t.from}'s trade. The commissioner has ${s.settings.tradeReviewHours} hours to reject it.`, now);
  } else {
    const locked = lockedInTrade(s, t, started);
    if (locked) return fail(`${lockedMsg(locked)} Accept the trade once his game week is over.`);
    finishTrade(s, t, now);
  }
  return { ok: true, state: s };
}

/** Commissioner: approve a trade in review now, or veto it. */
export function reviewTrade(
  state: BetaState,
  id: string,
  action: "approve" | "veto",
  now: number,
  started: ReadonlySet<string> = NO_GAMES
): Result {
  const s = clone(state);
  const t = s.trades.find((x) => x.id === id);
  if (!t || t.status !== "review") return fail("That trade isn't in review.");
  if (action === "veto") {
    t.status = "vetoed";
    t.resolvedAt = now;
    log(s, "trade", `The commissioner vetoed the ${t.from}–${t.to} trade.`, now);
  } else {
    const locked = lockedInTrade(s, t, started);
    if (locked) return fail(`${lockedMsg(locked)} The trade goes through on its own once his game week is over.`);
    finishTrade(s, t, now);
  }
  return { ok: true, state: s };
}

/** Runs trades whose review window ended and expires stale offers. */
export function processTrades(state: BetaState, now: number, started: ReadonlySet<string> = NO_GAMES): BetaState {
  const need = state.trades.some(
    (t) => (t.status === "review" && (t.reviewUntil ?? 0) <= now) || (t.status === "proposed" && now - t.createdAt > TRADE_EXPIRY_MS)
  );
  if (!need) return state;
  const s = clone(state);
  for (const t of s.trades) {
    // A trade that would move a locked player waits until his game week is over.
    if (t.status === "review" && (t.reviewUntil ?? 0) <= now) {
      if (!lockedInTrade(s, t, started)) finishTrade(s, t, now);
    }
    else if (t.status === "proposed" && now - t.createdAt > TRADE_EXPIRY_MS) {
      t.status = "cancelled";
      t.resolvedAt = now;
      t.reason = "Expired after 7 days.";
    }
  }
  return s;
}

/** Everything that happens on its own as time passes. */
export const advance = (state: BetaState, now: number, live?: LivePoints | null, started: ReadonlySet<string> = NO_GAMES) => {
  const locked = union(started, startedFromLive(state, live));
  return processTrades(processWaivers(autoScore(state, live ?? null, now), now, false, locked), now, locked);
};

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
function boxScores(state: BetaState, frozen: Record<string, Record<string, number>>, live: LivePoints | null): Record<string, BoxEntry[]> {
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
    standings(early).map((r) => ({ manager: r.manager, wins: r.w, losses: r.l, ties: r.t, pointsFor: r.pf, pointsAgainst: 0, streak: "" }))
  );
}

/**
 * The league's postseason pairings for a week (15-17), once the rounds before it are final. Playoffs: 3v6
 * and 4v5, then the 1 seed plays the lowest remaining seed, then the championship. Toilet Bowl: 7v10 and
 * 8v9, the losers play 11 and 12, then the two losers of that round meet. A tied game goes to the higher seed.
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
    const games = (state.matchups[String(wk)] ?? []).filter((g) => g[2] === bracket);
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
    ]);
  }
  if (week === 17) {
    const p = results(16, "playoffs");
    const t = results(16, "toiletbowl");
    if (!p || !t) return null;
    const final: (Game | null)[] = [
      p.length === 2 ? [p[0].win, p[1].win, "playoffs"] : null,
      t.length === 2 ? [t[0].lose, t[1].lose, "toiletbowl"] : null,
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
  if (!live || live.seasonType === 1 || live.week !== state.week || live.season !== state.season) return state;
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

  const frozen = ((s.frozen ??= {})[wk] ??= {});
  for (const t of Object.values(s.teams)) {
    const mine = (frozen[t.manager] ??= {});
    for (const r of t.roster) {
      if (r.slot === "BN" || r.slot === "IR" || mine[r.id] !== undefined) continue;
      if (live.games[r.team]?.state === "post") {
        mine[r.id] = round2(livePointsOf(live, r));
        changed = true;
      }
    }
  }

  const games = Object.values(live.games);
  const over = games.length > 0 && games.every((g) => g.state === "post");
  if (over && s.matchups[wk]?.length && !s.scores[wk]) {
    s.scores[wk] = Object.fromEntries(
      Object.values(s.teams).map((t) => [t.manager, round2(Object.values(frozen[t.manager] ?? {}).reduce((x, y) => x + y, 0))])
    );
    (s.boxes ??= {})[wk] = boxScores(s, frozen, live);
    s.week += 1;
    log(s, "score", `Week ${wk} is final.`, now);
    const next = postseasonGames(s, s.week);
    if (next && !s.matchups[String(s.week)]?.length) s.matchups[String(s.week)] = next;
    delete s.frozen![wk];
    changed = true;
  }
  return changed ? s : state;
}

// --- Scores and standings ---------------------------------------------------

export function finalizeWeek(state: BetaState, week: number, scores: Record<string, number>, now: number): Result {
  const s = clone(state);
  const games = s.matchups[String(week)];
  if (!games?.length) return fail(`Week ${week} has no games set up.`);
  const clean: Record<string, number> = {};
  for (const m of Object.keys(s.teams)) {
    const v = scores[m];
    if (typeof v !== "number" || !Number.isFinite(v)) return fail(`Missing a score for ${m}.`);
    clean[m] = round2(v);
  }
  s.scores[String(week)] = clean;
  // Keep the lineups as they stood, with whatever player points were locked in, unless the week already has a box score.
  if (!s.boxes?.[String(week)]) (s.boxes ??= {})[String(week)] = boxScores(s, s.frozen?.[String(week)] ?? {}, null);
  s.week = Math.max(s.week, week + 1);
  log(s, "score", `Week ${week} is final.`, now);
  return { ok: true, state: s };
}

/** Commissioner: set a week's games (for example the playoff and Toilet Bowl rounds). */
export function setMatchups(state: BetaState, week: number, games: unknown, now: number): Result {
  const s = clone(state);
  if (!Number.isInteger(week) || week < 1 || week > 30 || !Array.isArray(games)) return fail("Pick a week and its games.");
  const clean: Game[] = [];
  const used = new Set<string>();
  for (const g of games) {
    const [a, b, bracket] = g as Game;
    if (!s.teams[a] || !s.teams[b] || a === b || used.has(a) || used.has(b)) return fail("Each manager can play once a week.");
    used.add(a);
    used.add(b);
    clean.push(bracket === "playoffs" || bracket === "toiletbowl" ? [a, b, bracket] : [a, b]);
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
  if (!Array.isArray(order) || order.length !== managers.length || new Set(order).size !== order.length || !order.every((m) => typeof m === "string" && s.teams[m]))
    return fail("The schedule needs every manager once.");
  if (s.week > REGULAR_SEASON_WEEKS) return fail("The regular season is over. The playoff and Toilet Bowl games set themselves up.");
  const rounds = roundRobin(order as string[], REGULAR_SEASON_WEEKS);
  const filled: number[] = [];
  for (let w = s.week; w <= REGULAR_SEASON_WEEKS; w++) {
    const key = String(w);
    if (s.scores[key] || (!replace && s.matchups[key]?.length)) continue;
    s.matchups[key] = rounds[w - 1];
    filled.push(w);
  }
  if (!filled.length) return fail("Every week left in the regular season already has games. Choose to replace them to redo the schedule.");
  const span = filled.length === 1 ? `Week ${filled[0]}` : `Weeks ${filled[0]}–${filled[filled.length - 1]}`;
  log(s, "commish", `Commissioner set the regular-season schedule for ${span}.`, now);
  return { ok: true, state: s };
}

export function adjustPoints(state: BetaState, adj: Omit<Adjustment, "at">, now: number): Result {
  const s = clone(state);
  if (!s.teams[adj.manager]) return fail("Unknown manager.");
  if (!Number.isFinite(adj.delta) || Math.abs(adj.delta) > 100) return fail("Adjust by a number between -100 and 100.");
  s.adjustments.push({ ...adj, delta: round2(adj.delta), note: adj.note.slice(0, 120), at: now });
  log(s, "commish", `Commissioner adjusted ${adj.manager}'s Week ${adj.week} points by ${adj.delta > 0 ? "+" : ""}${round2(adj.delta)}${adj.note ? ` (${adj.note.slice(0, 120)})` : ""}.`, now);
  return { ok: true, state: s };
}

export interface StandingRow {
  manager: string;
  w: number;
  l: number;
  t: number;
  /** Points in the beta from Week 1 to 17, byes included (the Most Points prize), with commissioner adjustments. */
  pf: number;
}

export const weekScore = (state: BetaState, week: number, manager: string): number | null => {
  const base = state.scores[String(week)]?.[manager];
  if (base === undefined) return null;
  return round2(base + state.adjustments.filter((a) => a.week === week && a.manager === manager).reduce((x, a) => x + a.delta, 0));
};

export function standings(state: BetaState): StandingRow[] {
  const rows: Record<string, StandingRow> = {};
  for (const t of Object.values(state.teams)) rows[t.manager] = { manager: t.manager, ...t.base, pf: 0 };
  // The Most Points prize counts every team's score from Week 1 through Week 17, byes included.
  for (const wk of Object.keys(state.scores)) {
    if (Number(wk) > 17) continue;
    for (const m of Object.keys(rows)) rows[m].pf = round2(rows[m].pf + (weekScore(state, Number(wk), m) ?? 0));
  }
  for (const [wk, games] of Object.entries(state.matchups)) {
    const week = Number(wk);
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
  return Object.values(rows).sort((x, y) => y.w - x.w || x.l - y.l || y.pf - x.pf);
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
    log: [{ at: now, kind: "commish", text: "The beta started from the league's Yahoo rosters. Nothing here changes Yahoo." }],
  };
}

/**
 * The commissioner puts every roster back to Yahoo's (the seed: the league site's own copy of the
 * Yahoo rosters). Records, scores, schedule, FAAB, picks and the log stay. Anything that would move
 * players around afterwards goes: players on waivers, waiver claims, the trade block and open trades.
 */
export function resetRosters(state: BetaState, seed: BetaSeed, now: number): Result {
  if (!seed?.teams) return fail("That seed isn't valid.");
  const s = clone(state);
  for (const m of Object.keys(s.teams)) {
    const t = seed.teams[m];
    if (!t || !Array.isArray(t.roster)) return fail(`The seed has no roster for ${m}.`);
    const roster: RosterEntry[] = [];
    for (const r of t.roster) {
      if (!isPlayer(r) || typeof r.slot !== "string" || !ELIGIBLE[r.slot]) return fail(`A player on ${m} isn't valid.`);
      roster.push({ ...asPlayer(r), slot: r.slot });
    }
    s.teams[m].roster = roster;
  }
  s.onWaivers = {};
  s.claims = [];
  s.block = {};
  for (const t of s.trades) if (t.status === "proposed" || t.status === "review") t.status = "cancelled";
  log(s, "commish", `Commissioner reset every roster to Yahoo's (Week ${seed.week}). Waivers, claims and open trades were cleared.`, now);
  return { ok: true, state: s };
}

/** Hides every manager's waiver bids but their own. */
export function viewFor(state: BetaState, manager: string): BetaState {
  return { ...state, claims: state.claims.filter((c) => c.manager === manager) };
}
