import { COMMISSIONER } from "../../src/content/managers";
import { SUPERLATIVES, candidatesFor } from "../../src/content/superlatives";
import type { Picks, SuperlativesState, Tallies } from "../../src/lib/superlatives/types";
import type { AuthResult, AuthStore } from "./core";

// End-of-season awards. Each logged-in manager gets one vote per award (not for
// themselves, or their own trade or pickup) and can change it. Ballots stay secret: everyone sees who has
// voted, the commissioner sees the running tallies, and everyone sees them once
// the commissioner reveals the results.

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });

export async function getSuperlatives(store: AuthStore, manager: string): Promise<AuthResult> {
  const [ballots, revealed] = await Promise.all([store.listBallots(), store.getSuperlativesRevealed()]);
  const state: SuperlativesState = {
    myPicks: ballots.find((b) => b.manager === manager)?.picks ?? {},
    voted: ballots
      .filter((b) => Object.keys(b.picks).length > 0)
      .map((b) => b.manager)
      .sort(),
    revealed,
  };
  if (revealed || manager === COMMISSIONER) {
    const tallies: Tallies = {};
    for (const { picks } of ballots) {
      for (const [award, pick] of Object.entries(picks)) {
        tallies[award] ??= {};
        tallies[award][pick] = (tallies[award][pick] ?? 0) + 1;
      }
    }
    state.tallies = tallies;
  }
  return { status: 200, body: { ...state } };
}

export async function vote(
  store: AuthStore,
  manager: string,
  input: { award?: unknown; pick?: unknown },
): Promise<AuthResult> {
  const { award, pick } = input;
  const superlative = SUPERLATIVES.find((s) => s.id === award);
  if (typeof award !== "string" || !superlative) return fail(400, "Pick an award.");
  if (await store.getSuperlativesRevealed()) return fail(409, "Voting is closed. The results are out.");
  if (pick !== null) {
    const candidate = candidatesFor(superlative).find((c) => c.value === pick);
    if (!candidate) return fail(400, "Pick one of the options.");
    if (candidate.involves.includes(manager)) {
      const own = {
        manager: "You can't vote for yourself.",
        trade: "You can't vote for your own trade.",
        pickup: "You can't vote for your own pickup.",
      };
      return fail(400, own[superlative.kind]);
    }
  }

  const picks: Picks = { ...((await store.getBallot(manager)) ?? {}) };
  if (pick === null) delete picks[award];
  else picks[award] = pick as string; // validated above
  await store.putBallot(manager, picks);
  return getSuperlatives(store, manager);
}

export async function reveal(store: AuthStore, manager: string, input: { revealed?: unknown }): Promise<AuthResult> {
  if (manager !== COMMISSIONER) return fail(403, "Only the commissioner can reveal the results.");
  if (typeof input.revealed !== "boolean") return fail(400, "Invalid request.");
  await store.setSuperlativesRevealed(input.revealed);
  return getSuperlatives(store, manager);
}
