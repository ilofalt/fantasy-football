"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Box from "@mui/material/Box";
import { SEASON } from "@/lib/season/config";
import type { Final } from "./finals";
import { DISPLAY, Face, FxStyles, type Look } from "./look";
import type { Picks } from "./picks";

// What plays over the matchup window when a final is decided: the champion crowned, or the Toilet Bowl's
// loser flushed. About 4½ seconds; a tap ends it early.

/** The same "random" number for the same i every time, so the pieces don't move around on a redraw. */
export const rnd = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const a = (name: string, ms: number, delay = 0, ease = "cubic-bezier(.2,.8,.2,1)") =>
  `${name} ${ms}ms ${ease} ${delay}ms both`;

function Falling({ items, count, size = [14, 30], dur = [2200, 3600] }: { items: string[]; count: number; size?: [number, number]; dur?: [number, number] }) {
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
            fontSize: size[0] + rnd(i + 50) * (size[1] - size[0]),
            "--dx": `${(rnd(i + 9) - 0.5) * 120}px`,
            "--rot": `${(rnd(i + 3) - 0.5) * 1080}deg`,
            animation: `ffnFall ${dur[0] + rnd(i + 7) * (dur[1] - dur[0])}ms linear ${rnd(i + 11) * 1400}ms both`,
          }}
        >
          {items[i % items.length]}
        </Box>
      ))}
    </>
  );
}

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

function Fireworks({ colors }: { colors: string[] }) {
  const bursts = [
    [22, 26, 0],
    [76, 22, 500],
    [50, 14, 1000],
    [30, 60, 1500],
    [70, 58, 1900],
  ];
  return (
    <>
      {bursts.map(([x, y, at], b) => (
        <Box key={b} aria-hidden sx={{ position: "absolute", left: `${x}%`, top: `${y}%` }}>
          {Array.from({ length: 20 }, (_, i) => {
            const ang = (i / 20) * Math.PI * 2;
            const r = 90 + rnd(b * 20 + i) * 50;
            return (
              <Box
                key={i}
                sx={{
                  position: "absolute",
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  bgcolor: colors[(b + i) % colors.length],
                  boxShadow: `0 0 8px ${colors[(b + i) % colors.length]}`,
                  "--x": `${Math.cos(ang) * r}px`,
                  "--y": `${Math.sin(ang) * r}px`,
                  animation: `ffnBurst 1300ms cubic-bezier(.1,.7,.3,1) ${at}ms both`,
                }}
              />
            );
          })}
        </Box>
      ))}
    </>
  );
}

export default function Celebrate({
  final,
  look,
  variant,
  onDone,
}: {
  final: Final;
  look: Look;
  variant: Picks["champEnd"] | Picks["toiletEnd"];
  onDone: () => void;
}) {
  const who = final.decided ?? final.teams[0].manager;
  const champ = final.kind === "champ";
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
  const flushed = variant === "flush";
  const headline = champ
    ? variant === "stamp"
      ? ""
      : "Champion"
    : variant === "flush"
      ? "Flushed"
      : variant === "plunger"
        ? "Plunged"
        : variant === "stamp"
          ? ""
          : "Lost the Toilet Bowl";
  const sub = champ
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
        right: "var(--ffn-picker-w, 0px)",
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
      {champ && variant === "confetti" && <Confetti colors={gold} />}
      {champ && variant === "fireworks" && <Fireworks colors={gold.slice(0, 4).concat(["#ff6b6b", "#6bc5ff"])} />}
      {champ && variant === "goldrain" && <Falling items={["🏆", "🪙", "✨", "🪙"]} count={46} size={[20, 44]} />}
      {!champ && variant === "tprain" && <Falling items={["🧻"]} count={36} size={[26, 52]} />}
      <Box sx={{ position: "relative", width: face, height: face }}>
        {flushed && (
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
            animation: flushed
              ? `ffnSwirl 2600ms cubic-bezier(.55,0,.8,.4) 700ms both`
              : variant === "plunger" || variant === "stamp"
                ? a("ffnShake", 400, 900)
                : a("ffnSlam", 700),
            ...(!champ && !flushed ? { filter: "grayscale(.7)" } : {}),
          }}
        />
        {champ && variant === "confetti" && (
          <Box
            aria-hidden
            sx={{ position: "absolute", left: "50%", top: "-34%", ml: "-0.5em", fontSize: "min(22vmin, 140px)", lineHeight: 1, animation: a("ffnDrop", 900, 700) }}
          >
            👑
          </Box>
        )}
        {variant === "plunger" && (
          <Box
            aria-hidden
            sx={{ position: "absolute", left: "50%", top: "-58%", ml: "-0.5em", fontSize: "min(30vmin, 200px)", lineHeight: 1, transform: "rotate(180deg)", animation: a("ffnDrop", 800, 300) }}
          >
            🪠
          </Box>
        )}
        {variant === "stamp" && (
          <Box
            sx={{
              position: "absolute",
              left: "50%",
              top: "50%",
              px: 2,
              py: 0.5,
              border: `6px solid ${champ ? "#e53935" : "#6b3f17"}`,
              color: champ ? "#e53935" : "#8a5a2b",
              bgcolor: "rgba(255,255,255,.82)",
              borderRadius: 1,
              fontFamily: DISPLAY,
              fontWeight: 700,
              fontSize: "min(11vmin, 72px)",
              whiteSpace: "nowrap",
              letterSpacing: ".06em",
              animation: `ffnStamp 500ms cubic-bezier(.3,1.4,.5,1) 800ms both`,
            }}
          >
            {champ ? "CHAMPION" : "LAST PLACE"}
          </Box>
        )}
      </Box>
      {headline && (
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
            animation: a("ffnSlam", 700, flushed ? 2400 : 1100),
            textAlign: "center",
          }}
        >
          {headline}
        </Box>
      )}
      <Box
        sx={{
          mt: headline ? 1.5 : 4,
          fontSize: "min(4.6vmin, 26px)",
          fontWeight: 700,
          textAlign: "center",
          px: 2,
          animation: a("ffnFromB", 600, flushed ? 2900 : 1600),
        }}
      >
        {sub}
      </Box>
    </Box>,
    document.body,
  );
}
