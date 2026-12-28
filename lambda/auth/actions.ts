import { randomBytes } from "node:crypto";
import { type ActionDraft, type ActionEntry, startingPoint } from "../../src/lib/beta/actions";
import type { AuthResult, AuthStore } from "./core";
import { putOnce } from "./waiver-record";

// The action log's keeping (what goes in it: src/lib/beta/actions.ts). It only ever grows:
//
//  1. A move and its entries are saved in one transaction (the store's putBeta, putSecond, createBet and
//     updateBet), so there's never one without the other.
//  2. Every minute the new entries are written to a file in the waiver records' bucket, where S3 Object Lock
//     keeps anyone from changing or deleting it for a year (infra/waiver-record.tf). That's the golden copy.
//  3. Only then are they filed under each manager for his page in the app. GET /api/beta/actions and
//     /api/ss/actions give a logged-in manager his own, and nothing in the app gives anyone else's.

/** Three logs: the beta's, Second Season's, and side bets, which both show. */
export type ActionLog = "BETA" | "SS" | "BETS";
const LOGS: readonly ActionLog[] = ["BETA", "SS", "BETS"];
/** How many go in one file; the rest wait for the next minute. */
const BATCH = 100;

export const withIds = (drafts: ActionDraft[]): ActionEntry[] =>
  drafts.map((d) => ({ id: randomBytes(8).toString("hex"), ...d }));

/** Something that didn't go through. It's not tied to a save, so a failure here never fails the request. */
export async function logRefused(store: AuthStore, manager: string, tried: string, error: string, at: number) {
  try {
    await store.addActions(
      store.site === "ss" ? "SS" : "BETA",
      withIds([{ at, manager, by: manager, kind: "other", text: `Tried to ${tried}`, detail: error, refused: true }]),
    );
  } catch (err) {
    console.error("couldn't log a refused move", err);
  }
}

/** A manager's own log, newest first. */
export async function getActions(store: AuthStore, manager: string): Promise<AuthResult> {
  const lists = await Promise.all(
    [store.site === "ss" ? ("SS" as const) : ("BETA" as const), "BETS" as const].map((l) =>
      store.getActions(l, manager),
    ),
  );
  const entries = lists.flat().reverse();
  // Newest first; entries from the same moment stay in the reverse of the order they happened.
  entries.sort((a, b) => b.at - a.at);
  return { status: 200, body: { entries } };
}

/** Every minute: seals what's new, then files it. If it can't be sealed it waits, and the tick's alarm goes off. */
export async function sealActions(store: AuthStore, now = Date.now()): Promise<void> {
  const { seen } = await store.getSockets();
  for (const log of LOGS) {
    // The first time, where every team stands, so the log can be read from there on.
    const started = `actions-${log}`;
    if (log !== "BETS" && !seen[started]) {
      const league = await (log === "SS" ? store.getSecond() : store.getBeta());
      if (league) {
        // A league started just now already has it.
        const has = (await store.newActions(log)).some((e) => e.text.startsWith("Starting point"));
        if (!has) await store.addActions(log, withIds(startingPoint(league.state, now)));
        await store.setSeen(started, String(now));
      }
    }
    const batch = (await store.newActions(log)).slice(0, BATCH);
    if (!batch.length) continue;
    const bucket = process.env.WAIVER_RECORD_BUCKET;
    let sealed = batch;
    if (bucket) {
      const first = batch[0];
      const when = new Date(first.at).toISOString();
      const key = `actions/${log.toLowerCase()}/${when.slice(0, 7)}/${when.replace(/[:.]/g, "-")}-${first.id}.json`;
      const written = await putOnce(bucket, key, JSON.stringify(batch, null, 2) + "\n", "action log not sealed");
      if (written === null) continue;
      // Written by a run that stopped before filing it: file exactly what's in it.
      sealed = JSON.parse(written) as ActionEntry[];
    } else if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
      console.error("tick failed: action log not sealed, WAIVER_RECORD_BUCKET isn't set");
      continue;
    }
    await store.fileActions(log, sealed);
  }
}
