"use client";

import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { teamImage, yahooLogos } from "@/content/teamImages";
import { usePhoto } from "@/lib/photos/client";
import { SEASON } from "@/lib/season/config";
import type { Final } from "./finals";
import type { Picks } from "./picks";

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
  fx: "shimmer" | "spot" | "stars" | "velvet" | "flies" | "flicker" | "hazard" | "turf";
}

export const DISPLAY = "var(--font-display), 'Oswald', Impact, sans-serif";
const MARKER = "'Permanent Marker', 'Marker Felt', 'Comic Sans MS', cursive";

const CHAMP: Record<Picks["champTheme"], Omit<Look, "title">> = {
  gold: {
    kicker: "Week 17 · For everything",
    bg: "radial-gradient(120% 140% at 50% 0%, #3d2e07 0%, #15100a 55%, #050505 100%)",
    ink: "#fff8e1",
    soft: "#d9c79a",
    accent: "#f5c542",
    font: DISPLAY,
    icon: "🏆",
    fx: "shimmer",
  },
  fight: {
    kicker: "Main event",
    bg: "radial-gradient(55% 130% at 18% 0%, rgba(215,38,61,.6), transparent 62%), radial-gradient(55% 130% at 82% 0%, rgba(215,38,61,.6), transparent 62%), #0b0506",
    ink: "#ffffff",
    soft: "#f3b7bf",
    accent: "#ffd166",
    font: DISPLAY,
    icon: "🥊",
    fx: "spot",
  },
  primetime: {
    kicker: "Championship Sunday",
    bg: "linear-gradient(160deg, #0d2257 0%, #0a1639 60%, #050a1c 100%)",
    ink: "#ffffff",
    soft: "#aebfe6",
    accent: "#ffcc3d",
    font: DISPLAY,
    icon: "⭐",
    fx: "stars",
  },
  royal: {
    kicker: "All hail",
    bg: "radial-gradient(120% 120% at 50% 0%, #6a1b9a 0%, #3a0b57 55%, #1c0530 100%)",
    ink: "#fff5d6",
    soft: "#dcbcf0",
    accent: "#ffcf5a",
    font: DISPLAY,
    icon: "👑",
    fx: "velvet",
  },
};

const TILES = (line: string, size: number) =>
  `repeating-linear-gradient(0deg, transparent 0 ${size - 1}px, ${line} ${size - 1}px ${size}px), repeating-linear-gradient(90deg, transparent 0 ${size - 1}px, ${line} ${size - 1}px ${size}px)`;

const TOILET: Record<Picks["toiletTheme"], Omit<Look, "title">> = {
  porcelain: {
    kicker: "Loser takes all",
    bg: `${TILES("rgba(120,96,64,.2)", 26)}, linear-gradient(#fbf9f3, #ece6d8)`,
    ink: "#3b2413",
    soft: "#7a5a3a",
    accent: "#7b4a1e",
    font: DISPLAY,
    icon: "🚽",
    fx: "flies",
  },
  gasstation: {
    kicker: "Live from the back of a gas station",
    bg: `${TILES("rgba(0,0,0,.28)", 22)}, radial-gradient(120% 100% at 50% 0%, #a7b597, #5b6a50 70%, #384232)`,
    ink: "#f6f3d6",
    soft: "#e0e4c4",
    accent: "#d8ec6a",
    font: MARKER,
    icon: "🧻",
    fx: "flicker",
  },
  biohazard: {
    kicker: "Contaminated",
    bg: "radial-gradient(100% 120% at 50% 100%, rgba(124,252,0,.32), transparent 62%), #0c110a",
    ink: "#eaffd6",
    soft: "#b9e69e",
    accent: "#a6ff3f",
    font: DISPLAY,
    icon: "☣️",
    fx: "hazard",
  },
  combine: {
    kicker: "The drunk NFL combine decider",
    bg: "repeating-linear-gradient(90deg, transparent 0 58px, rgba(255,255,255,.5) 58px 60px), linear-gradient(180deg, #2f7d32, #1d5a21)",
    ink: "#ffffff",
    soft: "#d9f1d2",
    accent: "#ffd54a",
    font: DISPLAY,
    icon: "🍺",
    fx: "turf",
  },
};

export function lookOf(final: Final, picks: Picks): Look {
  return final.kind === "champ"
    ? { ...CHAMP[picks.champTheme], title: "The Championship" }
    : { ...TOILET[picks.toiletTheme], title: "The Toilet Bowl" };
}

