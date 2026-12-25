"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { liveNow } from "@/lib/beta/rules";
import { freshness } from "@/lib/live/freshness";
import { useBeta } from "./BetaContext";

// "Live points updated 40s ago" while a game is on, or a warning when ESPN is behind, so a score that
// hasn't moved reads as ESPN being slow and not as the site being broken.

export default function LiveFreshness({ sx }: { sx?: object }) {
  const { state, live } = useBeta();
  const current = liveNow(state, live) ? live : null;
  const [now, setNow] = useState(() => Date.now());
  const on = !!current && Object.values(current.games).some((g) => g.state === "in");
  useEffect(() => {
    if (!on) return;
    // A fresh "ago" right away when the file changes, then every 10 seconds.
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const t = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [on, current?.updatedAt]);
  const f = freshness(current, now);
  if (!f) return null;
  const color = f.level === "ok" ? "success.main" : "warning.main";
  return (
    <Typography
      variant="caption"
      role="status"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.75,
        color: f.level === "ok" ? "text.secondary" : "warning.main",
        fontWeight: f.level === "ok" ? 400 : 600,
        ...sx,
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          bgcolor: color,
          flexShrink: 0,
          ...(f.level === "ok"
            ? { animation: "ffPulse 2s ease-in-out infinite", "@keyframes ffPulse": { "50%": { opacity: 0.35 } } }
            : {}),
        }}
      />
      {f.text}
    </Typography>
  );
}
