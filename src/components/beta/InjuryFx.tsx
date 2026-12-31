"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import { nameKey } from "@/lib/beta/client";
import type { BetaState } from "@/lib/beta/types";
import { injuryClass, injuryMoments, type InjuryClass, type InjuryMoment } from "@/lib/notify/injuryMoments";
import { whenVisible } from "@/lib/visible";

export type { InjuryMoment };

// A player's row when the injury report changes for him: ruled Out, a Questionable or Doubtful player cleared to
// play, or a player coming off injured reserve (src/lib/notify/injuryMoments.ts). It plays over his row in My Team
// and the matchup (LivePlay.tsx's PlayOverlay) when the report changes with the page open, or changed since this
// browser last had it open (useInjuryMoments). Everywhere: the league site, the beta and Second Season. With
// reduced motion it holds still.

export interface InjuryPlay {
  kind: InjuryMoment;
  /** Whose row: his nameKey. */
  key: string;
  n: number;
  /** His row scrolls into view: the first of the manager's own players with news, so he sees it. */
  scroll?: boolean;
}

/** How long each is up. */
export const INJURY_MS = 4400;

let playing: InjuryPlay[] = [];
const EMPTY: InjuryPlay[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
let count = 0;

/** Plays it on every row of this player's that's on the page (and any that comes up while it's playing). */
export function playInjury(kind: InjuryMoment, key: string, scroll = false) {
  const p: InjuryPlay = { kind, key, n: ++count, ...(scroll ? { scroll } : {}) };
  playing = [...playing.filter((x) => x.key !== key), p];
  emit();
  window.setTimeout(() => {
    playing = playing.filter((x) => x !== p);
    emit();
  }, INJURY_MS);
}

/** What's playing on this player's row (by nameKey), if anything. */
export function useInjuryPlay(key: string | null): InjuryPlay | null {
  const now = useSyncExternalStore(
    subscribe,
    () => playing,
    () => EMPTY,
  );
  return key ? (now.find((p) => p.key === key) ?? null) : null;
}

/** Where this browser last saw each rostered player on the report, and when. */
const SEEN_KEY = "ff-injury-seen";
/** Older than this, what changed since is old news: it only becomes the new starting point. */
const SEEN_FOR_MS = 3 * 24 * 60 * 60 * 1000;
/** Opening the page: long enough for the rows to be up. */
const OPEN_DELAY_MS = 1200;

function readSeen(now: number): Record<string, InjuryClass> | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null") as {
      at: number;
      players: Record<string, InjuryClass>;
    } | null;
    return saved && now - saved.at < SEEN_FOR_MS ? saved.players : null;
  } catch {
    return null;
  }
}

function writeSeen(players: Record<string, InjuryClass>, now: number) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ at: now, players }));
  } catch {
    // ignore
  }
}

/**
 * Plays the moments for everyone on a roster in the league (BetaContext.tsx): as the report changes with the page
 * open, and on opening it, what changed since this browser last saw it. Nothing until the report has loaded.
 */
