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
  tradeMessage,
  resetRosters,
  reviewTrade,
  setLineup,
  setMatchups,
  viewFor,
  waiverRecord,
  editRoster,
  undoMove,
  setKeeperRules,
  setKeepers,
  startNextSeason,
  isOutStatus,
  staysOnIr,
  type AdvanceInput,
  type IsOut,
  type Result,
} from "../../src/lib/beta/engine";
import { liveNow, roundOf } from "../../src/lib/beta/rules";
import { advanceSecond, finalizeRound, payMoves, roundClosed } from "../../src/lib/beta/second";
import type { BetaSeed, BetaState } from "../../src/lib/beta/types";
import type { LivePoints } from "../../src/lib/live/types";
import { history } from "../../src/content/history";
import nflSchedule from "../../public/beta/nfl-schedule.json";
import { notifyChanges, notifyInjuries } from "./notify";
import { startedTeams } from "./beta-games";
import { broadcast, pushIfChanged } from "./beta-push";
import { playoffField, playoffGames } from "./second";
import { loadInjuries, nameKey } from "./beta-news";
import { getLive } from "./beta-live";
import { loadSeasonPoints } from "./beta-profile";
import { sealWaivers } from "./waiver-record";
import { type AuthResult, type AuthStore, MANAGER_NAMES } from "./core";

// The Yahoo-replacement beta. Its league state is one item of its own in the
// table (BETA#STATE), changed only through the rules in src/lib/beta/engine.ts.
// It never reads or writes Yahoo, and the live league pages don't use it.

// Second Season (lambda/auth/second.ts) runs through here too, with its own store. `state.ss` tells them apart.

/** The rules that run as time passes. */
const step = (state: BetaState) => (state.ss ? advanceSecond : advance);
/** NFL teams that have kicked off in the league's week. */
const kickedOff = (s: BetaState) =>
  s.ss ? startedTeams(s.season, roundOf(s.week)?.espn ?? 1, undefined, 3) : startedTeams(s.season, s.week);
/** Tells the league's open pages it changed. */
const announce = (store: AuthStore, version: number, now: number) =>
  broadcast(store, { type: store.site ?? "beta", version }, now);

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

/** Final scores of this season's regular-season weeks played on Yahoo: week, then manager. */
function pastScores(season: number): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const g of history.games) {
    if (g.year !== season || g.type !== "regular") continue;
    const wk = (out[String(g.week)] ??= {});
    wk[g.a] = g.aScore;
    wk[g.b] = g.bScore;
  }
  return out;
}

/** The week's last (or first) kickoff, from the live file, or the season's schedule when the file is on another week. */
function kickoff(pick: (...times: number[]) => number, state: BetaState, live: LivePoints | null): number | null {
  const starts = state.ss
    ? liveNow(state, live) && live!.season === state.season
      ? Object.values(live!.games).map((g) => g.start)
      : []
    : live && live.season === state.season && live.week === state.week
      ? Object.values(live.games).map((g) => g.start)
      : nflSchedule.season === state.season
        ? Object.values(
            (nflSchedule.weeks as Record<string, Record<string, { start?: string }>>)[String(state.week)] ?? {},
          ).map((g) => g.start)
        : [];
  const times = starts.map((x) => Date.parse(x ?? "")).filter((x) => !Number.isNaN(x));
  return times.length ? pick(...times) : null;
}

/** Everything the rules need that isn't in the league state. Without an injury report, IR isn't checked. */
async function surroundings(state: BetaState, live: LivePoints | null, now: number): Promise<AdvanceInput> {
  const input: AdvanceInput = { lastKickoff: kickoff(Math.max, state, live) };
  if (state.ss)
    return {
      ...input,
      firstKickoff: kickoff(Math.min, state, live),
      field: state.ss.field?.final ? null : await playoffField(now),
      // Once the live file is on the round it has the games, kept up to the minute.
      games: liveNow(state, live) ? null : await playoffGames(state),
    };
  input.past = pastScores(state.season);
  try {
    const injuries = await loadInjuries();
    input.isOut = (p) => p.pos !== "DEF" && isOutStatus(injuries[nameKey(p.name)]?.status);
    input.stays = (p) => p.pos !== "DEF" && staysOnIr(injuries[nameKey(p.name)]?.status);
  } catch {
    // ESPN unreachable: nobody is refused for a healthy player on IR.
  }
  return input;
}

/**
 * Waivers closing: every claim, the rolling list and each team's FAAB are written for good before any of
 * them is settled (lambda/auth/waiver-record.ts). Null if that couldn't be done, and then the run waits;
 * "off" if no run is due (or records aren't kept here, in tests and a local server).
 */
