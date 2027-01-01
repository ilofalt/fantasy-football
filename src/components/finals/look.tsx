"use client";

import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { teamImage, yahooLogos } from "@/content/teamImages";
import { usePhoto } from "@/lib/photos/client";
import { SEASON } from "@/lib/season/config";
import type { Final } from "./finals";

// The finals' looks, their words about each manager, and the animations they share.

export interface Look {
  /** Big letters at the top: "THE CHAMPIONSHIP". */
  title: string;
  /** Small letters over it. */
  kicker: string;
  bg: string;
  ink: string;
  soft: string;
  accent: string;
  font: string;
  icon: string;
  /** Something that moves in the background. */
  fx: "spot" | "flicker" | "siren";
}

export const DISPLAY = "var(--font-display), 'Oswald', Impact, sans-serif";
const MARKER = "'Permanent Marker', 'Marker Felt', 'Comic Sans MS', cursive";

const TILES = (line: string, size: number) =>
  `repeating-linear-gradient(0deg, transparent 0 ${size - 1}px, ${line} ${size - 1}px ${size}px), repeating-linear-gradient(90deg, transparent 0 ${size - 1}px, ${line} ${size - 1}px ${size}px)`;

/** Fight night. */
const CHAMP: Look = {
  title: "The Championship",
  kicker: "Main event",
  bg: "radial-gradient(55% 130% at 18% 0%, rgba(215,38,61,.6), transparent 62%), radial-gradient(55% 130% at 82% 0%, rgba(215,38,61,.6), transparent 62%), #0b0506",
  ink: "#ffffff",
  soft: "#f3b7bf",
  accent: "#ffd166",
  font: DISPLAY,
  icon: "🥊",
  fx: "spot",
};

/** A gas-station bathroom. */
const TOILET: Look = {
  title: "The Toilet Bowl",
  kicker: "Live from the back of a gas station",
  bg: `${TILES("rgba(0,0,0,.28)", 22)}, radial-gradient(120% 100% at 50% 0%, #a7b597, #5b6a50 70%, #384232)`,
  ink: "#f6f3d6",
  soft: "#e0e4c4",
  accent: "#d8ec6a",
  font: MARKER,
  icon: "🧻",
  fx: "flicker",
};

/** A true-crime show: two brothers, one case. */
const MOTW: Look = {
  title: "Matchup of the Week",
  kicker: "Brother vs. brother",
  bg: "radial-gradient(60% 130% at 0% 0%, rgba(214,32,48,.5), transparent 65%), radial-gradient(60% 130% at 100% 0%, rgba(32,90,230,.55), transparent 65%), #070a12",
  ink: "#ffffff",
  soft: "#b9c8e6",
  accent: "#ffc83d",
  font: DISPLAY,
  icon: "🚨",
  fx: "siren",
};

const LOOKS: Record<Final["kind"], Look> = { champ: CHAMP, toilet: TOILET, motw: MOTW };
export const lookOf = (final: Final): Look => LOOKS[final.kind];

/** What's on the line, for the winner (or in the Toilet Bowl, the loser) and the other one. */
export function stakesOf(final: Final): [string, string] {
  if (final.kind === "toilet") return ["Loser runs the drunk NFL combine", "Winner escapes with 11th"];
  if (final.kind === "motw") return ["Winner moves on", "Loser: his whole team could go to waivers"];
  return final.league === "ss"
    ? ["Winner: Second Season champion", "Loser: so close, and out"]
    : [`Winner: ${SEASON} league champion`, "Loser: second place, forever"];
}

// --- What the intros and windows say about each manager ------------------------------------------------
// Roasts from the league's running gags, except that this year's two finalists earned compliments for the
// Championship (from src/content/history: Matthew's 12-2 in 2026 is the best regular season since 2022, after four
// losing ones; Ethan has the best winning percentage and the most points a game). Kept clean: no race, nothing about anyone's body but the
// jokes they're known for (Ethan's head, everyone's lifting).

interface Lines {
  /** A walkout line, for a final they could win. */
  hype: string;
  /** A longer one for the Championship walkout, said about them, in place of `hype`. */
  story?: string;
  /** For the Toilet Bowl. */
  roast: string;
}

const LINES: Record<string, Lines> = {
  Matthew: {
    hype: "Years of losing. Now, revenge.",
    story: "Four losing seasons in a row. Then the best record this league has ever seen. This is his revenge.",
    roast: "Still can't find anyone to settle down with",
  },
  Ethan: {
    hype: "An all-time great. Is this his year?",
    story: "Nobody in league history wins more often or scores more. Can he get it done in the Championship?",
    roast: "Begs for casino chips, never uses his own",
  },
  Chris: {
    hype: "The visionary GM. Allegedly employed",
    roast: "It's rigged, apparently",
  },
  Andrew: {
    hype: "Let it ride",
    roast: "Sets his lineup on autopilot",
  },
  Jonathan: {
    hype: "Skips bench day, never skips PPR",
    roast: "Too old for flag football",
  },
  Nicholas: {
    hype: "His chatbot sets the lineup",
    roast: "Doesn't even lift",
  },
  Isaiah: {
    hype: "Built the site instead of a lineup",
    roast: "All that free time, and this",
  },
  Raymond: {
    hype: "Might leave before it's over",
    roast: "Took up running. Should run home",
  },
  Noah: {
    hype: "The dynasty guy",
    roast: "Zachary's brother, sadly",
  },
  Zachary: {
    hype: "Officer Zachary, on patrol",
    roast: "Noah's brother, sadly",
  },
  Daniel: {
    hype: "Has a peptide for this",
    roast: "A peptide for everything but a kicker",
  },
  lanny: {
    hype: "The rarest card in the binder",
    roast: "Vapes between plays",
  },
};

