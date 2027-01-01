"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Box from "@mui/material/Box";
import { SEASON } from "@/lib/season/config";
import type { Final } from "./finals";
import { DISPLAY, Face, FxStyles, type Look } from "./look";

// What plays over the matchup window when a final is decided: the champion crowned, or the Toilet Bowl's
// loser flushed. About 4½ seconds; a tap ends it early.

/** The same "random" number for the same i every time, so the pieces don't move around on a redraw. */
const rnd = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const a = (name: string, ms: number, delay = 0, ease = "cubic-bezier(.2,.8,.2,1)") =>
  `${name} ${ms}ms ${ease} ${delay}ms both`;

function Confetti({ colors, count = 90 }: { colors: string[]; count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Box
          key={i}
          aria-hidden
          sx={{
            position: "absolute",
            top: 0,
            left: `${rnd(i) * 100}%`,
            width: 6 + rnd(i + 1) * 6,
            height: 10 + rnd(i + 2) * 8,
            bgcolor: colors[i % colors.length],
            borderRadius: rnd(i + 4) > 0.7 ? "50%" : 0.25,
            "--dx": `${(rnd(i + 9) - 0.5) * 160}px`,
            "--rot": `${(rnd(i + 3) - 0.5) * 1440}deg`,
            animation: `ffnFall ${2000 + rnd(i + 7) * 1800}ms cubic-bezier(.3,.6,.6,1) ${rnd(i + 11) * 900}ms both`,
          }}
        />
      ))}
    </>
  );
}

export default function Celebrate({
  final,
  look,
  onDone,
}: {
  final: Final;
  look: Look;
  onDone: () => void;
}) {
  const who = final.decided ?? final.teams[0].manager;
  // Anyone but the Toilet Bowl's loser is crowned.
  const champ = final.kind !== "toilet";
  const motw = final.kind === "motw";
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => setClosing(true), 4600);
    const t2 = setTimeout(onDone, 5000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);
  const face = "min(46vmin, 300px)";
  const gold = ["#f5c542", "#fff3c4", "#b8860b", "#ffffff", "#111111"];
  const sub = motw
    ? `${who} beats ${final.teams.find((t) => t.manager !== who)?.manager} and moves on`
    : champ
    ? final.league === "ss"
      ? `${who} wins Second Season`
      : `${who} is your ${SEASON} champion`
    : `${who} runs the drunk NFL combine`;
  return createPortal(
    <Box
      className="ffn-motion"
      role="status"
      aria-label={sub}
      onClick={onDone}
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        overflow: "hidden",
        background: champ
          ? "radial-gradient(70% 70% at 50% 45%, rgba(60,45,8,.92), rgba(0,0,0,.94))"
          : "radial-gradient(70% 70% at 50% 45%, rgba(70,45,20,.92), rgba(10,6,2,.95))",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        color: "#fff",
        cursor: "pointer",
        animation: closing ? "ffnFadeOut 400ms both" : "ffnFadeIn 250ms both",
      }}
    >
      <FxStyles />
      {champ && <Confetti colors={gold} />}
      <Box sx={{ position: "relative", width: face, height: face }}>
        {!champ && (
          // The bowl the picture goes down.
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              inset: "-8%",
              borderRadius: "50%",
              background: "radial-gradient(circle, #1b5e8a 0%, #4fb3e8 45%, #e9f6ff 62%, #ffffff 66%, #d7d2c8 72%)",
              animation: a("ffnFadeIn", 400),
            }}
          />
        )}
        <Face
          manager={who}
          scene={champ ? "win" : "lose"}
          sx={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            border: `6px solid ${look.accent}`,
            boxShadow: champ ? `0 0 60px ${look.accent}` : "0 0 0 transparent",
            fontSize: "20vmin",
            animation: champ ? a("ffnSlam", 700) : "ffnSwirl 2600ms cubic-bezier(.55,0,.8,.4) 700ms both",
          }}
        />
        {champ && (
          <Box
            aria-hidden
            sx={{ position: "absolute", left: "50%", top: "-34%", ml: "-0.5em", fontSize: "min(22vmin, 140px)", lineHeight: 1, animation: a("ffnDrop", 900, 700) }}
          >
            👑
          </Box>
        )}
      </Box>
      <Box
        sx={{
          mt: 4,
          fontFamily: DISPLAY,
          fontWeight: 700,
          fontSize: "min(12vmin, 88px)",
          lineHeight: 1,
          textTransform: "uppercase",
          color: look.accent,
          textShadow: "0 4px 0 rgba(0,0,0,.4)",
          animation: a("ffnSlam", 700, champ ? 1100 : 2400),
          textAlign: "center",
        }}
      >
        {motw ? "Winner" : champ ? "Champion" : "Flushed"}
      </Box>
      <Box
        sx={{
          mt: 1.5,
          fontSize: "min(4.6vmin, 26px)",
          fontWeight: 700,
          textAlign: "center",
          px: 2,
          animation: a("ffnFromB", 600, champ ? 1600 : 2900),
        }}
      >
        {sub}
      </Box>
    </Box>,
    document.body,
  );
}