async function sealIfDue(store: AuthStore, state: BetaState, now: number) {
  const record = waiverRecord(state, now, store.site ?? "beta");
  return record ? sealWaivers(record) : ("off" as const);
}

/** The run's receipt in the league's log: the record's SHA-256, so anyone can check a copy of it. */
function withReceipt(before: BetaState, next: BetaState, sealed: Awaited<ReturnType<typeof sealIfDue>>, now: number) {
  if (!sealed || sealed === "off" || next === before) return next;
  return {
    ...next,
    log: [
      ...next.log,
      {
        at: now,
        kind: "commish" as const,
        text: `Before the waivers ran, every claim, the waiver order and each team's FAAB were saved where nobody can change them (SHA-256 ${sealed.sha256}).`,
      },
    ],
  };
}

/**
 * Applies anything that came due since the league was last read (waivers clearing, trade reviews
 * ending, weeks finishing) and saves it. If someone else saved first, theirs is as current as ours.
 * Open pages are told when it saved.
 */
export async function settle(store: AuthStore, now: number) {
  const stored = await store.getBeta();
  if (!stored) return null;
  const sealed = await sealIfDue(store, stored.state, now);
  // The record couldn't be written: nothing moves this time; the next request or minute tries again.
  if (sealed === null) return { state: stored.state, version: stored.version };
  const live = await getLive(now);
  const [started, season, input] = await Promise.all([
    kickedOff(stored.state),
    loadSeasonPoints(),
    surroundings(stored.state, live, now),
  ]);
  const next = withReceipt(
    stored.state,
    step(stored.state)(stored.state, now, live, started, season, input),
    sealed,
    now,
  );
  if (next === stored.state) return { state: next, version: stored.version };
  const saved = await store.putBeta(next, stored.version);
  if (saved) {
    await announce(store, stored.version + 1, now);
    await notifyChanges(store, stored.state, next);
  }
  return { state: next, version: saved ? stored.version + 1 : stored.version };
}

/** The current state, with anything that came due since the last visit (waivers, trade reviews) applied. */
export async function getBeta(store: AuthStore, manager: string, now = Date.now()): Promise<AuthResult> {
  const current = await settle(store, now);
  return current ? respond(manager, current.state, current.version) : respond(manager, null, 0);
}

/**
 * Runs every minute, whether or not anyone has the beta open: waivers settle, trade reviews end and
 * weeks close on time. Then, if a logged-in page is open, it's told when the injury report changes. (Live
 * scores go to pages straight from the scoreboard Lambda.)
 */
export async function tick(store: AuthStore, now = Date.now()): Promise<void> {
  await settle(store, now);
  await notifyInjuries(store);
  const { sockets } = await store.getSockets();
  if (!sockets.some((s) => s.manager)) return;
  try {
    await pushIfChanged(store, "injuries", await loadInjuries(), { type: "injuries" }, now);
  } catch {
    // ESPN unreachable: pages keep the report they have.
  }
}

/** `started`: NFL teams whose game has kicked off this week; their players are locked. */
type Handler = (state: BetaState, now: number, started: ReadonlySet<string>, input: AdvanceInput) => Result;