export const linesOf = (manager: string): Lines =>
  LINES[manager] ?? {
    hype: "Here to win it all",
    roast: "Here to lose it all",
  };

export const recordOf = (t: { wins: number; losses: number; ties: number }) =>
  t.ties ? `${t.wins}-${t.losses}-${t.ties}` : `${t.wins}-${t.losses}`;

// --- Pictures -------------------------------------------------------------------------------------------

/**
 * The AI pictures made for the finals, by manager and scene, in public/finals/. A new picture gets a new file
 * name. For a manager without one, his usual picture stands in.
 */
const ART: Record<string, Partial<Record<string, string>>> = {
  Matthew: {
    walkout: "/finals/matthew-walkout-2.webp",
    poster: "/finals/matthew-poster-2.webp",
    portrait: "/finals/matthew-portrait-2.webp",
  },
  Ethan: {
    walkout: "/finals/ethan-walkout-2.webp",
    poster: "/finals/ethan-poster-2.webp",
    portrait: "/finals/ethan-portrait-2.webp",
  },
  // "mugshot" is the horror trailer's still; the poster is his Toilet Bowl mugshot, placard and all.
  Chris: {
    mugshot: "/finals/chris-horror.webp",
    poster: "/finals/chris-poster.webp",
    portrait: "/finals/chris-portrait.webp",
  },
  Andrew: {
    mugshot: "/finals/andrew-horror.webp",
    poster: "/finals/andrew-poster.webp",
    portrait: "/finals/andrew-portrait.webp",
  },
  Zachary: {
    poster: "/finals/zachary-poster.webp",
    portrait: "/finals/zachary-portrait.webp",
  },
  Noah: {
    poster: "/finals/noah-poster.webp",
    portrait: "/finals/noah-portrait.webp",
  },
};

/** A scene without its own picture borrows one of these first: the poster is the walkout shot. */
const BORROW: Record<string, string> = { poster: "walkout" };

export function useFinalsPhoto(manager: string, scene = "portrait"): string | undefined {
  const own = usePhoto(manager);
  const art = ART[manager];
  return (
    art?.[scene] ??
    (BORROW[scene] ? art?.[BORROW[scene]] : undefined) ??
    art?.portrait ??
    own ??
    teamImage(manager, yahooLogos[manager]) ??
    undefined
  );
}

