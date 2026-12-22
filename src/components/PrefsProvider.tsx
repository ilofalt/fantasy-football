"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { mergePrefs } from "@/lib/prefs/merge";
import type { Prefs } from "@/lib/prefs/types";
import { useAuth } from "./AuthProvider";

// A manager's settings that follow them from device to device (src/lib/prefs/types.ts): watch lists,
// what they've read in the chats and the inbox, and the notices and recap they've closed. They're
// loaded once after login and saved to the server a moment after they change. What this browser kept
// before they moved to the server is sent up the first time.

interface PrefsValue {
  prefs: Prefs;
  /** False until the manager's settings have loaded (or there's nobody logged in). */
  loaded: boolean;
  /** Changes some settings. Times only move forward; lists by league replace that league's list. */
  save: (patch: Prefs) => void;
}

const PrefsContext = createContext<PrefsValue>({ prefs: {}, loaded: true, save: () => {} });
export const usePrefs = () => useContext(PrefsContext);

const SAVE_AFTER_MS = 800;

/** What this browser kept before settings moved to the server (Dec 2026). */
function keptHere(manager: string): Prefs {
  const read = (key: string) => {
    try {
      const v = localStorage.getItem(key);
      return v === null ? undefined : JSON.parse(v);
    } catch {
      return undefined;
    }
  };
  const out: Prefs = {};
  const watch = read(`beta-watch-${manager}`);
  if (Array.isArray(watch) && watch.length) out.watch = { beta: watch };
  const notices = read(`beta-notices-closed-${manager}`);
  if (Array.isArray(notices) && notices.length) out.notices = { beta: notices };
  const chatRead = Object.fromEntries(
    (["beta", "ss"] as const)
      .map((api) => [api, Number(read(`ff-${api}-chat-read:${manager}`)) || 0])
      .filter(([, at]) => at),
  );
  if (Object.keys(chatRead).length) out.chatRead = chatRead;
  const recap = read("ff:recap-dismissed");
  if (recap && typeof recap[manager] === "number") out.recapSeen = recap[manager];
  return out;
}

/** Only what the server doesn't have yet. */
function missing(server: Prefs, local: Prefs): Prefs {
  const out: Prefs = {};
  if (local.watch?.beta && !server.watch?.beta) out.watch = { beta: local.watch.beta };
  if (local.notices?.beta && !server.notices?.beta) out.notices = { beta: local.notices.beta };
  if (local.chatRead) out.chatRead = local.chatRead;
  if (local.recapSeen !== undefined) out.recapSeen = local.recapSeen;
  return out;
}

async function post(patch: Prefs): Promise<Prefs | null> {
  try {
    const res = await fetch("/api/prefs", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    return res.ok ? ((await res.json()).prefs as Prefs) : null;
  } catch {
    return null;
  }
}

export default function PrefsProvider({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const manager = user?.manager ?? null;
  const [state, setState] = useState<{ for: string | null; prefs: Prefs; loaded: boolean }>({
    for: null,
    prefs: {},
    loaded: false,
  });
  const pending = useRef<Prefs>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    clearTimeout(timer.current);
    pending.current = {};
    if (!manager) {
      Promise.resolve().then(() => !cancelled && setState({ for: null, prefs: {}, loaded: true }));
      return;
    }
    (async () => {
      let server: Prefs = {};
      try {
        const res = await fetch("/api/prefs", { credentials: "same-origin" });
        if (res.ok) server = ((await res.json()).prefs ?? {}) as Prefs;
      } catch {
        // Offline: this visit starts from what this browser kept, and saving tries again on the next change.
      }
      const up = missing(server, keptHere(manager));
      const prefs = { ...server, ...mergePrefs(server, up) };
      if (cancelled) return;
      setState({ for: manager, prefs, loaded: true });
      if (Object.keys(up).length) post(up);
    })();
    return () => {
      cancelled = true;
    };
  }, [manager, ready]);

  const save = useCallback(
    (patch: Prefs) => {
      if (!manager) return;
      setState((s) => (s.for === manager ? { ...s, prefs: { ...s.prefs, ...mergePrefs(s.prefs, patch) } } : s));
      pending.current = { ...pending.current, ...mergePrefs(pending.current, patch) };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const send = pending.current;
        pending.current = {};
        post(send);
      }, SAVE_AFTER_MS);
    },
    [manager],
  );

  // Anything still waiting goes out when the page is hidden or closed.
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState !== "hidden" || !Object.keys(pending.current).length) return;
      clearTimeout(timer.current);
      const body = JSON.stringify(pending.current);
      pending.current = {};
      fetch("/api/prefs", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    };
    document.addEventListener("visibilitychange", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      // And when this goes away (a new login, or the page leaving).
      clearTimeout(timer.current);
      if (Object.keys(pending.current).length) post(pending.current);
      pending.current = {};
    };
  }, []);

  const value = useMemo<PrefsValue>(
    () => ({
      prefs: state.for === manager ? state.prefs : {},
      loaded: ready && state.loaded && state.for === manager,
      save,
    }),
    [state, manager, ready, save],
  );
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}
