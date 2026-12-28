"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { STILL } from "./MomentFxParts";

// The breaking-news bar a moment drops in at the top of the page (MomentFx.tsx), over the page, which stays in
// view: a trade offer, declined or vetoed, a waiver claim won or lost, a starter ruled Out (picked by Isaiah,
// Dec 2026).

export const TICKER_MS = 4800;

interface Props {
  /** Which moment (data-fx, for the browser checks). */
  fx: string;
  icon: string;
  head: string;
  color: string;
  caption?: string;
}

export function Ticker({ fx, icon, head, color, caption }: Props) {
  const ms = TICKER_MS;
  const fixed = { position: "fixed", zIndex: 2000, pointerEvents: "none" } as const;
  return (
    <Box
      aria-live="polite"
      role="status"
      data-fx={fx}
      sx={{
        ...fixed,
        top: { xs: 0, sm: 12 },
        left: "50%",
        width: { xs: "100%", sm: "min(720px, 94vw)" },
        display: "flex",
        alignItems: "stretch",
        borderRadius: { xs: 0, sm: 1.5 },
        overflow: "hidden",
        boxShadow: "0 8px 24px rgba(0,0,0,.5)",
        bgcolor: "#0d0d0d",
        "@keyframes ffTicker": {
          "0%": { transform: "translate(-50%, -120%)" },
          "8%, 90%": { transform: "translate(-50%, 0)" },
          "100%": { transform: "translate(-50%, -120%)" },
        },
        animation: `ffTicker ${ms}ms cubic-bezier(.2,.8,.3,1) both`,
        [STILL]: { animation: "none", transform: "translate(-50%, 0)" },
      }}
    >
      <Box
        sx={{
          bgcolor: color,
          color: "#000",
          px: 1.25,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          fontWeight: 900,
          fontSize: "0.7rem",
          letterSpacing: "0.1em",
          lineHeight: 1.1,
        }}
      >
        BREAKING
        <br />
        NEWS
      </Box>
      <Box
        sx={{
          fontSize: "2rem",
          px: 1,
          display: "flex",
          alignItems: "center",
          "@keyframes ffTickerIcon": {
            "0%, 10%": { transform: "scale(0)" },
            "16%": { transform: "scale(1.4)" },
            "22%, 100%": { transform: "scale(1)" },
          },
          animation: `ffTickerIcon ${ms}ms ease-out both`,
        }}
      >
        {icon}
      </Box>
      <Box sx={{ py: 1, pr: 1.5, minWidth: 0 }}>
        <Typography
          sx={{
            fontFamily: (t) => t.typography.h2.fontFamily,
            fontWeight: 800,
            fontSize: { xs: "1.05rem", sm: "1.3rem" },
            lineHeight: 1.1,
            color,
          }}
        >
          {head}
        </Typography>
        {caption && (
          <Typography noWrap sx={{ color: "#fff", fontSize: "0.85rem", fontWeight: 600 }}>
            {caption}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
