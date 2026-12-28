"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import type { LongPlay } from "@/lib/live/play";
import { KickBanner, LONG_MS } from "./KickBanner";

export { LONG_MS };

// The banners on a player's row besides the touchdown, 20-yard play and mistake ones (LivePlay.tsx): a 50+ yard
// touchdown or a pick-six (on fire, like NBA Jam's "he's heating up"), a 50+ yard field goal (fireworks over the
// uprights, KickBanner.tsx), and a touchdown the other team scores on you (dark, and the row shakes).

const STILL = "@media (prefers-reduced-motion: reduce)";

/** How long each is up. */
export const AGAINST_MS = 4200;

const words = {
  fontFamily: (t: Theme) => t.typography.h2.fontFamily,
  fontWeight: 700,
  fontSize: { xs: "0.95rem", sm: "1.15rem" },
  lineHeight: 1,
  letterSpacing: "0.04em",
  whiteSpace: "nowrap",
} as const;
const pts = (points: number) =>
  points > 0 ? (
    <Typography
      component="span"
      sx={{ fontWeight: 800, fontSize: { xs: "0.75rem", sm: "0.9rem" }, fontVariantNumeric: "tabular-nums" }}
    >
      +{points} pts
    </Typography>
  ) : null;

/** Slides in from the left, holds, and clears off to the right. */
const sweep = (name: string, ms: number) => ({
  [`@keyframes ${name}`]: {
    "0%": { clipPath: "inset(0 100% 0 0)" },
    "8%, 84%": { clipPath: "inset(0 0 0 0)" },
    "95%, 100%": { clipPath: "inset(0 0 0 100%)" },
  },
  animation: `${name} ${ms}ms ease-in-out both`,
});

/** Flames along the bottom of the fire banner: where each is (%), how big, and when it flickers. */
const FLAMES = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 7.3) % 100,
  size: 0.9 + ((i * 37) % 7) / 10,
  delay: (i * 131) % 700,
}));

/** A 50+ yard touchdown, a pick-six, or a 50+ yard field goal (KickBanner.tsx). */
export function LongBanner({ play }: { play: LongPlay }) {
  if (play.what === "fg") return <KickBanner play={play} />;
  const label = play.what === "pick6" ? "PICK-SIX!" : `${play.yards}-YD TD!`;
  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 0.75,
        color: "#fff8e1",
        textShadow: "0 0 6px #ff6d00, 0 1px 2px rgba(0,0,0,.7)",
        overflow: "hidden",
        background: "linear-gradient(0deg, #ff3d00 0%, #ff9100 45%, #3e0d00 100%)",
        backgroundSize: "100% 200%",
        "@keyframes ffFireGlow": {
          "0%, 100%": { backgroundPosition: "0 0%" },
          "50%": { backgroundPosition: "0 40%" },
        },
        ...sweep("ffFireBanner", LONG_MS),
        animation: `ffFireBanner ${LONG_MS}ms ease-in-out both, ffFireGlow 600ms ease-in-out infinite`,
        [STILL]: { animation: "none" },
      }}
    >
      {FLAMES.map((f, i) => (
        <Box
          key={i}
          component="span"
          aria-hidden
          sx={{
            position: "absolute",
            bottom: "-30%",
            left: `${f.left}%`,
            fontSize: `${f.size}rem`,
            lineHeight: 1,
            opacity: 0.85,
            "@keyframes ffFlame": {
              "0%": { transform: "translateY(30%) scale(.7)", opacity: 0 },
              "30%": { opacity: 0.9 },
              "100%": { transform: "translateY(-120%) scale(1.1)", opacity: 0 },
            },
            animation: `ffFlame 900ms ease-out ${f.delay}ms infinite`,
            [STILL]: { display: "none" },
          }}
        >
          🔥
        </Box>
      ))}
      <Typography
        component="span"
        sx={{
          ...words,
          position: "relative",
          "@keyframes ffFirePop": {
            "0%, 6%": { transform: "scale(0.3) rotate(-8deg)" },
            "14%": { transform: "scale(1.25) rotate(3deg)" },
            "20%, 100%": { transform: "scale(1) rotate(0)" },
          },
          animation: `ffFirePop ${LONG_MS}ms ease-out both`,
          [STILL]: { animation: "none" },
        }}
      >
        🔥 {label}
      </Typography>
      <Typography
        component="span"
        sx={{
          position: "relative",
          fontWeight: 800,
          fontStyle: "italic",
          fontSize: { xs: "0.65rem", sm: "0.8rem" },
          display: { xs: "none", sm: "inline" },
        }}
      >
        HE&apos;S ON FIRE
      </Typography>
      <Box component="span" sx={{ position: "relative" }}>
        {pts(play.points)}
      </Box>
    </Box>
  );
}

/**
 * The other team's touchdown, on your own matchup: black and purple, a slow red "TOUCHDOWN" with a devil, and
 * the row shakes as it lands. `yards` for a long one, `pick6` for a pick-six.
 */
export function AgainstBanner({ points, long }: { points: number; long?: LongPlay | null }) {
  const label = long?.what === "pick6" ? "PICK-SIX" : long?.yards ? `${long.yards}-YD TD` : "TOUCHDOWN";
  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 0.75,
        color: "#ff1744",
        textShadow: "0 0 8px rgba(255,23,68,.6), 0 1px 2px #000",
        background: "radial-gradient(ellipse at center, #2a0838 0%, #0b0010 75%)",
        ...sweep("ffAgainstBanner", AGAINST_MS),
        "@keyframes ffAgainstShake": {
          "0%, 8%, 30%, 100%": { transform: "translateX(0)" },
          "11%, 19%, 27%": { transform: "translateX(-4px)" },
          "15%, 23%": { transform: "translateX(4px)" },
        },
        animation: `ffAgainstBanner ${AGAINST_MS}ms ease-in-out both, ffAgainstShake ${AGAINST_MS}ms linear both`,
        [STILL]: { animation: "none" },
      }}
    >
      <Typography component="span" sx={{ fontSize: { xs: "1rem", sm: "1.2rem" }, lineHeight: 1 }}>
        😈
      </Typography>
      <Typography
        component="span"
        sx={{
          ...words,
          "@keyframes ffAgainstDun": {
            "0%, 10%": { letterSpacing: "0.5em", opacity: 0 },
            "24%, 100%": { letterSpacing: "0.04em", opacity: 1 },
          },
          animation: `ffAgainstDun ${AGAINST_MS}ms ease-out both`,
          [STILL]: { animation: "none" },
        }}
      >
        {label}
      </Typography>
      {points > 0 && (
        <Typography
          component="span"
          sx={{ fontWeight: 800, fontSize: { xs: "0.75rem", sm: "0.9rem" }, fontVariantNumeric: "tabular-nums" }}
        >
          +{points}
        </Typography>
      )}
    </Box>
  );
}
