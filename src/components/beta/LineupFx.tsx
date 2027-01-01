"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import type { LineupIssue } from "@/lib/notify/lineup-check";

// The lineup check's animation (src/lib/notify/lineup-check.ts): opened from its note, or with the note coming in
// while My Team is open, every row of the manager's own lineup with something wrong plays it: an empty spot, a
// starter on a bye, ruled Out, or whose team is out of the playoffs: red and blue lights sweep it (picked by
// Isaiah, Dec 2026). With reduced motion it holds still.

export type IssueKind = LineupIssue["kind"];

export const LINEUP_MS = 4400;

interface LineupPlay {
  n: number;
  /** A demo on the first three starters, whatever their lineup (for the picker). */
  demo?: boolean;
}

let playing: LineupPlay | null = null;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
let count = 0;

/** Plays it on every row of your lineup with something wrong (window.ffLineup(true): on the first three starters). */
export function playLineupCheck(demo = false) {
  const p: LineupPlay = { n: ++count, ...(demo ? { demo } : {}) };
  playing = p;
  subs.forEach((f) => f());
  window.setTimeout(() => {
    if (playing !== p) return;
    playing = null;
    subs.forEach((f) => f());
  }, LINEUP_MS);
}

/** The first three starters' kinds in a demo. */
const DEMO: IssueKind[] = ["out", "bye", "empty"];

/**
 * Over a row of My Team (the row places it): the animation while it plays, if the row has something wrong, or in
 * a demo on the first three starters (`index`).
 */
export function LineupOverlay({ issue, index }: { issue: IssueKind | null; index?: number }) {
  const play = useSyncExternalStore(
    subscribe,
    () => playing,
    () => null,
  );
  const kind = play?.demo ? (index !== undefined ? DEMO[index] : undefined) : issue;
  if (!play || !kind) return null;
  return (
    <Box
      key={play.n}
      role="status"
      aria-label={`Lineup check: ${WORDS[kind].toLowerCase()}`}
      data-lineup={kind}
      sx={{ position: "absolute", inset: 0, zIndex: 2, overflow: "hidden", borderRadius: 1, pointerEvents: "none" }}
    >
      <Siren kind={kind} />
    </Box>
  );
}

// ----- The look -----

const STILL = "@media (prefers-reduced-motion: reduce)";

/** What each says. */
const WORDS: Record<IssueKind, string> = {
  empty: "EMPTY SPOT",
  bye: "ON A BYE",
  out: "HE'S OUT",
  gone: "TEAM'S OUT",
};

const words = {
  fontFamily: (t: Theme) => t.typography.h2.fontFamily,
  fontWeight: 800,
  fontSize: { xs: "0.95rem", sm: "1.2rem" },
  lineHeight: 1,
  letterSpacing: "0.05em",
  whiteSpace: "nowrap",
  position: "relative",
} as const;

const aside = {
  position: "relative",
  fontWeight: 800,
  fontStyle: "italic",
  fontSize: { xs: "0.65rem", sm: "0.8rem" },
  whiteSpace: "nowrap",
  display: { xs: "none", sm: "inline" },
} as const;

const fade = (name: string) => ({
  [`@keyframes ${name}`]: { "0%": { opacity: 0 }, "6%, 88%": { opacity: 1 }, "100%": { opacity: 0 } },
  animation: `${name} ${LINEUP_MS}ms ease-in-out both`,
});

const stage = (sx: object, children: ReactNode) => (
  <Box
    sx={{
      position: "absolute",
      inset: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 1,
      overflow: "hidden",
      ...sx,
      [STILL]: { animation: "none" },
    }}
  >
    {children}
  </Box>
);

/** Something moving by keyframes. */
const moving = (name: string, frames: object, sx: object = {}, timing = "ease-out", delay = 0) => ({
  position: "relative",
  [`@keyframes ${name}`]: frames,
  animation: `${name} ${LINEUP_MS}ms ${timing} ${delay}ms both`,
  [STILL]: { animation: "none" },
  ...sx,
});

/** Red and blue lights sweep the row: LINEUP ALERT. */
function Siren({ kind }: { kind: IssueKind }) {
  return stage(
    { background: "#12001f", color: "#fff", textShadow: "0 1px 2px #000", ...fade("ffLuSirenStage") },
    <>
      {(["#ff1744", "#2979ff"] as const).map((c, i) => (
        <Box
          key={c}
          aria-hidden
          sx={{
            position: "absolute",
            top: 0,
            bottom: 0,
            width: "40%",
            background: `radial-gradient(ellipse at center, ${c} 0%, transparent 70%)`,
            opacity: 0.85,
            [`@keyframes ffLuSirenSweep${i}`]: {
              "0%": { left: i ? "100%" : "-40%" },
              "50%": { left: i ? "-40%" : "100%" },
              "100%": { left: i ? "100%" : "-40%" },
            },
            animation: `ffLuSirenSweep${i} 1100ms ease-in-out infinite`,
            [STILL]: { display: "none" },
          }}
        />
      ))}
      <Typography
        component="span"
        sx={moving("ffLuSirenWords", { "0%, 10%": { opacity: 0 }, "18%, 100%": { opacity: 1 } }, words)}
      >
        🚨 {WORDS[kind]}
      </Typography>
      <Typography
        component="span"
        sx={moving("ffLuSirenAside", { "0%, 20%": { opacity: 0 }, "28%, 100%": { opacity: 1 } }, aside)}
      >
        fix it before kickoff
      </Typography>
    </>,
  );
}