/** What's on the line, for the winner (or in the Toilet Bowl, the loser) and the other one. */
export function stakesOf(final: Final): [string, string] {
  if (final.kind === "toilet") return ["Loser runs the drunk NFL combine", "Winner escapes with 11th"];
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
  /** "One man …", for the movie trailer. */
  oneMan: string;
  /** "Here we see the …", for the nature documentary. */
  species: string;
}

const LINES: Record<string, Lines> = {
  Matthew: {
    hype: "Years of losing. Now, revenge.",
    story: "Four losing seasons in a row. Then the best record this league has ever seen. This is his revenge.",
    roast: "Still can't find anyone to settle down with",
    oneMan: "lost for four years. Then he stopped losing.",
    species: "the Matthew. Still searching for a mate, well into the season.",
  },
  Ethan: {
    hype: "An all-time great. Is this his year?",
    story: "Nobody in league history wins more often or scores more. Can he get it done in the Championship?",
    roast: "Begs for casino chips, never uses his own",
    oneMan: "wins more than anyone. Except this.",
    species: "the Ethan. Note the glare off its head, used to blind its rivals.",
  },
  Chris: {
    hype: "The visionary GM. Allegedly employed",
    roast: "It's rigged, apparently",
    oneMan: "allegedly has a job.",
    species: "the Chris. Allegedly employed. Rarely observed working.",
  },
  Andrew: {
    hype: "Let it ride",
    roast: "Sets his lineup on autopilot",
    oneMan: "bet the house on this lineup.",
    species: "the Andrew. Found mostly near casinos, far from its lineup.",
  },
  Jonathan: {
    hype: "Skips bench day, never skips PPR",
    roast: "Too old for flag football",
    oneMan: "only deadlifts. Never benches.",
    species: "the Jonathan. Hurt playing flag football, as the old ones often are.",
  },
  Nicholas: {
    hype: "His chatbot sets the lineup",
    roast: "Doesn't even lift",
    oneMan: "lets a chatbot set his lineup.",
    species: "the Nicholas. It does not lift. Scientists cannot explain its friends.",
  },
  Isaiah: {
    hype: "Built the site instead of a lineup",
    roast: "All that free time, and this",
    oneMan: "built a website instead of a lineup.",
    species: "the Isaiah. Unemployed, so easily observed at any hour.",
  },
  Raymond: {
    hype: "Might leave before it's over",
    roast: "Took up running. Should run home",
    oneMan: "always leaves early.",
    species: "the Raymond. Watch it leave the watering hole early.",
  },
  Noah: {
    hype: "The dynasty guy",
    roast: "Zachary's brother, sadly",
    oneMan: "won't stop talking about his dynasty.",
    species: "the Noah. Its brother, the Zachary, is never far away.",
  },
  Zachary: {
    hype: "Officer Zachary, on patrol",
    roast: "Noah's brother, sadly",
    oneMan: "is a cop.",
    species: "the Zachary. It patrols the area, badge out.",
  },
  Daniel: {
    hype: "Has a peptide for this",
    roast: "A peptide for everything but a kicker",
    oneMan: "sells peptides.",
    species: "the Daniel. It offers peptides to every animal it meets.",
  },
  lanny: {
    hype: "The rarest card in the binder",
    roast: "Vapes between plays",
    oneMan: "still collects Pokémon cards.",
    species: "the lanny. It hides in a cloud of vape.",
  },
};

export const linesOf = (manager: string): Lines =>
  LINES[manager] ?? {
    hype: "Here to win it all",
    roast: "Here to lose it all",
    oneMan: "came to win.",
    species: `the ${manager}, rarely seen this late in the season.`,
  };

export const recordOf = (t: { wins: number; losses: number; ties: number }) =>
  t.ties ? `${t.wins}-${t.losses}-${t.ties}` : `${t.wins}-${t.losses}`;

// --- Pictures -------------------------------------------------------------------------------------------

/**
 * The AI pictures made for the finals, by manager and scene, in public/finals/. Until a manager has one,
 * his usual picture stands in.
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
};

/** A scene without its own picture borrows one of these first: the poster is the walkout shot. */
const BORROW: Record<string, string> = { poster: "walkout" };

