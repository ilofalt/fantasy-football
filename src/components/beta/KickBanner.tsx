"use client";

import { useEffect, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import type { LongPlay } from "@/lib/live/play";

// A 50+ yard field goal's banner on its row (picked by Isaiah, Dec 2026): the ball sails through the uprights,
// fireworks go off over them, and the yards count up. MomentBanners.tsx has the others.

const STILL = "@media (prefers-reduced-motion: reduce)";
export const LONG_MS = 4800;

const words = {
  fontFamily: (t: Theme) => t.typography.h2.fontFamily,
  fontWeight: 800,
  fontSize: { xs: "1rem", sm: "1.25rem" },
  lineHeight: 1,
  letterSpacing: "0.04em",
  whiteSpace: "nowrap",
  position: "relative",
} as const;

/** Counts up to `to` over `ms`, like a scoreboard. */
function Count({ to, ms = 1200, delay = 0 }: { to: number; ms?: number; delay?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / ms));
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, delay]);
  return <>{n}</>;
}

const pts = (points: number) =>
  points > 0 ? (
    <Typography
      component="span"
      sx={{ position: "relative", fontWeight: 800, fontSize: { xs: "0.75rem", sm: "0.9rem" } }}
    >
      +{points} pts
    </Typography>
  ) : null;

/** The row's banner: in from the left, held, off to the right; `shake` jolts it as it lands. */
function Shell({
  back,
  color,
  children,
  shake = false,
}: {
  back: string;
  color: string;
  children: ReactNode;
  shake?: boolean;
}) {
  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 0.75,
        color,
        textShadow: "0 1px 3px rgba(0,0,0,.8)",
        background: back,
        overflow: "hidden",
        "@keyframes ffLbIn": {
          "0%": { clipPath: "inset(0 100% 0 0)" },
          "6%, 86%": { clipPath: "inset(0 0 0 0)" },
          "96%, 100%": { clipPath: "inset(0 0 0 100%)" },
        },
        "@keyframes ffLbShake": {
          "0%, 20%, 44%, 100%": { transform: "translate(0)" },
          "23%, 31%, 39%": { transform: "translate(-5px, 2px)" },
          "27%, 35%": { transform: "translate(5px, -2px)" },
        },
        animation: `ffLbIn ${LONG_MS}ms ease-in-out both${shake ? `, ffLbShake ${LONG_MS}ms linear both` : ""}`,
        [STILL]: { animation: "none" },
      }}
    >
      {children}
    </Box>
  );
}

/** Something moving across the row by keyframes of `left`/`transform`. */
const Mover = ({
  name,
  frames,
  ms,
  delay = 0,
  size = "1.4rem",
  children,
  ease = "ease-in-out",
  sx = {},
}: {
  name: string;
  frames: Record<string, object>;
  ms: number;
  delay?: number;
  size?: string;
  children: ReactNode;
  ease?: string;
  sx?: object;
}) => (
  <Box
    component="span"
    aria-hidden
    sx={{
      position: "absolute",
      top: "50%",
      lineHeight: 1,
      fontSize: size,
      [`@keyframes ${name}`]: frames,
      animation: `${name} ${ms}ms ${ease} ${delay}ms both`,
      [STILL]: { display: "none" },
      ...sx,
    }}
  >
    {children}
  </Box>
);

/** Pops in big and settles. */
const pop = (name: string, delay: number) => ({
  [`@keyframes ${name}`]: {
    "0%": { transform: "scale(.2)", opacity: 0 },
    [`${Math.round((delay / LONG_MS) * 100)}%`]: { transform: "scale(.2)", opacity: 0 },
    [`${Math.round((delay / LONG_MS) * 100) + 6}%`]: { transform: "scale(1.3)", opacity: 1 },
    [`${Math.round((delay / LONG_MS) * 100) + 10}%, 100%`]: { transform: "scale(1)", opacity: 1 },
  },
  animation: `${name} ${LONG_MS}ms ease-out both`,
  [STILL]: { animation: "none" },
});

const Uprights = ({ right = "8%" }: { right?: string }) => (
  <Box
    aria-hidden
    sx={{
      position: "absolute",
      right,
      top: "12%",
      bottom: "12%",
      width: 26,
      borderLeft: "3px solid #ffd600",
      borderRight: "3px solid #ffd600",
      "&::after": {
        content: '""',
        position: "absolute",
        left: -3,
        right: -3,
        top: "62%",
        borderTop: "3px solid #ffd600",
      },
    }}
  />
);

/** The ball sails through, fireworks go off over the uprights, and the yards count up. */
export function KickBanner({ play }: { play: LongPlay }) {
  return (
    <Shell back="linear-gradient(#07152e, #0d2b52)" color="#fff">
      <Uprights />
      <Mover
        name="ffFwBall"
        ms={1300}
        delay={200}
        size="1.1rem"
        frames={{
          "0%": { left: "-5%", transform: "translateY(60%) rotate(0) scale(1.2)" },
          "55%": { transform: "translateY(-100%) rotate(540deg) scale(.8)" },
          "100%": { left: "89%", transform: "translateY(-60%) rotate(900deg) scale(.5)" },
        }}
      >
        🏈
      </Mover>
      {[
        ["84%", 1500],
        ["92%", 1750],
        ["76%", 2000],
      ].map(([x, d]) => (
        <Box
          key={x}
          component="span"
          aria-hidden
          sx={{
            position: "absolute",
            left: x,
            top: "50%",
            fontSize: "1.6rem",
            lineHeight: 1,
            "@keyframes ffFwPop": {
              "0%": { transform: "translate(-50%, -50%) scale(0)", opacity: 0 },
              "20%": { transform: "translate(-50%, -50%) scale(1.4)", opacity: 1 },
              "100%": { transform: "translate(-50%, -50%) scale(1.8)", opacity: 0 },
            },
            animation: `ffFwPop 900ms ease-out ${d}ms 2 both`,
            [STILL]: { display: "none" },
          }}
        >
          🎆
        </Box>
      ))}
      <Typography component="span" sx={{ ...words, ...pop("ffFwWords", 1400), color: "#ffd740" }}>
        <Count to={play.yards ?? 0} delay={200} ms={1300} />
        -YD FG! IT&apos;S GOOD!
      </Typography>
      {pts(play.points)}
    </Shell>
  );
}
