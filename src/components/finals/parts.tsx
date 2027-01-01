"use client";

import Box from "@mui/material/Box";
import type { Final } from "./finals";
import type { Status } from "./data";
import { Face, type Look } from "./look";

// Bits the bracket banner and the matchup window share.

export function StatusTag({ status, look }: { status: Status; look: Look }) {
  if (status.kind === "later") return null;
  const live = status.kind === "live";
  return (
    <Box
      component="span"
      sx={{
        fontSize: "0.68rem",
        fontWeight: 700,
        letterSpacing: ".06em",
        textTransform: "uppercase",
        px: 0.75,
        py: 0.125,
        borderRadius: 0.5,
        whiteSpace: "nowrap",
        fontVariantNumeric: "tabular-nums",
        color: live ? "#fff" : look.ink,
        bgcolor: live ? "#d32f2f" : "rgba(0,0,0,.28)",
        border: live ? 0 : `1px solid ${look.accent}66`,
        ...(live ? { animation: "ffnPulse 1.2s ease-in-out infinite" } : {}),
      }}
    >
      {status.kind === "soon" ? `Kickoff in ${status.text}` : live ? "● Live" : "Final"}
    </Box>
  );
}

/** A finalist's picture, crowned (the champion) or flushed (who lost the Toilet Bowl) once it's decided. */
export function Finalist({ final, manager, size, look }: { final: Final; manager: string; size: number; look: Look }) {
  const decided = final.decided === manager;
  const out = final.decided && !decided && final.kind !== "toilet";
  return (
    <Box sx={{ position: "relative", flexShrink: 0 }}>
      <Face
        manager={manager}
        sx={{
          width: size,
          height: size,
          borderRadius: "50%",
          border: `3px solid ${look.accent}`,
          boxShadow: `0 0 0 3px rgba(0,0,0,.25)`,
          fontSize: size * 0.42,
          ...(out || (decided && final.kind === "toilet") ? { filter: "grayscale(1)", opacity: 0.8 } : {}),
        }}
      />
      {decided && (
        <Box
          aria-hidden
          sx={{ position: "absolute", top: -size * 0.32, left: "50%", transform: "translateX(-50%)", fontSize: size * 0.42 }}
        >
          {final.kind === "toilet" ? "🚽" : "👑"}
        </Box>
      )}
    </Box>
  );
}