export function useInjuryMoments(
  injuries: Record<string, { status: string }>,
  state: BetaState | null,
  me: string | null = null,
) {
  const rostered = useMemo(
    () =>
      [
        ...new Set(
          Object.values(state?.teams ?? {}).flatMap((t) =>
            t.roster.filter((r) => r.pos !== "DEF").map((r) => nameKey(r.name)),
          ),
        ),
      ].sort(),
    [state?.teams],
  );
  const last = useRef<Record<string, InjuryClass> | null>(null);
  const loaded = Object.keys(injuries).length > 0;
  useEffect(() => {
    if (!loaded || !rostered.length) return;
    const now = Date.now();
    const classes = Object.fromEntries(rostered.map((k) => [k, injuryClass(injuries[k]?.status)]));
    const opening = last.current === null;
    const before = last.current ?? readSeen(now);
    last.current = classes;
    writeSeen(classes, now);
    if (!before) return;
    const moments = injuryMoments(before, classes);
    if (!moments.size) return;
    // His own players' news is what he needs to see: the page goes to the first of them.
    const mine = new Set((me ? state?.teams[me]?.roster : undefined)?.map((r) => nameKey(r.name)));
    const first = [...moments.keys()].find((k) => mine.has(k));
    // Not cancelled by the next change: these are already counted as seen. In the background, they wait for him.
    whenVisible(
      () => moments.forEach((kind, key) => playInjury(kind, key, key === first)),
      opening ? OPEN_DELAY_MS : 0,
    );
    // Who he is only decides the scroll: a new login doesn't make the report news again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, injuries, rostered]);
}

/**
 * Plays one for the browser checks and demos: window.ffInjury("out", "jahmyr gibbs") on that player's rows, or
 * without a name on the row nearest the middle of the screen. Rows mark themselves with data-inj while the site
 * runs locally.
 */
export function previewInjury(kind: InjuryMoment, name?: string) {
  if (name) {
    playInjury(kind, nameKey(name));
    return nameKey(name);
  }
  const rows = [...document.querySelectorAll<HTMLElement>("[data-inj]")]
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.height > 0 && r.bottom > 0 && r.top < window.innerHeight);
  const mid = window.innerHeight / 2;
  rows.sort((a, b) => Math.abs(a.r.top + a.r.height / 2 - mid) - Math.abs(b.r.top + b.r.height / 2 - mid));
  const key = rows[0]?.el.dataset.inj;
  if (key) playInjury(kind, key);
  return key ?? null;
}

// ----- The looks (picked by Isaiah, Dec 2026) -----

const STILL = "@media (prefers-reduced-motion: reduce)";

const words = {
  fontFamily: (t: Theme) => t.typography.h2.fontFamily,
  fontWeight: 700,
  fontSize: { xs: "0.9rem", sm: "1.15rem" },
  lineHeight: 1,
  letterSpacing: "0.04em",
  whiteSpace: "nowrap",
  position: "relative",
} as const;

/** Smaller words beside the big ones, left off on a phone's narrow rows. */
const aside = {
  position: "relative",
  fontWeight: 800,
  fontStyle: "italic",
  fontSize: { xs: "0.65rem", sm: "0.8rem" },
  whiteSpace: "nowrap",
  display: { xs: "none", sm: "inline" },
} as const;

/** Slides in from the left, holds, and clears off to the right. */
const sweep = (name: string) => ({
  [`@keyframes ${name}`]: {
    "0%": { clipPath: "inset(0 100% 0 0)" },
    "8%, 86%": { clipPath: "inset(0 0 0 0)" },
    "96%, 100%": { clipPath: "inset(0 0 0 100%)" },
  },
  animation: `${name} ${INJURY_MS}ms ease-in-out both`,
});

/** Fades in and out instead of sweeping. */
const fade = (name: string) => ({
  [`@keyframes ${name}`]: {
    "0%": { opacity: 0 },
    "6%, 88%": { opacity: 1 },
    "100%": { opacity: 0 },
  },
  animation: `${name} ${INJURY_MS}ms ease-in-out both`,
});

const stage = (sx: object, children: ReactNode) => (
  <Box
    sx={{
      position: "absolute",
      inset: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 0.75,
      overflow: "hidden",
      ...sx,
      [STILL]: { animation: "none" },
    }}
  >
    {children}
  </Box>
);

/** Something that moves by keyframes of transform and opacity. */
const mover = (
  name: string,
  frames: Record<string, CSSProperties>,
  {
    ms = INJURY_MS,
    delay = 0,
    timing = "ease-out",
    sx = {},
  }: { ms?: number; delay?: number; timing?: string; sx?: object } = {},
) => ({
  position: "relative",
  [`@keyframes ${name}`]: frames,
  animation: `${name} ${ms}ms ${timing} ${delay}ms both`,
  [STILL]: { animation: "none" },
  ...sx,
});

/** A rubber stamp slamming down, and the row jolting as it lands. */
function Stamp({ text, color, paper, name }: { text: string; color: string; paper: string; name: string }) {
  return stage(
    {
      background: paper,
      ...fade(`${name}Stage`),
      [`@keyframes ${name}Jolt`]: {
        "0%, 13%, 24%, 100%": { transform: "translate(0, 0)" },
        "15%": { transform: "translate(-3px, 2px)" },
        "18%": { transform: "translate(3px, -1px)" },
        "21%": { transform: "translate(-1px, 1px)" },
      },
      animation: `${name}Stage ${INJURY_MS}ms ease-in-out both, ${name}Jolt ${INJURY_MS}ms linear both`,
    },
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <Box
          key={i}
          component="span"
          aria-hidden
          sx={{
            position: "absolute",
            left: `${30 + ((i * 37) % 40)}%`,
            top: `${10 + ((i * 53) % 80)}%`,
            width: 3 + (i % 3) * 2,
            height: 3 + (i % 3) * 2,
            borderRadius: "50%",
            bgcolor: color,
            opacity: 0,
            [`@keyframes ${name}Ink`]: { "0%, 14%": { opacity: 0 }, "16%, 100%": { opacity: 0.55 } },
            animation: `${name}Ink ${INJURY_MS}ms linear both`,
            [STILL]: { display: "none" },
          }}
        />
      ))}
      <Typography
        component="span"
        sx={mover(
          `${name}Slam`,
          {
            "0%, 6%": { transform: "scale(3.2) rotate(-14deg)", opacity: 0 },
            "14%": { transform: "scale(0.92) rotate(-7deg)", opacity: 1 },
            "18%, 100%": { transform: "scale(1) rotate(-7deg)", opacity: 1 },
          },
          {
            timing: "ease-in",
            sx: {
              ...words,
              color,
              px: 1,
              border: `3px solid ${color}`,
              borderRadius: "4px",
              fontSize: { xs: "1rem", sm: "1.3rem" },
              letterSpacing: "0.12em",
              textShadow: "none",
              mixBlendMode: "multiply",
            },
          },
        )}
      >
        {text}
      </Typography>
    </>,
  );
}

