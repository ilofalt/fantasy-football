"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { soundContext } from "@/components/NotificationSound";
import FinalsIntro from "./FinalsIntro";
import type { Final } from "./finals";
import { DISPLAY, Face, lookOf } from "./look";

// An intro opened from its own link (introHash in ./finals). It waits for a tap: a browser won't play sound on
// a page nobody has touched.

export default function LinkedIntro({ final, onDone }: { final: Final; onDone: () => void }) {
  const [playing, setPlaying] = useState(false);
  const look = lookOf(final);
  const names = final.teams.map((t) => t.manager);
  if (playing) return <FinalsIntro final={final} onDone={onDone} />;
  return createPortal(
    <Box role="dialog" aria-label={`${look.title} intro`} sx={{ position: "fixed", inset: 0, zIndex: 2000, bgcolor: "#000", color: "#fff", overflow: "hidden" }}>
      {names.map((m, i) => (
        <Face key={m} manager={m} scene="poster" sx={{ position: "absolute", top: 0, bottom: 0, width: "50%", [i ? "right" : "left"]: 0, fontSize: "4rem" }} />
      ))}
      <ButtonBase
        autoFocus
        onClick={() => {
          void soundContext()?.resume().catch(() => {});
          setPlaying(true);
        }}
        sx={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          gap: 1.5,
          pb: "12vh",
          px: 2,
          background: "linear-gradient(0deg, #000 22%, rgba(0,0,0,.25) 70%)",
          fontFamily: DISPLAY,
          fontWeight: 700,
          textTransform: "uppercase",
          textAlign: "center",
          lineHeight: 1.1,
        }}
      >
        <Box sx={{ fontSize: "min(5vmin, 30px)", color: look.accent }}>{look.title}</Box>
        <Box sx={{ fontSize: "min(10vmin, 84px)" }}>{names.join(" vs. ")}</Box>
        <Box sx={{ mt: 1, px: 3, py: 1.25, borderRadius: 8, bgcolor: look.accent, color: "#111", fontSize: "1.25rem" }}>▶ Play the intro</Box>
        <Box sx={{ fontSize: "0.85rem", color: "#ccc", fontWeight: 500 }}>Sound on 🔊</Box>
      </ButtonBase>
      <ButtonBase onClick={onDone} sx={{ position: "absolute", top: 12, right: 12, px: 1.75, py: 0.75, borderRadius: 5, bgcolor: "rgba(0,0,0,.55)", border: "1px solid rgba(255,255,255,.4)", color: "#fff", fontWeight: 700, fontSize: "0.85rem" }}>
        Skip ›
      </ButtonBase>
    </Box>,
    document.body,
  );
}
