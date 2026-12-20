"use client";

import { useSyncExternalStore } from "react";
import type { LivePoints } from "./types";

// One copy of ESPN's live points (data/live-points.json) for the whole league site. The Matchups
// tab, the matchup window, the brackets and the player card all read this same copy, so they always
// show the same points: a player's card can never be a minute ahead of his row in the matchup.
// While anything is showing live points it refreshes every 30 seconds (the file's cache time), when
// the page comes back into view, and whenever a player card opens.

const URL = "/data/live-points.json";
const REFRESH_MS = 30_000;

let current: LivePoints | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let inflight: Promise<void> | null = null;

const updatedAt = (l: LivePoints | null) => (l ? Date.parse(l.updatedAt) || 0 : 0);

/**
 * Points never drop off: a player or defense in the last file who's missing from the new one (ESPN
 * skipped his game for a minute) keeps his last points. A new week starts clean.
 */
export function keepMissing(prev: LivePoints | null, next: LivePoints | null): LivePoints | null {
  if (!next) return prev;
  if (!prev || prev.week !== next.week || prev.season !== next.season || prev.seasonType !== next.seasonType) return next;
  const players = { ...next.players };
  const defenses = { ...next.defenses };
  let kept = false;
  for (const [k, p] of Object.entries(prev.players))
    if (!(k in players)) {
      players[k] = p;
      kept = true;
    }
  for (const [k, d] of Object.entries(prev.defenses))
    if (!(k in defenses)) {
      defenses[k] = d;
      kept = true;
    }
  return kept ? { ...next, players, defenses } : next;
}

/** Loads the live file now. Everything showing live points updates together. */
export function refreshLive(): Promise<void> {
  inflight ??= (async () => {
    try {
      const res = await fetch(URL, { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as LivePoints;
      // A cached copy can be older than the one already shown; never go backwards.
      if (current && updatedAt(next) < updatedAt(current)) return;
      current = keepMissing(current, next) ?? next;
      listeners.forEach((l) => l());
    } catch {
      // No live file (off-season, or ESPN is down): the weekly file's points stand.
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

const onVisible = () => {
  if (document.visibilityState === "visible") refreshLive();
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    refreshLive();
    timer = setInterval(refreshLive, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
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