// --- Out ---

/** An ambulance tears across the row with its lights going, and leaves the news behind it. */
function OutAmbulance() {
  return stage(
    {
      color: "#fff",
      textShadow: "0 1px 2px rgba(0,0,0,.7)",
      background: "linear-gradient(90deg, #4a0000, #8b0000 50%, #4a0000)",
      ...sweep("ffInjAmbStage"),
    },
    <>
      {(["left", "right"] as const).map((side, i) => (
        <Box
          key={side}
          aria-hidden
          sx={{
            position: "absolute",
            top: 0,
            bottom: 0,
            [side]: 0,
            width: "45%",
            background: `radial-gradient(ellipse at ${side} center, ${i ? "#2962ff" : "#ff1744"} 0%, transparent 70%)`,
            "@keyframes ffInjAmbSiren": { "0%, 49%": { opacity: 0.9 }, "50%, 100%": { opacity: 0 } },
            animation: `ffInjAmbSiren 420ms steps(1) ${i * 210}ms infinite`,
            [STILL]: { display: "none" },
          }}
        />
      ))}
      <Typography
        component="span"
        sx={mover(
          "ffInjAmbWords",
          { "0%, 34%": { opacity: 0, transform: "scale(.6)" }, "42%, 100%": { opacity: 1, transform: "scale(1)" } },
          { sx: words },
        )}
      >
        HE&apos;S OUT
      </Typography>
      <Typography
        component="span"
        sx={mover("ffInjAmbAside", { "0%, 40%": { opacity: 0 }, "48%, 100%": { opacity: 1 } }, { sx: aside })}
      >
        WEE-WOO WEE-WOO
      </Typography>
      <Box
        component="span"
        aria-hidden
        sx={{
          position: "absolute",
          top: "50%",
          fontSize: "1.6rem",
          lineHeight: 1,
          "@keyframes ffInjAmbDrive": {
            "0%, 6%": { left: "105%", transform: "translateY(-50%)" },
            "40%": { left: "-25%", transform: "translateY(-50%)" },
            "100%": { left: "-25%", transform: "translateY(-50%)" },
          },
          animation: `ffInjAmbDrive ${INJURY_MS}ms linear both`,
          [STILL]: { display: "none" },
        }}
      >
        🚑
      </Box>
    </>,
  );
}

