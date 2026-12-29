"use client";

import { useEffect, useState } from "react";
import ButtonBase from "@mui/material/ButtonBase";
import Paper from "@mui/material/Paper";
import Portal from "@mui/material/Portal";
import Typography from "@mui/material/Typography";

// Keeps an open app on the newest version. A phone holds the app in memory for days, and the page in it stays
// the one from when it was opened. So it asks which version is live when you come back to it, and every few
// minutes while it's open, and loads the new one by itself: right away on coming back, or once nobody has
// touched it for a while. It never throws away something you're in the middle of (unsaved): then there's a note
// to tap, and it updates when you're done.

const CHECK_MS = 5 * 60_000;
/** Untouched this long, an open page can update without being in anyone's way. */
const IDLE_MS = 2 * 60_000;
/** If the page that came back wasn't the new version after all, it waits this long before loading again. */
const RETRY_MS = 5 * 60_000;
const TRIED = "ff-update";

const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "";

/** The text boxes someone has typed in since the page loaded. */
const typed = new Set<HTMLInputElement | HTMLTextAreaElement>();

const windows = () =>
  [...document.querySelectorAll('[role="dialog"], .MuiDrawer-root, .MuiDialog-root')].filter(
    // A sheet that's closed can still be on the page, hidden.
    (d) => !d.closest(".MuiModal-hidden") && !d.closest('[style*="visibility: hidden"]'),
  );

/** Something would be lost by loading the page again: typed text, an open form, or moves marked data-unsaved. */
export const unsaved = () =>
  [...typed].some((el) => el.isConnected && el.value !== "") ||
  !!document.querySelector("[data-unsaved]") ||
  windows().some((d) => d.querySelector("input, textarea, select, [role=combobox]"));

/** Whether loading the page for `build` was already tried a moment ago. Also true if that can't be remembered. */
function triedLately(build: string, now: number): boolean {
  try {
    const [was, at] = (sessionStorage.getItem(TRIED) ?? "").split("|");
    if (was === build && now - Number(at) < RETRY_MS) return true;
    sessionStorage.setItem(TRIED, `${build}|${now}`);
    return false;
  } catch {
    return true;
  }
}

/** `build` and `reload` are for the tests. */
export default function AppUpdate({ build = BUILD, reload = () => window.location.reload() }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!build) return;
    let live = build;
    let touched = Date.now();
    let checked = Date.now();
    /** Loads the new version if there is one and nothing's in the way. */
    const update = (cameBack: boolean) => {
      if (live === build || document.visibilityState !== "visible") return;
      const now = Date.now();
      const free = !unsaved() && (cameBack || (now - touched >= IDLE_MS && !windows().length));
      if (free && !triedLately(live, now)) reload();
      else setReady(true);
    };
    const check = async (cameBack: boolean) => {
      checked = Date.now();
      try {
        const res = await fetch("/version.json", { cache: "no-store" });
        const found = res.ok ? ((await res.json()) as { build?: string }).build : null;
        if (found) live = found;
      } catch {
        // Offline: the next check finds it.
      }
      // Unless he's started using it while this was loading.
      update(cameBack && touched < checked);
    };
    const onShow = () => {
      if (document.visibilityState === "visible") void check(true);
    };
    // Kept by the browser and brought back as it was (the back button).
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) void check(true);
    };
    const onTouch = () => {
      touched = Date.now();
    };
    const onType = (e: Event) => {
      onTouch();
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) typed.add(e.target);
    };
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (live === build && Date.now() - checked >= CHECK_MS) void check(false);
      else update(false);
    }, 15_000);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("input", onType, true);
    for (const t of ["pointerdown", "keydown", "wheel"]) document.addEventListener(t, onTouch, true);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("input", onType, true);
      for (const t of ["pointerdown", "keydown", "wheel"]) document.removeEventListener(t, onTouch, true);
    };
  }, [build, reload]);

  if (!ready) return null;
  return (
    <Portal>
      <Paper
        elevation={6}
        role="status"
        sx={{
          position: "fixed",
          left: "50%",
          transform: "translateX(-50%)",
          top: "calc(12px + env(safe-area-inset-top))",
          zIndex: (theme) => theme.zIndex.tooltip,
          borderRadius: 99,
          overflow: "hidden",
          border: 1,
          borderColor: "primary.main",
        }}
      >
        <ButtonBase onClick={() => reload()} sx={{ px: 2, py: 1, whiteSpace: "nowrap" }}>
          <Typography component="span" sx={{ fontSize: "0.9rem" }}>
            <strong>Update ready.</strong> Tap to load it
          </Typography>
        </ButtonBase>
      </Paper>
    </Portal>
  );
}
