import { betActions } from "../../src/lib/beta/actions";
import { withIds } from "./actions";
import { randomBytes } from "node:crypto";
import { COMMISSIONER } from "../../src/content/managers";
import {
  BET_KINDS,
  FUTURES_WEEK,
  isFuture,
  isSide,
  MAX_SEASON,
  MAX_SPREAD,
  MAX_TOTAL,
  onMatchup,
  overUnder,
  validLine,
  winnerOf,
  yesNo,
  type Outcome,
} from "../../src/lib/bets/kinds";
import { type Bet, type BetKind, kindOf, MAX_BET, responderOf } from "../../src/lib/bets/types";
import { postBet } from "./beta-chat";
import { broadcast } from "./beta-push";
import { type AuthResult, type AuthStore, MANAGER_NAMES } from "./core";

// Side bets. Every call needs a logged-in manager; the handler passes who
// they are. The bettor-facing balance check (can't bet more FAAB than you
// have) lives in the page; the commissioner moves the FAAB in Yahoo by hand.
// Every change goes to open pages as a note (they load the bets again), and a
// new bet is posted to the league chat, where anyone can take it.

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });

// Not a 404: CloudFront swaps any 404 from the Lambda for the site's 404 page,
// which would hide this message from the person who clicked a stale bet.
const noSuchBet = () => fail(400, "That bet doesn't exist.");

async function ok(store: AuthStore): Promise<AuthResult> {
  const bets = (await store.listBets()).sort((a, b) => b.createdAt - a.createdAt);
  return { status: 200, body: { bets } };
}

export const listBets = ok;

/** Tells open pages the bets changed, then answers with the bets as they are now. */
async function changed(store: AuthStore): Promise<AuthResult> {
  await broadcast(store, { type: "bets" });
  return ok(store);
}

type BetInput = {
  week?: unknown;
  kind?: unknown;
  matchupId?: unknown;
  teams?: unknown;
  pick?: unknown;
  line?: unknown;
  side?: unknown;
  amount?: unknown;
};

/** What a placed bet is about, checked: the fields a new bet gets, or the reason it can't be placed. */
function readBet(
  input: BetInput,
): Pick<Bet, "week" | "matchupId" | "teams" | "pick" | "line" | "side" | "kind"> | string {
  const kind = (input.kind ?? "winner") as BetKind;
  if (!BET_KINDS.some((k) => k.kind === kind)) return "Pick a kind of bet.";
  const { week, matchupId, teams, pick, line, side } = input;
  const known = (m: unknown): m is string => typeof m === "string" && MANAGER_NAMES.includes(m);
  if (!Number.isInteger(week) || (week as number) < 1 || (week as number) > 30) return "Pick a matchup.";

  if (onMatchup(kind)) {
    if (typeof matchupId !== "string" || !matchupId || matchupId.length > 60) return "Pick a matchup.";
    if (!Array.isArray(teams) || teams.length !== 2 || teams[0] === teams[1] || !teams.every(known))
      return "Pick a matchup.";
    if (typeof pick !== "string" || !teams.includes(pick)) return kind === "total" ? "Pick a team." : "Pick who wins.";
  } else if (!known(pick)) return "Pick a team.";
  if (isFuture(kind) && week !== FUTURES_WEEK) return "Pick a week.";

  if (kind === "spread" && (!validLine(line, MAX_SPREAD) || line === 0))
    return `Give the spread in points, like -6.5 or +3.5 (not 0, at most ${MAX_SPREAD}).`;
  if (kind === "total" && (!validLine(line, MAX_TOTAL) || line <= 0)) return "Give the line in points, like 120.5.";
  if (kind === "season" && (!validLine(line, MAX_SEASON) || line <= 0)) return "Give the line in points, like 1,950.5.";
  if (overUnder(kind) && side !== "over" && side !== "under") return "Pick over or under.";
  if (yesNo(kind) && side !== "yes" && side !== "no") return "Pick yes or no.";

  const p = pick as string;
  return {
    week: week as number,
    // The older bets have no kind; a winner bet still doesn't get one, so they all read the same.
    ...(kind === "winner" ? {} : { kind }),
    matchupId: onMatchup(kind) ? (matchupId as string) : "",
    teams: onMatchup(kind) ? (teams as [string, string]) : [p, p],
    pick: p,
    ...(kind === "spread" || overUnder(kind) ? { line: line as number } : {}),
    ...((overUnder(kind) || yesNo(kind)) && isSide(side) ? { side } : {}),
  };
}