// --- Cleared ---

/** A green CLEARED stamp, like the doctor's sign-off. */
function ClearedStamp() {
  return <Stamp text="CLEARED ✓" color="#00873e" paper="linear-gradient(#f4fff7, #dcf5e4)" name="ffInjClearStamp" />;
}

// --- Off IR ---

/** Spotlights and smoke, a big-fight entrance: HE'S BACK, off IR. */
function ActivatedEntrance() {
  return stage(
    {
      background: "#050505",
      color: "#fff",
      textShadow: "0 0 10px rgba(255,215,64,.8), 0 1px 2px #000",
      ...fade("ffInjEntStage"),
    },
    <>
      {[0, 1].map((i) => (
        <Box
          key={i}
          aria-hidden
          sx={{
            position: "absolute",
            top: "-60%",
            bottom: "-60%",
            width: "30%",
            left: "35%",
            background: "linear-gradient(180deg, rgba(255,236,179,.55), rgba(255,236,179,0) 80%)",
            clipPath: "polygon(45% 0, 55% 0, 100% 100%, 0 100%)",
            transformOrigin: "50% 0",
            [`@keyframes ffInjEntSpot${i}`]: {
              "0%": { transform: `rotate(${i ? -40 : 40}deg)`, opacity: 0 },
              "10%": { opacity: 1 },
              "40%, 100%": { transform: `rotate(${i ? -8 : 8}deg)`, opacity: 1 },
            },
            animation: `ffInjEntSpot${i} ${INJURY_MS}ms ease-out both`,
            [STILL]: { display: "none" },
          }}
        />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <Box
          key={i}
          component="span"
          aria-hidden
          sx={{
            position: "absolute",
            bottom: "-40%",
            left: `${8 + i * 16}%`,
            fontSize: "1.4rem",
            opacity: 0,
            "@keyframes ffInjEntSmoke": {
              "0%": { transform: "translateY(0) scale(.6)", opacity: 0 },
              "30%": { opacity: 0.5 },
              "100%": { transform: "translateY(-80%) scale(1.4)", opacity: 0 },
            },
            animation: `ffInjEntSmoke 2200ms ease-out ${i * 140}ms both`,
            [STILL]: { display: "none" },
          }}
        >
          💨
        </Box>
      ))}
      <Typography
        component="span"
        sx={mover(
          "ffInjEntWords",
          {
            "0%, 30%": { opacity: 0, transform: "scale(1.8)", filter: "blur(6px)" },
            "40%, 100%": { opacity: 1, transform: "scale(1)", filter: "blur(0)" },
          },
          { sx: { ...words, color: "#ffd740" } },
        )}
      >
        HE&apos;S BACK
      </Typography>
      <Typography
        component="span"
        sx={mover("ffInjEntAside", { "0%, 44%": { opacity: 0 }, "52%, 100%": { opacity: 1 } }, { sx: aside })}
      >
        off IR, baby
      </Typography>
    </>,
  );
}

/** Each moment's look (picked by Isaiah, Dec 2026). */
const LOOK: Record<InjuryMoment, () => ReactNode> = {
  out: OutAmbulance,
  cleared: ClearedStamp,
  activated: ActivatedEntrance,
};

const LABEL: Record<InjuryMoment, string> = {
  out: "Ruled out",
  cleared: "Cleared to play",
  activated: "Off injured reserve",
};

/** The animation itself, filling the player's part of the row (the overlay around it places it). */
export function InjuryBanner({ play }: { play: InjuryPlay }) {
  const Look = LOOK[play.kind];
  return (
    <Box key={play.n} role="status" aria-label={LABEL[play.kind]} data-injury={play.kind}>
      <Look />
    </Box>
  );
}