/** A manager's picture for a scene, filling its box. */
export function Face({
  manager,
  scene,
  sx,
  className,
}: {
  manager: string;
  scene?: string;
  sx?: SxProps<Theme>;
  className?: string;
}) {
  const src = useFinalsPhoto(manager, scene);
  return (
    <Box
      className={className}
      sx={[
        {
          position: "relative",
          overflow: "hidden",
          bgcolor: "#222",
          backgroundImage: src ? `url("${src}")` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center 30%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#fff",
          fontFamily: DISPLAY,
          fontWeight: 700,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      role="img"
      aria-label={manager}
    >
      {!src && manager.charAt(0).toUpperCase()}
    </Box>
  );
}

// --- Animations -----------------------------------------------------------------------------------------

const FX_CSS = `
@keyframes ffnSpinY { from { transform: rotateY(0) } to { transform: rotateY(360deg) } }
@keyframes ffnFlicker { 0%,19%,21%,23%,55%,57%,100% { opacity: 1 } 20%,22%,56% { opacity: .35 } }
@keyframes ffnSiren { 0%,100% { opacity: .1 } 50% { opacity: 1 } }
@keyframes ffnDrip { 0% { transform: scaleY(0); opacity: 1 } 70% { transform: scaleY(1); opacity: 1 } 100% { transform: scaleY(1.1) translateY(6px); opacity: 0 } }
@keyframes ffnPulse { 0%,100% { transform: scale(1) } 50% { transform: scale(1.06) } }
@keyframes ffnSweep { 0% { transform: rotate(-18deg) } 50% { transform: rotate(18deg) } 100% { transform: rotate(-18deg) } }
@keyframes ffnFadeIn { from { opacity: 0 } to { opacity: 1 } }
@keyframes ffnFadeOut { from { opacity: 1 } to { opacity: 0 } }
@keyframes ffnFadeInOut { 0% { opacity: 0 } 12% { opacity: 1 } 85% { opacity: 1 } 100% { opacity: 0 } }
@keyframes ffnSlam { 0% { transform: scale(3); opacity: 0 } 60% { transform: scale(.94); opacity: 1 } 80% { transform: scale(1.03) } 100% { transform: scale(1); opacity: 1 } }
@keyframes ffnHit { 0% { transform: scale(1) } 18% { transform: scale(1.35) } 45% { transform: scale(.97) } 65%,100% { transform: scale(1) } }
@keyframes ffnFromL { from { transform: translateX(-120%) } to { transform: translateX(0) } }
@keyframes ffnFromR { from { transform: translateX(120%) } to { transform: translateX(0) } }
@keyframes ffnFromB { from { transform: translateY(110%); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
@keyframes ffnPushIn { from { transform: scale(1) } to { transform: scale(1.18) } }
@keyframes ffnFlash { 0% { opacity: .95 } 100% { opacity: 0 } }
@keyframes ffnShake { 0%,100% { transform: translate(0,0) } 20% { transform: translate(-7px,4px) } 40% { transform: translate(6px,-5px) } 60% { transform: translate(-5px,-3px) } 80% { transform: translate(4px,5px) } }
@keyframes ffnBolt { 0%,100% { opacity: 0 } 8%,16%,30% { opacity: 1 } 12%,22% { opacity: .2 } }
@keyframes ffnSmoke { 0% { transform: translate(-10%,10%) scale(1); opacity: .0 } 30% { opacity: .55 } 100% { transform: translate(10%,-10%) scale(1.5); opacity: 0 } }
@keyframes ffnFall { 0% { transform: translate3d(0,-10vh,0) rotate(0) } 100% { transform: translate3d(var(--dx,0),110vh,0) rotate(var(--rot,540deg)) } }
@keyframes ffnSwirl { 0% { transform: rotate(0) scale(1); filter: none } 100% { transform: rotate(900deg) scale(0); filter: blur(2px) } }
@keyframes ffnDrop { 0% { transform: translateY(-140%) } 60% { transform: translateY(6%) } 78% { transform: translateY(-4%) } 100% { transform: translateY(0) } }
@keyframes ffnGlitch { 0%,100% { transform: translate(0,0); filter: none } 10% { transform: translate(-6px,2px); filter: hue-rotate(80deg) } 20% { transform: translate(5px,-3px) } 30% { transform: translate(0,0); filter: none } 70% { transform: translate(3px,1px); filter: hue-rotate(-60deg) contrast(1.6) } 75% { transform: translate(0,0); filter: none } }
@keyframes ffnType { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
@media (prefers-reduced-motion: reduce) { .ffn-motion, .ffn-motion * { animation-duration: 1ms !important; animation-iteration-count: 1 !important } }
`;

/** The finals' keyframes, once on the page however many pieces use them. */
export function FxStyles() {
  return (
    <style href="ff-finals-fx" precedence="default">
      {FX_CSS}
    </style>
  );
}

/** The moving bit of a look, filling its (position: relative) box, behind everything in it. */
export function LookFx({ look }: { look: Look }) {
  const layer = { position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" } as const;
  switch (look.fx) {
    case "spot":
      return (
        <Box aria-hidden sx={layer}>
          {[20, 80].map((x, i) => (
            <Box
              key={x}
              sx={{
                position: "absolute",
                top: -40,
                left: `${x}%`,
                width: 160,
                height: "160%",
                ml: "-80px",
                transformOrigin: "50% 0",
                background: "linear-gradient(180deg, rgba(255,255,255,.22), transparent 80%)",
                clipPath: "polygon(45% 0, 55% 0, 100% 100%, 0 100%)",
                animation: `ffnSweep ${5 + i}s ease-in-out infinite`,
                animationDelay: `${-i * 1.7}s`,
              }}
            />
          ))}
        </Box>
      );
    case "siren":
      return (
        <Box aria-hidden sx={layer}>
          {["rgba(255,40,60,.5)", "rgba(50,110,255,.55)"].map((c, i) => (
            <Box
              key={c}
              sx={{
                position: "absolute",
                inset: 0,
                background: `radial-gradient(60% 90% at ${i * 100}% 0%, ${c}, transparent 70%)`,
                animation: "ffnSiren 2.4s ease-in-out infinite",
                animationDelay: `${-i * 1.2}s`,
              }}
            />
          ))}
        </Box>
      );
    case "flicker":
      return (
        <Box aria-hidden sx={layer}>
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              background: "radial-gradient(80% 60% at 50% 0%, rgba(240,255,220,.35), transparent 70%)",
              animation: "ffnFlicker 3.4s linear infinite",
            }}
          />
          <Box
            sx={{
              position: "absolute",
              right: "6%",
              bottom: "8%",
              fontFamily: MARKER,
              color: "rgba(20,20,20,.35)",
              fontSize: 15,
              transform: "rotate(-8deg)",
              whiteSpace: "nowrap",
            }}
          >
            call 4 a good time ☎
          </Box>
        </Box>
      );
  }
}
