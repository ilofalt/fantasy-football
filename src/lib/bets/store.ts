"use client";

import { useEffect, useSyncExternalStore } from "react";
import { subscribePush } from "@/lib/push/socket";
import { fetchBets, type BetsResponse } from "./client";
import type { Bet } from "./types";

// Every bet, shared by the SportsBook, the inbox and the bets posted in the league chat, so a bet taken
// in one shows as taken in the others. The server sends open pages a note whenever a bet changes
// (lambda/auth/bets.ts), and the bets load again; they also load again when the page catches up after
// being away.

export interface BetsSnapshot {
  bets: Bet[] | null;
  error: string | null;
}

const EMPTY: BetsSnapshot = { bets: null, error: null };
let current = EMPTY;
const listeners = new Set<() => void>();
let users = 0;
let stop: (() => void) | null = null;
let loading: Promise<void> | null = null;

/** Takes an answer from the server (a load, or the bets as they stand after an action). True if it worked. */
export function applyBets(res: BetsResponse): boolean {
  current = res.error !== undefined ? { ...current, error: res.error } : { bets: res.bets, error: null };
  listeners.forEach((l) => l());
  return res.error === undefined;
}

export function reloadBets(): Promise<void> {
  loading ??= fetchBets()
    .then((res) => void applyBets(res))
    .finally(() => (loading = null));
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The bets, loaded while anything that uses them is on screen and `on` (someone is logged in). */
export function useBets(on: boolean): BetsSnapshot {
  useEffect(() => {
    if (!on) return;
    if (users++ === 0) {
      reloadBets();
      stop = subscribePush({ onMessage: (m) => m.type === "bets" && void reloadBets(), onCatchUp: reloadBets });
    }
    return () => {
      if (--users > 0) return;
      stop?.();
      stop = null;
      // Nothing's watching for changes now, so what's here could go stale: the next one to look loads them.
      current = EMPTY;
    };
  }, [on]);
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => EMPTY,
  );
}