export async function placeBet(
  store: AuthStore,
  manager: string,
  input: BetInput,
  closed: ClosedCheck = alwaysOpen,
): Promise<AuthResult> {
  const about = readBet(input);
  if (typeof about === "string") return fail(400, about);
  const { amount } = input;
  if (!Number.isInteger(amount) || (amount as number) < 1 || (amount as number) > MAX_BET) {
    return fail(400, `Bet a whole number of FAAB, 1 to ${MAX_BET}.`);
  }

  const over = await closed(about);
  if (over) return fail(400, over);

  const bet: Bet = {
    id: randomBytes(6).toString("hex"),
    ...about,
    amount: amount as number,
    bettor: manager,
    taker: null,
    status: "open",
    offeredBy: manager,
    winner: null,
    createdAt: Date.now(),
  };
  await store.createBet(bet, withIds(betActions(null, bet, bet.createdAt, manager)));
  // Into the league chat, where anyone can take it. A chat that won't save doesn't undo the bet.
  try {
    await postBet(store, bet);
  } catch (err) {
    console.error("couldn't post the bet to the chat", err);
  }
  return changed(store);
}

/** Says why a bet is closed, or null while it's open. The handler passes the real check. */
export type ClosedCheck = (bet: Pick<Bet, "week" | "teams" | "pick" | "kind" | "side">) => Promise<string | null>;
const alwaysOpen: ClosedCheck = async () => null;

/** The action log's entries for a change to a bet. */
const logOf = (bet: Bet, patch: Partial<Bet> & { changedAt: number }, by: string) =>
  withIds(betActions(bet, { ...bet, ...patch }, patch.changedAt, by));

const CHANGED = "That bet just changed. Refresh and try again.";

/**
 * Whether `manager` may answer this bet right now: anyone but the bettor on an
 * open bet, or only the side whose turn it is on a countered one. Returns an
 * error result if not.
 */
function canAnswer(bet: Bet, manager: string): AuthResult | null {
  if (bet.status === "open") return bet.bettor === manager ? fail(400, "That's your own bet.") : null;
  if (bet.status === "countered") {
    if (manager !== bet.bettor && manager !== bet.taker) {
      return fail(403, `That bet is between ${bet.bettor} and ${bet.taker}.`);
    }
    return manager === responderOf(bet) ? null : fail(403, `Waiting on ${responderOf(bet)} to answer your offer.`);
  }
  return fail(409, "That bet was already taken or withdrawn.");
}

/** Accept the offer on the table. `seen` is the amount the manager was looking at. */
export async function acceptBet(
  store: AuthStore,
  manager: string,
  id: string,
  seen: unknown,
  closed: ClosedCheck = alwaysOpen,
): Promise<AuthResult> {
  const bet = await store.getBet(id);
  if (!bet) return noSuchBet();
  const denied = canAnswer(bet, manager);
  if (denied) return denied;
  if (seen !== bet.amount) return fail(409, CHANGED);
  const over = await closed(bet);
  if (over) return fail(400, over);
  const patch =
    bet.status === "open"
      ? { status: "matched" as const, taker: manager, changedAt: Date.now() }
      : { status: "matched" as const, changedAt: Date.now() };
  if (!(await store.updateBet(id, bet.status, patch, bet.amount, logOf(bet, patch, manager))))
    return fail(409, CHANGED);
  return changed(store);
}

