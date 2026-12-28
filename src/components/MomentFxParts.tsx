"use client";

import type { CSSProperties, ReactNode } from "react";
import Box from "@mui/material/Box";

// The pieces the full-screen moment animation (MomentFx.tsx) is made of.

export const STILL = "@media (prefers-reduced-motion: reduce)";

export interface Look {
  /** The big words. */
  head: string;
  /** Small words under them (the meme). */
  sub?: string;
  color: string;
  /** The backdrop. */
  back: string;
  ms: number;
  /** What moves: the emoji and everything around it. */
  art: (ms: number) => ReactNode;
}

export function rain(chars: string[], n: number, ms: number, up = false) {
  return Array.from({ length: n }, (_, i) => {
    const left = (i * 37) % 100;
    const delay = (i * 173) % Math.max(400, ms - 1400);
    const dur = 1200 + ((i * 97) % 900);
    return (
      <Box
        key={`r${i}`}
        component="span"
        aria-hidden
        style={{ left: `${left}%`, animationDelay: `${delay}ms`, animationDuration: `${dur}ms` } as CSSProperties}
        sx={{
          position: "absolute",
          top: up ? "auto" : "-8%",
          bottom: up ? "-8%" : "auto",
          fontSize: `${1.2 + ((i * 13) % 10) / 10}rem`,
          "@keyframes ffFxFall": {
            from: { transform: "translateY(0) rotate(0deg)", opacity: 1 },
            to: { transform: "translateY(115vh) rotate(540deg)", opacity: 0.8 },
          },
          "@keyframes ffFxRise": {
            from: { transform: "translateY(0) scale(.6)", opacity: 0.9 },
            to: { transform: "translateY(-70vh) scale(1.3)", opacity: 0 },
          },
          animationName: up ? "ffFxRise" : "ffFxFall",
          animationTimingFunction: up ? "ease-out" : "linear",
          animationFillMode: "both",
          [STILL]: { display: "none" },
        }}
      >
        {chars[i % chars.length]}
      </Box>
    );
  });
}
/**
 * One emoji (or anything) moving by its own keyframes, centred at (x, y) in % of the screen. `frames` are
 * transforms, applied after centring it, by percent of the animation: { "0%": "scale(0)", "20%": "scale(1)" }.
 */
export function move(
  key: string,
  char: ReactNode,
  size: string,
  ms: number,
  frames: Record<string, string | { t?: string; o?: number; f?: string }>,
  at: { x?: number; y?: number; delay?: number; ease?: string; repeat?: number | "infinite"; dur?: number } = {},
) {
  const name = `ffFxM${key.replace(/[^a-zA-Z0-9]/g, "")}`;
  const keyframes = Object.fromEntries(
    Object.entries(frames).map(([pct, f]) => {
      const v = typeof f === "string" ? { t: f } : f;
      return [
        pct,
        {
          transform: `translate(-50%, -50%) ${v.t ?? ""}`,
          ...(v.o !== undefined && { opacity: v.o }),
          ...(v.f !== undefined && { filter: v.f }),
        },
      ];
    }),
  );
  return (
    <Box
      key={key}
      component="span"
      aria-hidden
      sx={{
        position: "absolute",
        left: `${at.x ?? 50}%`,
        top: `${at.y ?? 38}%`,
        fontSize: size,
        lineHeight: 1,
        whiteSpace: "nowrap",
        [`@keyframes ${name}`]: keyframes,
        animation: `${name} ${at.dur ?? ms}ms ${at.ease ?? "ease-out"} ${at.delay ?? 0}ms ${at.repeat ?? 1} both`,
        [STILL]: { animation: "none", transform: "translate(-50%, -50%)" },
      }}
    >
      {char}
    </Box>
  );
}

/** Sun rays turning behind the art. */
export const rays = (key: string, ms: number, color: string, opacity = 0.15) => (
  <Box
    key={key}
    aria-hidden
    sx={{
      position: "absolute",
      left: "50%",
      top: "38%",
      width: "220vmax",
      height: "220vmax",
      opacity,
      background: `repeating-conic-gradient(${color} 0deg 9deg, transparent 9deg 22deg)`,
      "@keyframes ffFxRays": {
        from: { transform: "translate(-50%, -50%) rotate(0)" },
        to: { transform: "translate(-50%, -50%) rotate(90deg)" },
      },
      animation: `ffFxRays ${ms}ms linear both`,
      [STILL]: { animation: "none", transform: "translate(-50%, -50%)" },
    }}
  />
);
