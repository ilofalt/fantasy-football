import { randomBytes } from "node:crypto";
import { COMMISSIONER } from "../../src/content/managers";
import {
  addPlayer,
  adjustPoints,
  advance,
  startedFromLive,
  cancelClaim,
  reorderClaims,
  setTradeBlock,
  dropPlayer,
  finalizeWeek,
  generateSchedule,
  newState,
  proposeTrade,
  respondTrade,
  resetRosters,
  reviewTrade,
  setLineup,
  setMatchups,
  viewFor,
  processWaivers,
  isOutStatus,
  type IsOut,
  type Result,
} from "../../src/lib/beta/engine";
import type { BetaSeed, BetaState } from "../../src/lib/beta/types";
import { startedTeams } from "./beta-games";
import { broadcast, pushIfChanged } from "./beta-push";
import { loadInjuries, nameKey } from "./beta-news";
import { getLive } from "./beta-live";
import { type AuthResult, type AuthStore, MANAGER_NAMES } from "./core";

// The Yahoo-replacement beta. Its league state is one item of its own in the
// table (BETA#STATE), changed only through the rules in src/lib/beta/engine.ts.
// It never reads or writes Yahoo, and the live league pages don't use it.

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });
const id = () => randomBytes(6).toString("hex");

/** The managers in a random order, for a random schedule. */
function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomBytes(4).readUInt32BE(0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function respond(manager: string, state: BetaState | null, version: number): AuthResult {
  return {
    status: 200,
    body: {
      me: manager,
      commissioner: manager === COMMISSIONER,
      version,
      state: state ? viewFor(state, manager) : null,
    },
  };
}

/**
 * Applies anything that came due since the league was last read (waivers clearing, trade reviews
 * ending, weeks finishing) and saves it. If someone else saved first, theirs is as current as ours.
 * Open pages are told when it saved.
 */
async function settle(store: AuthStore, now: number) {
  const stored = await store.getBeta();
  if (!stored) return null;
  const next = advance(stored.state, now, await getLive(now), await startedTeams(stored.state.season, stored.state.week));
  if (next === stored.state) return { state: next, version: stored.version };
  const saved = await store.putBeta(next, stored.version);
  if (saved) await broadcast(store, { type: "beta", version: stored.version + 1 }, now);
  return { state: next, version: saved ? stored.version + 1 : stored.version };
}

/** The current state, with anything that came due since the last visit (waivers, trade reviews) applied. */
export async function getBeta(store: AuthStore, manager: string, now = Date.now()): Promise<AuthResult> {
  const current = await settle(store, now);
  return current ? respond(manager, current.state, current.version) : respond(manager, null, 0);
}

/**
 * Runs every minute. Nothing happens unless a beta page is open. Then it settles anything that came
 * due, and tells open pages if the injury report or live scores changed since the last check.
 */
export async function tick(store: AuthStore, now = Date.now()): Promise<void> {
  const { sockets } = await store.getSockets();
  if (!sockets.length) return;
  await settle(store, now);
  try {
    await pushIfChanged(store, "injuries", await loadInjuries(), { type: "injuries" }, now);
  } catch {
    // ESPN unreachable: pages keep the report they have.
  }
  const live = await getLive(now);
  // updatedAt changes every run of the scoreboard job even when nothing else did, so it's left out.
  if (live) await pushIfChanged(store, "live", { ...live, updatedAt: undefined }, { type: "live" }, now);
}

/** `started`: NFL teams whose game has kicked off this week; their players are locked. */
type Handler = (state: BetaState, now: number, started: ReadonlySet<string>) => Result;

/** Reads the state, runs one change, and saves it, retrying if another request got in first. */
async function change(store: AuthStore, manager: string, run: Handler, now = Date.now()): Promise<AuthResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const stored = await store.getBeta();
    if (!stored) return fail(400, "The beta hasn't been started yet. The commissioner has to start it.");
    const live = await getLive(now);
    const started = new Set([...(await startedTeams(stored.state.season, stored.state.week)), ...startedFromLive(stored.state, live)]);
    const result = run(advance(stored.state, now, live, started), now, started);
    if (!result.ok) return fail(400, result.error);
    if (await store.putBeta(result.state, stored.version)) {
      await broadcast(store, { type: "beta", version: stored.version + 1 }, now);
      return respond(manager, result.state, stored.version + 1);
    }
  }
  return fail(409, "Lots of changes at once. Try again.");
}

/**
 * Who the injury report lists as Out, for the IR rule. If ESPN can't be reached, nobody counts as Out
 * and `down` says so, so an IR move gets a "try again" instead of a wrong answer.
 */
async function outChecker(): Promise<{ isOut: IsOut; down: boolean }> {
  try {
    const injuries = await loadInjuries();
    return { isOut: (p) => p.pos !== "DEF" && isOutStatus(injuries[nameKey(p.name)]?.status), down: false };
  } catch {
    return { isOut: () => false, down: true };
  }
}

/** Swaps the IR refusal for a "try again" when the injury report couldn't be checked. */
const irDown = (r: Result, down: boolean): Result =>
  !r.ok && down && r.error.startsWith("Only players listed as Out") ? { ok: false, error: "Couldn't check the injury report just now, so IR moves have to wait. Try again in a minute." } : r;

type Body = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : NaN);