/**
 * Answer the offer with a different amount, higher or lower. The first
 * counter locks the bet to the bettor and the manager countering.
 */
export async function counterBet(
  store: AuthStore,
  manager: string,
  id: string,
  input: { amount?: unknown; seen?: unknown },
  closed: ClosedCheck = alwaysOpen,
): Promise<AuthResult> {
  const bet = await store.getBet(id);
  if (!bet) return noSuchBet();
  const denied = canAnswer(bet, manager);
  if (denied) return denied;
  const { amount, seen } = input;
  if (!Number.isInteger(amount) || (amount as number) < 1 || (amount as number) > MAX_BET) {
    return fail(400, `Counter with a whole number of FAAB, 1 to ${MAX_BET}.`);
  }
  if (amount === bet.amount)
    return fail(400, "That's the same amount. Accept the bet, or counter with a different number.");
  if (seen !== bet.amount) return fail(409, CHANGED);
  const over = await closed(bet);
  if (over) return fail(400, over);
  const patch = {
    status: "countered" as const,
    amount: amount as number,
    offeredBy: manager,
    taker: bet.taker ?? manager,
    changedAt: Date.now(),
  };
  if (!(await store.updateBet(id, bet.status, patch, bet.amount, logOf(bet, patch, manager))))
    return fail(409, CHANGED);
  return changed(store);
}

/**
 * The bettor can withdraw an open bet, and either side can walk away from a
 * countered one (which ends it). Only the commissioner can void a matched bet.
 */
export async function cancelBet(store: AuthStore, manager: string, id: string): Promise<AuthResult> {
  const bet = await store.getBet(id);
  if (!bet) return noSuchBet();
  const isCommissioner = manager === COMMISSIONER;
  if (bet.status === "settled" || bet.status === "cancelled") return fail(409, "That bet is already closed.");
  if (bet.status === "matched" && !isCommissioner) return fail(403, "Only the commissioner can void a matched bet.");
  const inBet = manager === bet.bettor || manager === bet.taker;
  if ((bet.status === "open" || bet.status === "countered") && !inBet && !isCommissioner) {
    return fail(403, "That isn't your bet.");
  }
  const patch = { status: "cancelled" as const, changedAt: Date.now() };
  if (!(await store.updateBet(id, bet.status, patch, undefined, logOf(bet, patch, manager)))) return fail(409, CHANGED);
  return changed(store);
}

/**
 * The commissioner settling a bet by hand: `outcome` is "bettor", "taker" or "push" (nobody pays). Pages
 * from before Dec 24, 2026 send `winner`, the team that won a winner bet, instead.
 */
export async function settleBet(
  store: AuthStore,
  manager: string,
  id: string,
  body: { outcome?: unknown; winner?: unknown },
): Promise<AuthResult> {
  if (manager !== COMMISSIONER) return fail(403, "Only the commissioner settles bets.");
  const bet = await store.getBet(id);
  if (!bet) return noSuchBet();
  if (bet.status !== "matched" || !bet.taker) return fail(409, "Only a matched bet can be settled.");
  let outcome: Outcome | null = null;
  if (body.outcome === "bettor" || body.outcome === "taker" || body.outcome === "push") outcome = body.outcome;
  else if (kindOf(bet) === "winner" && typeof body.winner === "string" && bet.teams.includes(body.winner))
    outcome = body.winner === bet.pick ? "bettor" : "taker";
  if (!outcome) return fail(400, "Pick who won the bet.");
  const patch = { status: "settled" as const, winner: winnerOf(bet, outcome), changedAt: Date.now() };
  if (!(await store.updateBet(id, "matched", patch, undefined, logOf(bet, patch, manager))))
    return fail(409, "That bet just changed. Refresh and try again.");
  return changed(store);
}