/** Whether this scene has its own AI picture yet. */
export const hasArt = (manager: string, scene: string) => !!ART[manager]?.[scene];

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
@keyframes ffnShimmer { 0% { background-position: -150% 0 } 100% { background-position: 250% 0 } }
@keyframes ffnGlow { 0%,100% { box-shadow: 0 0 0 2px var(--acc), 0 0 10px 0 var(--acc) } 50% { box-shadow: 0 0 0 2px var(--acc), 0 0 26px 4px var(--acc) } }
@keyframes ffnSpinY { from { transform: rotateY(0) } to { transform: rotateY(360deg) } }
@keyframes ffnFly { 0% { transform: translate(0,0) rotate(0) } 20% { transform: translate(38px,-14px) rotate(40deg) } 40% { transform: translate(12px,18px) rotate(-30deg) } 60% { transform: translate(-30px,-8px) rotate(80deg) } 80% { transform: translate(-8px,12px) rotate(-20deg) } 100% { transform: translate(0,0) rotate(0) } }
@keyframes ffnFlicker { 0%,19%,21%,23%,55%,57%,100% { opacity: 1 } 20%,22%,56% { opacity: .35 } }
@keyframes ffnDrip { 0% { transform: scaleY(0); opacity: 1 } 70% { transform: scaleY(1); opacity: 1 } 100% { transform: scaleY(1.1) translateY(6px); opacity: 0 } }
@keyframes ffnTwinkle { 0%,100% { opacity: .2 } 50% { opacity: 1 } }
@keyframes ffnTicker { from { transform: translateX(0) } to { transform: translateX(-50%) } }
@keyframes ffnSwap { 0%,45% { opacity: 1; transform: translateY(0) } 50%,95% { opacity: 0; transform: translateY(-6px) } 100% { opacity: 1; transform: translateY(0) } }
@keyframes ffnSwapB { 0%,45% { opacity: 0; transform: translateY(6px) } 50%,95% { opacity: 1; transform: translateY(0) } 100% { opacity: 0; transform: translateY(6px) } }
@keyframes ffnPulse { 0%,100% { transform: scale(1) } 50% { transform: scale(1.06) } }
@keyframes ffnSweep { 0% { transform: rotate(-18deg) } 50% { transform: rotate(18deg) } 100% { transform: rotate(-18deg) } }
@keyframes ffnFadeIn { from { opacity: 0 } to { opacity: 1 } }
@keyframes ffnFadeOut { from { opacity: 1 } to { opacity: 0 } }
@keyframes ffnFadeInOut { 0% { opacity: 0 } 12% { opacity: 1 } 85% { opacity: 1 } 100% { opacity: 0 } }
@keyframes ffnSlam { 0% { transform: scale(3); opacity: 0 } 60% { transform: scale(.94); opacity: 1 } 80% { transform: scale(1.03) } 100% { transform: scale(1); opacity: 1 } }
@keyframes ffnSag { 0% { transform: scale(2.4); opacity: 0 } 50% { transform: scale(1); opacity: 1 } 75% { transform: rotate(0) translateY(0) } 100% { transform: rotate(4deg) translateY(10px); opacity: 1 } }
@keyframes ffnFromL { from { transform: translateX(-120%) } to { transform: translateX(0) } }
@keyframes ffnFromR { from { transform: translateX(120%) } to { transform: translateX(0) } }
@keyframes ffnFromB { from { transform: translateY(110%); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
@keyframes ffnPushIn { from { transform: scale(1) } to { transform: scale(1.18) } }
@keyframes ffnPanL { from { transform: scale(1.25) translateX(4%) } to { transform: scale(1.25) translateX(-4%) } }
@keyframes ffnFlash { 0% { opacity: .95 } 100% { opacity: 0 } }
@keyframes ffnShake { 0%,100% { transform: translate(0,0) } 20% { transform: translate(-7px,4px) } 40% { transform: translate(6px,-5px) } 60% { transform: translate(-5px,-3px) } 80% { transform: translate(4px,5px) } }
@keyframes ffnBolt { 0%,100% { opacity: 0 } 8%,16%,30% { opacity: 1 } 12%,22% { opacity: .2 } }
@keyframes ffnSmoke { 0% { transform: translate(-10%,10%) scale(1); opacity: .0 } 30% { opacity: .55 } 100% { transform: translate(10%,-10%) scale(1.5); opacity: 0 } }
@keyframes ffnFall { 0% { transform: translate3d(0,-10vh,0) rotate(0) } 100% { transform: translate3d(var(--dx,0),110vh,0) rotate(var(--rot,540deg)) } }
@keyframes ffnBurst { 0% { transform: translate(0,0) scale(.4); opacity: 1 } 80% { opacity: 1 } 100% { transform: translate(var(--x),var(--y)) scale(1); opacity: 0 } }
@keyframes ffnSwirl { 0% { transform: rotate(0) scale(1); filter: none } 100% { transform: rotate(900deg) scale(0); filter: blur(2px) } }
@keyframes ffnStamp { 0% { transform: translate(-50%,-50%) rotate(-14deg) scale(3.2); opacity: 0 } 55% { transform: translate(-50%,-50%) rotate(-14deg) scale(.92); opacity: 1 } 100% { transform: translate(-50%,-50%) rotate(-14deg) scale(1); opacity: 1 } }
@keyframes ffnDrop { 0% { transform: translateY(-140%) } 60% { transform: translateY(6%) } 78% { transform: translateY(-4%) } 100% { transform: translateY(0) } }
@keyframes ffnSwing { 0%,100% { transform: rotate(-14deg) } 50% { transform: rotate(14deg) } }
@keyframes ffnGlitch { 0%,100% { transform: translate(0,0); filter: none } 10% { transform: translate(-6px,2px); filter: hue-rotate(80deg) } 20% { transform: translate(5px,-3px) } 30% { transform: translate(0,0); filter: none } 70% { transform: translate(3px,1px); filter: hue-rotate(-60deg) contrast(1.6) } 75% { transform: translate(0,0); filter: none } }
@keyframes ffnType { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
@keyframes ffnGrow { from { transform: scaleX(0) } to { transform: scaleX(1) } }
@keyframes ffnStreak { from { transform: translateX(-30vw) } to { transform: translateX(130vw) } }
@keyframes ffnHop { 0% { transform: scale(1) } 50% { transform: scale(1.12) } 100% { transform: scale(1) } }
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
export function LookFx({ look, dense = false }: { look: Look; dense?: boolean }) {
  const layer = { position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" } as const;
  switch (look.fx) {
    case "shimmer":
      return (
        <Box
          aria-hidden
          sx={{
            ...layer,
            backgroundImage: `linear-gradient(105deg, transparent 35%, ${look.accent}33 50%, transparent 65%)`,
            backgroundSize: "60% 100%",
            backgroundRepeat: "no-repeat",
            animation: "ffnShimmer 3.2s ease-in-out infinite",
          }}
        />
      );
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
    case "stars":
      return (
        <Box aria-hidden sx={layer}>
          {Array.from({ length: dense ? 10 : 22 }, (_, i) => (
            <Box
              key={i}
              sx={{
                position: "absolute",
                left: `${(i * 37) % 100}%`,
                top: `${(i * 53) % 100}%`,
                fontSize: 8 + ((i * 7) % 9),
                color: "#fff",
                animation: `ffnTwinkle ${1.6 + (i % 5) * 0.4}s ease-in-out infinite`,
                animationDelay: `${-(i % 7) * 0.3}s`,
              }}
            >
              ✦
            </Box>
          ))}
        </Box>
      );
    case "velvet":
      return (
        <Box
          aria-hidden
          sx={{
            ...layer,
            background: "repeating-linear-gradient(90deg, rgba(0,0,0,.18) 0 10px, rgba(255,255,255,.03) 10px 22px)",
            "&::after": {
              content: '""',
              position: "absolute",
              inset: 0,
              backgroundImage: `linear-gradient(105deg, transparent 40%, ${look.accent}26 50%, transparent 60%)`,
              backgroundSize: "60% 100%",
              backgroundRepeat: "no-repeat",
              animation: "ffnShimmer 4.5s ease-in-out infinite",
            },
          }}
        />
      );
    case "flies":
      return (
        <Box aria-hidden sx={layer}>
          {[
            [12, 22],
            [78, 30],
            [55, 70],
          ].map(([x, y], i) => (
            <Box
              key={i}
              sx={{
                position: "absolute",
                left: `${x}%`,
                top: `${y}%`,
                fontSize: 14,
                animation: `ffnFly ${2.2 + i * 0.6}s ease-in-out infinite`,
                animationDelay: `${-i * 0.8}s`,
              }}
            >
              🪰
            </Box>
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
            {dense ? "" : "call 4 a good time ☎"}
          </Box>
        </Box>
      );
    case "hazard":
      return (
        <Box aria-hidden sx={layer}>
          {["top", "bottom"].map((edge) => (
            <Box
              key={edge}
              sx={{
                position: "absolute",
                left: 0,
                right: 0,
                [edge]: 0,
                height: 8,
                background: "repeating-linear-gradient(-45deg, #f7d417 0 10px, #111 10px 20px)",
              }}
            />
          ))}
        </Box>
      );
    case "turf":
      return (
        <Box aria-hidden sx={layer}>
          <Box sx={{ position: "absolute", right: 10, top: 8, fontSize: 18, animation: "ffnPulse 1s steps(2) infinite" }}>
            ⏱️
          </Box>
        </Box>
      );
  }
}
