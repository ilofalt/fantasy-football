import { randomBytes } from "node:crypto";
import { COMMISSIONER } from "../../src/content/managers";
import { type ActionDraft, type ActionEntry, startingPoint } from "../../src/lib/beta/actions";
import { INBOX_DAYS } from "../../src/lib/inbox";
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

/** The beta's log, Second Season's, and side bets and account activity, which both show. */
export type ActionLog = "BETA" | "SS" | "BETS" | "ACCOUNT";
const LOGS: readonly ActionLog[] = ["BETA", "SS", "BETS", "ACCOUNT"];
/** How many go in one file; the rest wait for the next minute. */
const BATCH = 100;

export const withIds = (drafts: ActionDraft[]): ActionEntry[] =>
  drafts.map((d) => ({ id: randomBytes(8).toString("hex"), ...d }));

/** Past this many waiting to be sealed, things that changed nothing (refusals, wrong passwords) are left out. */
const ENOUGH = 300;

/**
 * Entries that aren't tied to a save: refusals and account activity. Failing to log one never fails the
 * request, and `minor` ones stop when someone floods them, so they can't crowd out the rest.
 */
async function note(store: AuthStore, log: ActionLog, drafts: ActionDraft[], minor: boolean) {
  try {
    if (minor && (await store.newActions(log)).length >= ENOUGH) return;
    await store.addActions(log, withIds(drafts));
  } catch (err) {
    console.error("couldn't add to the action log", err);
  }
}

/** A move that didn't go through, and why. */
export const logRefused = (store: AuthStore, manager: string, tried: string, error: string, at: number) =>
  note(
    store,
    store.site === "ss" ? "SS" : "BETA",
    [{ at, manager, by: manager, kind: "other", text: `Tried to ${tried}`, detail: error, refused: true }],
    true,
  );

/** Passes a side bet's answer along, logging it first if it was refused. */
export async function betAnswer(store: AuthStore, manager: string, tried: string, result: AuthResult) {
  if (result.status >= 400)
    await note(
      store,
      "BETS",
      [
        {
          at: Date.now(),
          manager,
          by: manager,
          kind: "bets",
          text: `Tried to ${tried}`,
          detail: String(result.body.error ?? ""),
          refused: true,
        },
      ],
      true,
    );
  return result;
}

/** What kind of device a request came from, in a word or two. Nothing finer, and no address, is kept. */
export function deviceOf(agent: string | undefined): string {
  const a = agent ?? "";
  const known: [RegExp, string][] = [
    [/iPhone/, "an iPhone"],
    [/iPad/, "an iPad"],
    [/Android/, "an Android device"],
    [/Macintosh|Mac OS X/, "a Mac"],
    [/Windows/, "a Windows computer"],
    [/CrOS/, "a Chromebook"],
    [/Linux/, "a Linux computer"],
  ];
  return known.find(([re]) => re.test(a))?.[1] ?? "an unknown device";
}

export type AccountEvent = "signup" | "signup-taken" | "login" | "wrong-password" | "logout" | "reset-link" | "reset" | "password" | "photo" | "photo-removed";

/** Sign-ups, logins and password changes on a manager's account. */
export async function logAccount(store: AuthStore, manager: string, event: AccountEvent, agent?: string) {
  const at = Date.now();
  const from = `From ${deviceOf(agent)}`;
  const entry = (text: string, by: string | null, detail: string | undefined = from, who = manager): ActionDraft => ({
    at,
    manager: who,
    by,
    kind: "account",
    text,
    ...(detail ? { detail } : {}),
  });
  const entries: Record<AccountEvent, ActionDraft[]> = {
    signup: [entry("Created the account", manager)],
    "signup-taken": [entry("Someone tried to sign up as you", null, `${from}. You already have an account.`)],
    login: [entry("Logged in", manager)],
    "wrong-password": [entry("Someone tried to log in to your account with the wrong password", null)],
    logout: [entry("Logged out", manager)],
    "reset-link": [
      {
        ...entry("The commissioner made a password reset link for you", COMMISSIONER, "It works once, for 2 days."),
        ...(manager === COMMISSIONER ? {} : { commish: true as const }),
      },
      ...(manager === COMMISSIONER
        ? []
        : [entry(`Commissioner: Made a password reset link for ${manager}`, COMMISSIONER, "", COMMISSIONER)]),
    ],
    reset: [entry("Set a new password with a reset link", manager, `${from}. Logged out everywhere else.`)],
    password: [entry("Changed the password in Edit profile", manager, `${from}. Logged out everywhere else.`)],
    photo: [entry("Put up a new profile picture", manager)],
    "photo-removed": [entry("Took down the profile picture", manager)],
  };
  await note(store, "ACCOUNT", entries[event], event === "wrong-password" || event === "signup-taken");
}

/** A manager's own log, newest first. */
export async function getActions(store: AuthStore, manager: string): Promise<AuthResult> {
  const lists = await Promise.all(
    ([store.site === "ss" ? "SS" : "BETA", "BETS", "ACCOUNT"] as const).map((l) => store.getActions(l, manager)),
  );
  const entries = lists.flat().reverse();
  // Newest first; entries from the same moment stay in the reverse of the order they happened.
  entries.sort((a, b) => b.at - a.at);
  return { status: 200, body: { entries } };
}

/** What the commissioner changed for a manager lately, for his bell (src/lib/inbox.ts). Only his own. */
export async function getChanges(store: AuthStore, manager: string, now = Date.now()): Promise<AuthResult> {
  const { entries } = (await getActions(store, manager)).body as { entries: ActionEntry[] };
  return {
    status: 200,
    body: { entries: entries.filter((e) => e.commish && now - e.at < INBOX_DAYS * 86_400_000) },
  };
}

/** Every minute: seals what's new, then files it. If it can't be sealed it waits, and the tick's alarm goes off. */
export async function sealActions(store: AuthStore, now = Date.now()): Promise<void> {
  const { seen } = await store.getSockets();
  for (const log of LOGS) {
    // The first time, where every team stands, so the log can be read from there on.
    const started = `actions-${log}`;
    if ((log === "BETA" || log === "SS") && !seen[started]) {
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