/** Reads the state, runs one change, and saves it, retrying if another request got in first. */
async function change(store: AuthStore, manager: string, run: Handler, now = Date.now()): Promise<AuthResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const stored = await store.getBeta();
    if (!stored) return fail(400, "The beta hasn't been started yet. The commissioner has to start it.");
    // Waivers that closed run before anything else, and only once their record is written.
    const sealed = await sealIfDue(store, stored.state, now);
    if (sealed === null) return fail(503, "Waivers are being settled. Try again in a minute.");
    const live = await getLive(now);
    const [espn, season, input] = await Promise.all([
      kickedOff(stored.state),
      loadSeasonPoints(),
      surroundings(stored.state, live, now),
    ]);
    const locked = new Set([...espn, ...startedFromLive(stored.state, live)]);
    const current = withReceipt(
      stored.state,
      step(stored.state)(stored.state, now, live, locked, season, input),
      sealed,
      now,
    );
    // If the week closed just now, last week's games don't lock anyone in the new one.
    const started: ReadonlySet<string> = current.week === stored.state.week ? locked : new Set();
    const result = run(current, now, started, input);
    if (!result.ok) return fail(400, result.error);
    if (result.state.ss) result.state = payMoves(result.state);
    if (await store.putBeta(result.state, stored.version)) {
      await announce(store, stored.version + 1, now);
      await notifyChanges(store, stored.state, result.state);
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
  !r.ok && down && r.error.startsWith("Only players listed as Out")
    ? {
        ok: false,
        error: "Couldn't check the injury report just now, so IR moves have to wait. Try again in a minute.",
      }
    : r;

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
    const made = newState(
      body.seed as BetaSeed,
      MANAGER_NAMES,
      Number(body.draftYear) || new Date(now).getFullYear() + 1,
      now,
    );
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
        irDown(
          setLineup(
            s,
            manager,
            Array.isArray(body.slots) ? (body.slots as { id: string; slot: string }[]) : [],
            t,
            started,
            isOut,
          ),
          down,
        ),
      );
    }
    case "add": {
      const { isOut, down } = body.toIr === true ? await outChecker() : { isOut: undefined, down: false };
      return change(store, manager, (s, t, started, input) =>
        irDown(
          addPlayer(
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
            isOut,
            input.stays,
          ),
          down,
        ),
      );
    }
    case "drop":
      return change(store, manager, (s, t, started) => dropPlayer(s, manager, str(body.playerId), t, started));
    case "keepers":
      return change(store, manager, (s) => setKeepers(s, manager, body.ids));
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
          id(),
        ),
      );
    case "trade-respond": {
      const act = str(body.action);
      if (act !== "accept" && act !== "reject" && act !== "cancel") return fail(400, "Unknown answer.");
      return change(store, manager, (s, t, started) =>
        respondTrade(
          s,
          manager,
          str(body.tradeId),
          act,
          { drops: body.drops as string[] | undefined, reason: body.reason },
          t,
          started,
        ),
      );
    }
    case "trade-message":
      // A note in a trade's private thread, seen only by the teams in it.
      return change(store, manager, (s, t) => tradeMessage(s, manager, str(body.tradeId), body.text, t));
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
    case "edit-roster":
      return change(store, manager, (s, t) => editRoster(s, str(body.manager), body.roster, t));
    case "undo":
      return change(store, manager, (s, t, started) => undoMove(s, num(body.at), str(body.text), t, started));
    case "keeper-rules":
      return change(store, manager, (s, t) => setKeeperRules(s, body.open === true, num(body.limit), t));
    case "next-season":
      return change(store, manager, (s, t) => startNextSeason(s, t));
    case "finalize-week":
      return change(store, manager, (s, t) =>
        (s.ss ? finalizeRound : finalizeWeek)(s, Number(body.week), (body.scores ?? {}) as Record<string, number>, t),
      );
    case "set-matchups":
      return change(store, manager, (s, t) => setMatchups(s, Number(body.week), body.games, t));
    case "generate-schedule":
      return change(store, manager, (s, t) =>
        generateSchedule(s, shuffled(Object.keys(s.teams)), body.replace === true, t),
      );
    case "adjust-points":
      return change(store, manager, (s, t) => {
        // Second Season's finished rounds have already knocked their losers out.
        const closed = s.ss ? roundClosed(s, Number(body.week)) : null;
        if (closed) return { ok: false, error: closed };
        return adjustPoints(
          s,
          { week: Number(body.week), manager: str(body.manager), delta: num(body.delta), note: str(body.note) },
          t,
        );
      });
    case "settings":
      return change(store, manager, (s) => {
        const next = JSON.parse(JSON.stringify(s)) as BetaState;
        if (typeof body.lineupsLocked === "boolean") next.settings.lineupsLocked = body.lineupsLocked;
        if (
          Number.isInteger(body.tradeReviewHours) &&
          (body.tradeReviewHours as number) >= 0 &&
          (body.tradeReviewHours as number) <= 168
        )
          next.settings.tradeReviewHours = body.tradeReviewHours as number;
        // Second Season's rounds follow its bracket.
        if (!s.ss && Number.isInteger(body.week) && (body.week as number) >= 1 && (body.week as number) <= 30)
          next.week = body.week as number;
        return { ok: true, state: next };
      });
    case "set-faab":
      return change(store, manager, (s) => {
        const next = JSON.parse(JSON.stringify(s)) as BetaState;
        const team = next.teams[str(body.manager)];
        const faab = num(body.faab);
        if (!team || !Number.isInteger(faab) || faab < 0 || faab > 1000)
          return { ok: false, error: "Pick a manager and a FAAB amount." };
        team.faab = faab;
        return { ok: true, state: next };
      });
  }

  return fail(404, "Not found.");
}
