"use client";

import { useSyncExternalStore } from "react";
import type { WeekMatchups } from "@/lib/matchups/types";
import type { Results } from "./auto";

// Finished weeks' scores and next week's matchups from the server (/api/league), shared by the Matchups
// tab, the brackets, the points race and the SportsBook. Until it loads (or if it can't), the site's own
// files stand.

export interface League {
  results: Results;
  next: WeekMatchups | null;
}

const EMPTY: League = { results: {}, next: null };
const REFRESH_MS = 5 * 60_000;
let current = EMPTY;
let raw = "";
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

async function refresh() {
  try {
    const res = await fetch("/api/league");
    if (!res.ok) return;
    const text = JSON.stringify(await res.json());
    const next = JSON.parse(text) as Partial<League>;
    if (text === raw || !next.results || typeof next.results !== "object") return;
    raw = text;
    current = { results: next.results, next: next.next ?? null };
    listeners.forEach((l) => l());
  } catch {
    // Offline, or no server: the files stand.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    refresh();
    timer = setInterval(refresh, REFRESH_MS);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) clearInterval(timer);
  };
}

export const useLeague = (): League =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => EMPTY,
  );
