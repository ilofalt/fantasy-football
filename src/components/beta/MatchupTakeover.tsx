"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import type { TakeoverSound } from "@/lib/notify/sound";
import { useRecap } from "../WeeklyRecap";

// A moment that takes over all of a manager's starters on the matchup screen for a few seconds: his game is
// decided (clinched, or it's over) or the week's over and he had its top or lowest score. Row by row, a slab
// with the moment's emoji slides over each starter (picked by Isaiah, Dec 2026), then its words over them all. It plays when its
// notification comes in with the matchup on screen, or as the matchup opens from it (?fx=, MomentFx.tsx).

const STILL = "@media (prefers-reduced-motion: reduce)";

type TakeoverMoment = TakeoverSound;

const THEME: Record<TakeoverMoment, { icon: string; head: string; sub: string; color: string; back: string }> = {
  clinched: { icon: "🔒", head: "CLINCHED", sub: "We got him.", color: "#00e676", back: "#03210f" },
  dead: { icon: "⚰️", head: "IT'S OVER", sub: "Don't try it.", color: "#e0e0e0", back: "#0c0c0c" },
  high: { icon: "😤", head: "OVER 9000!!", sub: "Top score of the week", color: "#ffd600", back: "#2a2200" },
  low: { icon: "🤓", head: "erm… what the sigma", sub: "Lowest score of the week", color: "#b388ff", back: "#160d2b" },
};

const MS = 4200;

interface Playing {
  moment: TakeoverMoment;
  /** Whose starters: null for the viewer's own. */
  manager: string | null;
  n: number;
}

let listeners: ((p: Playing) => void)[] = [];
/** One waiting for its matchup to come up (opened from its notification). */
let pending: Playing | null = null;
let count = 0;

/**
 * Plays it over `manager`'s starters (null: the viewer's own), now if his matchup is on screen, and with `wait`
 * when it opens if it isn't yet.
 */
export function playTakeover(
  moment: TakeoverMoment,
  manager: string | null,
  { wait = false }: { wait?: boolean } = {},
) {
  const p = { moment, manager, n: ++count };
  if (wait) pending = p;
  for (const l of listeners) l(p);
}

/** Over one side of the starters (Matchups.tsx's Lineups): plays when it's for that side's manager. */
export function Takeover({
  manager,
  mine,
  side,
  rows,
}: {
  manager: string;
  /** The viewer's own team. */
  mine: boolean;
  side: "left" | "right";
  rows: number;
}) {
  const [on, setOn] = useState<Playing | null>(null);
  // The weekly recap pops up over the matchup once a week: one waiting plays once that's closed.
  const { isOpen: recapOpen } = useRecap();
  useEffect(() => {
    const ours = (p: Playing) => (p.manager === null ? mine : p.manager.toLowerCase() === manager.toLowerCase());
    const hear = (p: Playing) => {
      if (!ours(p)) return;
      if (pending === p) pending = null;
      setOn(p);
    };
    listeners.push(hear);
    const waiting = pending;
    // Once the matchup has drawn.
    const t = waiting && !recapOpen && ours(waiting) ? window.setTimeout(() => hear(waiting), 700) : undefined;
    return () => {
      window.clearTimeout(t);
      listeners = listeners.filter((l) => l !== hear);
    };
  }, [manager, mine, recapOpen]);
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setOn((x) => (x === on ? null : x)), MS);
    return () => window.clearTimeout(t);
  }, [on]);
  if (!on) return null;
  const th = THEME[on.moment];
  return (
    <Box
      key={on.n}
      role="status"
      aria-live="polite"
      data-takeover={on.moment}
      sx={{
        position: "absolute",
        top: 0,
        bottom: 0,
        [side]: 0,
        width: { xs: "calc(50% - 1.15rem)", sm: "calc(50% - 1.6rem)" },
        zIndex: 4,
        overflow: "hidden",
        pointerEvents: "none",
        borderRadius: 1,
      }}
    >
      <Domino th={th} rows={rows} side={side} />
    </Box>
  );
}

interface Look {
  th: (typeof THEME)[TakeoverMoment];
  rows: number;
  side: "left" | "right";
}

const headFont = (t: Theme) => t.typography.h2.fontFamily;
/** The big words in the middle, slamming in. */
const Words = ({ th, delay = 0, sx = {} }: { th: Look["th"]; delay?: number; sx?: object }) => (
  <Box
    sx={{
      position: "absolute",
      inset: 0,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      px: 1,
      ...sx,
    }}
  >
    <Typography
      sx={{
        fontFamily: headFont,
        fontWeight: 900,
        fontSize: { xs: "1.6rem", sm: "2.4rem" },
        lineHeight: 1,
        color: th.color,
        textShadow: `0 0 16px ${th.color}99, 0 3px 6px #000`,
        "@keyframes ffTkWords": {
          "0%": { transform: "scale(2.6)", opacity: 0 },
          "10%": { transform: "scale(.92)", opacity: 1 },
          "15%, 100%": { transform: "scale(1)", opacity: 1 },
        },
        animation: `ffTkWords ${MS - delay}ms ease-out ${delay}ms both`,
        [STILL]: { animation: "none" },
      }}
    >
      {th.head}
    </Typography>
    <Typography
      sx={{
        mt: 0.75,
        color: "#fff",
        fontWeight: 700,
        fontStyle: "italic",
        fontSize: { xs: "0.8rem", sm: "1rem" },
        // Under the big words, once they've landed.
        "@keyframes ffTkSub": { "0%, 8%": { opacity: 0 }, "16%, 100%": { opacity: 1 } },
        animation: `ffTkSub ${MS - delay}ms ease-out ${delay}ms both`,
        [STILL]: { animation: "none" },
      }}
    >
      {th.sub}
    </Typography>
  </Box>
);
/** In, hold, out: the whole takeover. */
const stage = (name: string) => ({
  [`@keyframes ${name}`]: {
    "0%": { opacity: 0 },
    "5%, 88%": { opacity: 1 },
    "100%": { opacity: 0 },
  },
  animation: `${name} ${MS}ms ease-in-out both`,
});

/** Row by row, top to bottom, a slab with the emoji slides over each starter; then the words over them all. */
function Domino({ th, rows, side }: Look) {
  return (
    <Box sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", ...stage("ffTkDomino") }}>
      {Array.from({ length: rows }, (_, i) => (
        <Box
          key={i}
          sx={{
            flex: 1,
            borderBottom: `1px solid ${th.color}55`,
            display: "flex",
            alignItems: "center",
            justifyContent: side === "left" ? "flex-end" : "flex-start",
            px: 1,
            fontSize: "1.4rem",
            background: `linear-gradient(${side === "left" ? 90 : 270}deg, ${th.back}, ${th.back}ee 60%, ${th.color}55)`,
            "@keyframes ffTkSlab": {
              "0%": { transform: `translateX(${side === "left" ? -105 : 105}%)` },
              "100%": { transform: "translateX(0)" },
            },
            animation: `ffTkSlab 260ms cubic-bezier(.2,.9,.3,1.2) ${i * 110}ms both`,
            [STILL]: { animation: "none" },
          }}
        >
          {th.icon}
        </Box>
      ))}
      <Words th={th} delay={rows * 110 + 200} sx={{ bgcolor: "rgba(0,0,0,.35)" }} />
    </Box>
  );
}