export async function betaAction(store: AuthStore, manager: string, action: string, body: Body): Promise<AuthResult> {
  const isCommish = manager === COMMISSIONER;
  const now = Date.now();

  if (action === "init") {
    if (!isCommish) return fail(403, "Only the commissioner can start the beta.");
    const existing = await store.getBeta();
    if (existing && body.confirmReset !== true) return fail(400, "The beta already exists. Confirm to reset it.");
    const made = newState(body.seed as BetaSeed, MANAGER_NAMES, Number(body.draftYear) || new Date(now).getFullYear() + 1, now);
    if (typeof made === "string") return fail(400, made);
    if (!(await store.putBeta(made, existing?.version ?? 0))) return fail(409, "Try again.");
    await broadcast(store, { type: "beta", version: (existing?.version ?? 0) + 1 }, now);
    return respond(manager, made, (existing?.version ?? 0) + 1);
  }

  const current = await store.getBeta();
  if (!current) return fail(400, "The beta hasn't been started yet. The commissioner has to start it.");

  // Every change gets `started` (whose games have kicked off) from change(): those players are locked.

  switch (action) {
    case "lineup": {
      const { isOut, down } = await outChecker();
      return change(store, manager, (s, t, started) =>
        irDown(setLineup(s, manager, Array.isArray(body.slots) ? (body.slots as { id: string; slot: string }[]) : [], t, started, isOut), down)
      );
    }
    case "add": {
      const { isOut, down } = body.toIr === true ? await outChecker() : { isOut: undefined, down: false };
      return change(store, manager, (s, t, started) =>
        irDown(addPlayer(
          s,
          manager,
          {
            player: body.player as never,
            dropId: str(body.dropId) || null,
            bid: body.bid === undefined ? 0 : num(body.bid),
            toIr: body.toIr === true,
          },
          t,
          id(),
          started,
          isOut
        ), down)
      );
    }
    case "drop":
      return change(store, manager, (s, t, started) => dropPlayer(s, manager, str(body.playerId), t, started));
    case "trade-block":
      return change(store, manager, (s) => setTradeBlock(s, manager, body.ids));
    case "reorder-claims":
      return change(store, manager, (s) => reorderClaims(s, manager, body.ids));
    case "cancel-claim":
      return change(store, manager, (s) => cancelClaim(s, manager, str(body.claimId)));
    case "trade":
      return change(store, manager, (s, t) =>
        proposeTrade(
          s,
          manager,
          {
            // Three-way trades send legs (who sends what to whom); the two-team shape still works.
            legs: body.legs,
            to: str(body.to),
            give: (body.give ?? {}) as never,
            get: (body.get ?? {}) as never,
            fromDrops: body.fromDrops as string[] | undefined,
            note: str(body.note),
            counterOf: str(body.counterOf) || undefined,
          },
          t,
          id()
        )
      );
    case "trade-respond": {
      const act = str(body.action);
      if (act !== "accept" && act !== "reject" && act !== "cancel") return fail(400, "Unknown answer.");
      return change(store, manager, (s, t, started) =>
        respondTrade(s, manager, str(body.tradeId), act, { drops: body.drops as string[] | undefined }, t, started)
      );
    }
  }

  // Everything below is the commissioner's.
  if (!isCommish) return fail(403, "Only the commissioner can do that.");
  switch (action) {
    case "trade-review": {
      const act = str(body.action);
      if (act !== "approve" && act !== "veto") return fail(400, "Approve or veto.");
      return change(store, manager, (s, t, started) => reviewTrade(s, str(body.tradeId), act, t, started));
    }
    case "reset-rosters":
      return change(store, manager, (s, t) => resetRosters(s, body.seed as BetaSeed, t));
    case "process-waivers":
      return change(store, manager, (s, t, started) => ({ ok: true, state: processWaivers(s, t, true, started) }));
    case "finalize-week":
      return change(store, manager, (s, t) =>
        finalizeWeek(s, Number(body.week), (body.scores ?? {}) as Record<string, number>, t)
      );
    case "set-matchups":
      return change(store, manager, (s, t) => setMatchups(s, Number(body.week), body.games, t));
    case "generate-schedule":
      return change(store, manager, (s, t) => generateSchedule(s, shuffled(Object.keys(s.teams)), body.replace === true, t));
    case "adjust-points":
      return change(store, manager, (s, t) =>
        adjustPoints(s, { week: Number(body.week), manager: str(body.manager), delta: num(body.delta), note: str(body.note) }, t)
      );
    case "settings":
      return change(store, manager, (s) => {
        const next = JSON.parse(JSON.stringify(s)) as BetaState;
        if (typeof body.lineupsLocked === "boolean") next.settings.lineupsLocked = body.lineupsLocked;
        if (Number.isInteger(body.tradeReviewHours) && (body.tradeReviewHours as number) >= 0 && (body.tradeReviewHours as number) <= 168)
          next.settings.tradeReviewHours = body.tradeReviewHours as number;
        if (Number.isInteger(body.week) && (body.week as number) >= 1 && (body.week as number) <= 30) next.week = body.week as number;
        return { ok: true, state: next };
      });
    case "set-faab":
      return change(store, manager, (s) => {
        const next = JSON.parse(JSON.stringify(s)) as BetaState;
        const team = next.teams[str(body.manager)];
        const faab = num(body.faab);
        if (!team || !Number.isInteger(faab) || faab < 0 || faab > 1000) return { ok: false, error: "Pick a manager and a FAAB amount." };
        team.faab = faab;
        return { ok: true, state: next };
      });
  }

  return fail(404, "Not found.");
}
