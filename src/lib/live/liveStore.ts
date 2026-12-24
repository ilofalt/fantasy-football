"use client";

import { useSyncExternalStore } from "react";
import { pushAvailable, pushConnected, reconnectPush, subscribePush, type PushMessage } from "@/lib/push/socket";
import { applyLiveDiff, type LiveDiff } from "./diff";
import { keepLast } from "./keep";
import type { LivePoints } from "./types";

// One copy of ESPN's live points (data/live-points.json) for every page: the league site, the beta and
// Second Season. The Matchups tab, the matchup window, the brackets and the player card all read this same
// copy, so they always show the same points: a player's card can never be ahead of his row in the matchup.
//
// It loads the file once, then the scoreboard Lambda sends each change over the page's WebSocket the
// moment ESPN has it (src/lib/live/diff.ts), seconds after the play. A change that doesn't follow from the
// copy here (one went missing) loads the file again. With no connection (the local test servers, or while
// it reconnects) it checks the file every 30 seconds instead. And while a game is on the Lambda writes at
// least once a minute, so after a longer quiet spell it loads the file, and if that has moved on, the
// connection died without saying so: it connects again.

const URL = "/data/live-points.json";
/** Checking the file without a connection. */
const POLL_MS = 30_000;
/** A game is on and nothing has come for this long: the connection is dead. */
const QUIET_MS = 75_000;
/** How often to look at the two above. */
const CHECK_MS = 10_000;
/** CloudFront may still hand out the file before a change for a few seconds (it keeps it 5). */
const RETRY_MS = 5_000;

let current: LivePoints | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let stopPush: (() => void) | undefined;
let inflight: Promise<void> | null = null;
let loadedAt = 0;
/** When the live points last moved on: a change sent, or the file loaded. */
let freshAt = 0;

const time = (s: string | undefined) => Date.parse(s ?? "") || 0;

function set(next: LivePoints | null) {
  if (next === current) return;
  current = next;
  freshAt = Date.now();
  listeners.forEach((l) => l());
}

/** Loads the live file now. Everything showing live points updates together. */
export function refreshLive(): Promise<void> {
  inflight ??= (async () => {
    try {
      loadedAt = Date.now();
      const res = await fetch(URL, { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as LivePoints;
      // Never go backwards: not to an older copy, and not to one with someone's points missing.
      set(keepLast(current, next));
      freshAt = Date.now();
    } catch {
      // No live file (off-season, or ESPN is down): the weekly file's points stand.
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** After a change that didn't follow from this copy: load the file, then lay the change over it if it's older. */
async function catchUpTo(d: LiveDiff, tries = 3): Promise<void> {
  await refreshLive();
  const applied = applyLiveDiff(current, d);
  if (applied) return set(applied);
  if (current && time(current.updatedAt) >= time(d.updatedAt)) return;
  if (tries > 1) setTimeout(() => catchUpTo(d, tries - 1), RETRY_MS);
}

function onMessage(message: PushMessage) {
  if (message.type === "live") {
    refreshLive();
  } else if (message.type === "points") {
    const d = message as unknown as LiveDiff;
    if (current && time(d.updatedAt) <= time(current.updatedAt)) return;
    const applied = applyLiveDiff(current, d);
    if (applied) set(applied);
    else catchUpTo(d);
  }
}

/** A game is on, or should be: one still "not started" here past its kickoff may have started without us hearing. */
const gameOn = (now: number) =>
  !!current &&
  Object.values(current.games).some(
    (g) => g.state === "in" || (g.state === "pre" && !!g.start && time(g.start) <= now),
  );

function check() {
  if (document.visibilityState !== "visible") return;
  const now = Date.now();
  if (!pushAvailable() || !pushConnected()) {
    if (now - loadedAt >= POLL_MS) refreshLive();
  } else if (gameOn(now) && now - freshAt >= QUIET_MS) {
    // Quiet with a game on. If the file has moved on, changes went missing and the connection is dead;
    // if it hasn't, ESPN is just slow (LiveFreshness says so) and the connection is fine.
    const had = current?.updatedAt;
    freshAt = now;
    refreshLive().then(() => {
      if (current?.updatedAt !== had) reconnectPush();
    });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    refreshLive();
    stopPush = subscribePush({ onMessage, onCatchUp: refreshLive });
    timer = setInterval(check, CHECK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      stopPush?.();
    }
  };
}
const noSubscribe = () => () => {};
const read = () => current;
const readNone = () => null;

/** The site's shared live points. `enabled` false (a final or upcoming week) loads nothing. */
export function useLivePoints(enabled = true): LivePoints | null {
  return useSyncExternalStore(enabled ? subscribe : noSubscribe, enabled ? read : readNone, readNone);
}
