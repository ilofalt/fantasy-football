"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import type { TapeRow } from "./data";
import type { Final } from "./finals";
import { DISPLAY, Face, type Look, type linesOf } from "./look";

// What the intros' scenes are made of.

export const fill = { position: "absolute", inset: 0 } as const;
export const center = {
  ...fill,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  px: 3,
} as const;
export const a = (name: string, ms: number, delay = 0, ease = "cubic-bezier(.2,.8,.2,1)") =>
  `${name} ${ms}ms ${ease} ${delay}ms both`;
export const vm = (n: number, max: number) => `min(${n}vmin, ${max}px)`;

export interface Fighter {
  m: string;
  rec: string;
  hasRec: boolean;
  seed: number;
  pf: string;
  line: ReturnType<typeof linesOf>;
}

export interface Data {
  final: Final;
  look: Look;
  A: Fighter;
  B: Fighter;
  week: string;
  tape: TapeRow[];
}

export type Scene = { dur: number; el: ReactNode };

// --- Building blocks -----------------------------------------------------------------------------------

export function T({
  children,
  size,
  max,
  color = "#fff",
  anim,
  sx,
}: {
  children: ReactNode;
  size: number;
  max: number;
  color?: string;
  anim?: string;
  sx?: SxProps<Theme>;
}) {
  return (
    <Box
      sx={[
        {
          fontFamily: DISPLAY,
          fontWeight: 700,
          fontSize: vm(size, max),
          lineHeight: 1,
          textTransform: "uppercase",
          color,
          animation: anim,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}

export function Pic({
  m,
  scene,
  sx,
  inner,
  filter,
}: {
  m: string;
  scene: string;
  sx?: SxProps<Theme>;
  inner?: string;
  filter?: string;
}) {
  return (
    <Box sx={[{ position: "absolute", overflow: "hidden" }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Face manager={m} scene={scene} sx={{ position: "absolute", inset: 0, fontSize: "24vmin", animation: inner, filter }} />
    </Box>
  );
}

export function Flash({ delay = 0, color = "#fff" }: { delay?: number; color?: string }) {
  return (
    <Box
      aria-hidden
      sx={{ ...fill, bgcolor: color, opacity: 0, pointerEvents: "none", zIndex: 4, animation: `ffnFlash 450ms ease-out ${delay}ms forwards` }}
    />
  );
}

export function Smoke() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <Box
          key={i}
          aria-hidden
          sx={{
            position: "absolute",
            left: `${6 + i * 22}%`,
            bottom: "-14%",
            width: "50vmin",
            height: "50vmin",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(210,210,230,.45), transparent 70%)",
            filter: "blur(12px)",
            animation: `ffnSmoke ${2800 + i * 500}ms ease-out ${i * 260}ms infinite both`,
          }}
        />
      ))}
    </>
  );
}

export function Spot({ x }: { x: string }) {
  return (
    <Box
      aria-hidden
      sx={{
        position: "absolute",
        top: 0,
        left: x,
        width: "80vmin",
        ml: "-40vmin",
        height: "100%",
        background: "linear-gradient(180deg, rgba(255,255,255,.3), transparent 88%)",
        clipPath: "polygon(43% 0, 57% 0, 100% 100%, 0 100%)",
        animation: a("ffnFadeIn", 500),
      }}
    />
  );
}

export function Bolt({ color }: { color: string }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 40 200"
      aria-hidden
      sx={{
        position: "absolute",
        left: "50%",
        top: "4%",
        height: "92%",
        width: "8vmin",
        ml: "-4vmin",
        zIndex: 2,
        opacity: 0,
        filter: `drop-shadow(0 0 14px ${color})`,
        animation: "ffnBolt 900ms linear 250ms infinite",
      }}
    >
      <polyline points="24,0 8,78 28,90 10,200" fill="none" stroke={color} strokeWidth="5" strokeLinejoin="bevel" />
    </Box>
  );
}

/** A manager's stats line: "12-2 · 1 seed · 1,634.20 pts". */
export const statLine = (f: Fighter) =>
  [f.hasRec ? f.rec : null, `${f.seed} seed`, `${f.pf} pts`].filter(Boolean).join(" · ");
