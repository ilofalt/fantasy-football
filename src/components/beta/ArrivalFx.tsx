"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import { nameKey } from "@/lib/beta/client";
import { legsOf } from "@/lib/beta/engine";
import type { BetaState, RosterEntry } from "@/lib/beta/types";
import type { Sound } from "@/lib/notify/sound";
import { parseHash, splitArrival, splitTouchdown, type ArrivalKind } from "@/lib/permalink";
import { whenVisible } from "@/lib/visible";
import { touchdownOpened, touchdownSeen } from "../NotificationSound";

export type { ArrivalKind };

// A player joining a roster, by waiver claim (or a free-agent add) or by trade: his row in the matchup and My Team
// plays it (LivePlay.tsx's PlayOverlay), like the injury moments (InjuryFx.tsx), with the sound its notification
// makes. It plays when his note's link is tapped (arriveFromNote), and when the roster changes with the page open
// or changed since this browser last saw it (useArrivalMoments). Everywhere: the league site, the beta and Second
// Season. With reduced motion it holds still.

export interface ArrivalPlay {
  kind: ArrivalKind;
  /** Whose row: his nameKey. */
  key: string;
  n: number;
  /** His row scrolls into view: the first of his manager's new players, so he sees it however he got there. */
  scroll?: boolean;
}

/** How long each is up. */
export const ARRIVAL_MS = 4600;

/** Each one's sound: the one its notification already makes (Isaiah's pick, Dec 2026). */
const SOUND: Record<ArrivalKind, Sound> = { waiver: "waiverWon", trade: "tradeAccepted" };

let playing: ArrivalPlay[] = [];
const EMPTY: ArrivalPlay[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
let count = 0;

/**
 * Plays it on every row of this player's that's on the page, with its sound. `fromNote`: its notification was
 * tapped, so the sound plays even if one's still going (and asks for a tap if the phone won't let it). `quiet`:
 * another player arriving at the same time already has the sound, and the scroll to his row.
 */
export function playArrival(kind: ArrivalKind, key: string, { fromNote = false, quiet = false } = {}) {
  const p: ArrivalPlay = { kind, key, n: ++count, ...(quiet ? {} : { scroll: true }) };
  playing = [...playing.filter((x) => x.key !== key), p];
  emit();
  window.setTimeout(() => {
    playing = playing.filter((x) => x !== p);
    emit();
  }, ARRIVAL_MS);
  if (quiet) return;
  if (fromNote) touchdownOpened(p.n, () => playArrival(kind, key, { fromNote }), SOUND[kind]);
  else touchdownSeen(`arrival/${key}/${p.n}`, SOUND[kind]);
}

/** What's arriving on this player's row (by nameKey), if anything. */
export function useArrivalPlay(key: string | null): ArrivalPlay | null {
  const now = useSyncExternalStore(
    subscribe,
    () => playing,
    () => EMPTY,
  );
  return key ? (now.find((p) => p.key === key) ?? null) : null;
}

/** Before the rows: the page opening, and its matchup window with it. */
const OPEN_WAIT_MS = 1400;
/** A trade's full screen (MomentFx.tsx) from the same link goes first; this long at most. */
const FX_WAIT_MS = 9000;
/** After the full screen clears. */
const AFTER_FX_MS = 300;

/** A note's link was tapped (BetaApp.tsx): its players arrive on their rows once the page is up. */
export function arriveFromNote(kind: ArrivalKind, keys: readonly string[]) {
  const began = Date.now();
  let waited = false;
  const go = () => {
    if (document.querySelector("[data-fx]") && Date.now() - began < FX_WAIT_MS) {
      waited = true;
      window.setTimeout(go, 200);
      return;
    }
    if (waited) {
      waited = false;
      window.setTimeout(go, AFTER_FX_MS);
      return;
    }
    keys.forEach((k, i) => playArrival(kind, k, { fromNote: true, quiet: i > 0 }));
  };
  whenVisible(go, OPEN_WAIT_MS);
}

/** The players a roster has now and didn't before (by id). */
export const arrivalsBetween = (before: readonly string[], roster: readonly RosterEntry[]): RosterEntry[] =>
  roster.filter((r) => !before.includes(r.id));

/** How he got here: traded for (a trade that's gone through sent him to this manager), or a waiver claim or add. */
export const arrivalKind = (state: Pick<BetaState, "trades">, manager: string, id: string): ArrivalKind =>
  state.trades.some(
    (t) => t.status === "completed" && legsOf(t).some((l) => l.to === manager && l.players.includes(id)),
  )
    ? "trade"
    : "waiver";

/** More than this at once is a new season or the commissioner resetting rosters, not players joining. */
const MOST_AT_ONCE = 4;
/** Where this browser last saw each manager's roster, and when. */
const SEEN_KEY = "ff-roster-seen";
/** Older than this, what changed since is old news: it only becomes the new starting point. */
const SEEN_FOR_MS = 3 * 24 * 60 * 60 * 1000;
/** Opening the page: long enough for the rows to be up. */
const OPEN_DELAY_MS = 1200;

type Seen = Record<string, { at: number; ids: string[] }>;

function readSeen(): Seen {
  try {
    return (JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null") as Seen | null) ?? {};
  } catch {
    return {};
  }
}

function writeSeen(manager: string, ids: string[], now: number) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ ...readSeen(), [manager]: { at: now, ids } }));
  } catch {
    // ignore
  }
}

/** The players a tapped note's link is already playing (its own arrivals don't play twice). */
function linked(): string[] {
  const { anchor } = splitTouchdown(parseHash(window.location.hash).anchor);
  return splitArrival(anchor).arrival?.keys ?? [];
}

/**
 * Plays the manager's own new players (BetaContext.tsx): as his roster changes with the page open, and on opening
 * it, whoever joined since this browser last saw it. Nothing until his team has loaded.
 */
export function useArrivalMoments(state: BetaState | null, me: string | null) {
  const roster = me ? state?.teams[me]?.roster : undefined;
  const ids = useMemo(() => (roster ? roster.map((r) => r.id).sort() : null), [roster]);
  const last = useRef<{ me: string; ids: string } | null>(null);
  useEffect(() => {
    if (!me || !state || !roster || !ids) return;
    const joined = ids.join("\n");
    if (last.current?.me === me && last.current.ids === joined) return;
    const now = Date.now();
    const opening = last.current?.me !== me;
    const saved = readSeen()[me];
    const before = opening ? (saved && now - saved.at < SEEN_FOR_MS ? saved.ids : null) : last.current!.ids.split("\n");
    last.current = { me, ids: joined };
    writeSeen(me, ids, now);
    if (!before) return;
    const added = arrivalsBetween(before, roster);
    if (!added.length || added.length > MOST_AT_ONCE) return;
    const skip = linked();
    const plays = added.filter((r) => !skip.includes(nameKey(r.name)));
    // Not cancelled by the next change: these are already counted as seen. In the background, they wait for him.
    whenVisible(
      () => plays.forEach((r, i) => playArrival(arrivalKind(state, me, r.id), nameKey(r.name), { quiet: i > 0 })),
      opening ? OPEN_DELAY_MS : 0,
    );
  }, [me, state, roster, ids]);
}

/** For the browser checks and demos: window.ffArrival("trade", "Josh Allen"), or with no name on the row nearest the middle. */
export function previewArrival(kind: ArrivalKind, name?: string) {
  if (name) {
    playArrival(kind, nameKey(name));
    return nameKey(name);
  }
  const rows = [...document.querySelectorAll<HTMLElement>("[data-inj]")]
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.height > 0 && r.bottom > 0 && r.top < window.innerHeight);
  const mid = window.innerHeight / 2;
  rows.sort((a, b) => Math.abs(a.r.top + a.r.height / 2 - mid) - Math.abs(b.r.top + b.r.height / 2 - mid));
  const key = rows[0]?.el.dataset.inj;
  if (key) playArrival(kind, key);
  return key ?? null;
}

// ----- The looks -----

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

const fade = (name: string) => ({
  [`@keyframes ${name}`]: {
    "0%": { opacity: 0 },
    "6%, 88%": { opacity: 1 },
    "100%": { opacity: 0 },
  },
  animation: `${name} ${ARRIVAL_MS}ms ease-in-out both`,
});

const sweep = (name: string) => ({
  [`@keyframes ${name}`]: {
    "0%": { clipPath: "inset(0 100% 0 0)" },
    "8%, 86%": { clipPath: "inset(0 0 0 0)" },
    "96%, 100%": { clipPath: "inset(0 0 0 100%)" },
  },
  animation: `${name} ${ARRIVAL_MS}ms ease-in-out both`,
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

const mover = (
  name: string,
  frames: Record<string, CSSProperties>,
  {
    ms = ARRIVAL_MS,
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

/** An emoji that travels across the row on its own. */
const prop = (name: string, frames: Record<string, CSSProperties>, sx: object = {}, ms = ARRIVAL_MS, delay = 0) => ({
  position: "absolute",
  lineHeight: 1,
  fontSize: "1.6rem",
  [`@keyframes ${name}`]: frames,
  animation: `${name} ${ms}ms linear ${delay}ms both`,
  [STILL]: { display: "none" },
  ...sx,
});

// --- Waiver claim: moving day, a moving truck backs in and unloads him (Isaiah's pick) ---

function MovingTruck() {
  return stage(
    {
      color: "#fff",
      textShadow: "0 1px 2px rgba(0,0,0,.6)",
      background: "linear-gradient(90deg, #8d5a2b, #c58a4c 50%, #8d5a2b)",
      ...sweep("ffArrTruckStage"),
    },
    <>
      <Box
        component="span"
        aria-hidden
        sx={prop("ffArrTruckDrive", {
          "0%, 6%": { left: "-25%", top: "50%", transform: "translateY(-50%) scaleX(-1)" },
          "26%": { left: "4%", top: "50%", transform: "translateY(-50%) scaleX(-1)" },
          "27%": { left: "4%", top: "50%", transform: "translateY(-54%) scaleX(-1)" },
          "28%, 100%": { left: "4%", top: "50%", transform: "translateY(-50%) scaleX(-1)" },
        })}
      >
        🚚
      </Box>
      {[0, 1, 2].map((i) => (
        <Box
          key={i}
          component="span"
          aria-hidden
          sx={prop(
            // One name each: their paths differ, and a keyframes name is global.
            `ffArrTruckBox${i}`,
            {
              "0%": { left: "14%", top: "40%", transform: "translateY(-50%) scale(.4) rotate(0deg)", opacity: 0 },
              "8%": { opacity: 1 },
              "40%": { left: `${16 + i * 4}%`, top: "-10%", transform: "translateY(0) scale(.9) rotate(-20deg)" },
              "100%": {
                left: `${17 + (i % 2) * 5}%`,
                top: i === 2 ? "36%" : "66%",
                transform: "translateY(-50%) scale(.8) rotate(0deg)",
                opacity: 1,
              },
            },
            { fontSize: "1rem" },
            1100,
            1300 + i * 220,
          )}
        >
          📦
        </Box>
      ))}
      <Typography
        component="span"
        sx={mover(
          "ffArrTruckWords",
          { "0%, 36%": { opacity: 0, transform: "translateY(60%)" }, "44%, 100%": { opacity: 1, transform: "none" } },
          { sx: { ...words, ml: { xs: 5, sm: 8 } } },
        )}
      >
        MOVED IN
      </Typography>
      <Typography
        component="span"
        sx={mover("ffArrTruckAside", { "0%, 46%": { opacity: 0 }, "54%, 100%": { opacity: 1 } }, { sx: aside })}
      >
        new guy, same address
      </Typography>
    </>,
  );
}

// --- Trade: a Schefter alert, the insider's phone buzzing with the scoop (Isaiah's pick) ---

function SchefterAlert() {
  return stage(
    {
      color: "#fff",
      textShadow: "0 1px 2px rgba(0,0,0,.7)",
      background: "#b71c1c",
      ...fade("ffTrdSchStage"),
      "&::before": {
        content: '""',
        position: "absolute",
        inset: 0,
        background: "repeating-linear-gradient(135deg, rgba(0,0,0,.18) 0 10px, transparent 10px 20px)",
        "@keyframes ffTrdSchSlide": { from: { backgroundPosition: "0 0" }, to: { backgroundPosition: "56px 0" } },
        animation: "ffTrdSchSlide 900ms linear infinite",
        [STILL]: { animation: "none" },
      },
    },
    <>
      <Box
        component="span"
        aria-hidden
        sx={mover(
          "ffTrdSchBuzz",
          {
            "0%, 4%": { transform: "rotate(0)" },
            "6%, 14%, 22%": { transform: "rotate(-14deg)" },
            "10%, 18%, 26%": { transform: "rotate(14deg)" },
            "30%, 100%": { transform: "rotate(0)" },
          },
          { timing: "linear", sx: { fontSize: "1.3rem", lineHeight: 1 } },
        )}
      >
        📱
      </Box>
      <Box sx={{ position: "relative", lineHeight: 1 }}>
        <Typography
          component="div"
          sx={mover(
            "ffTrdSchTop",
            { "0%, 26%": { opacity: 0 }, "30%, 100%": { opacity: 1 } },
            {
              sx: {
                fontSize: { xs: "0.5rem", sm: "0.62rem" },
                fontWeight: 900,
                letterSpacing: "0.14em",
                color: "#ffcdd2",
              },
            },
          )}
        >
          🚨 SOURCES:
        </Typography>
        <Typography
          component="div"
          sx={mover(
            "ffTrdSchWords",
            {
              "0%, 32%": { opacity: 0, clipPath: "inset(0 100% 0 0)" },
              "44%, 100%": { opacity: 1, clipPath: "inset(0 0 0 0)" },
            },
            { timing: "steps(10)", sx: words },
          )}
        >
          HE&apos;S YOURS
        </Typography>
      </Box>
      <Typography
        component="span"
        sx={mover("ffTrdSchAside", { "0%, 50%": { opacity: 0 }, "58%, 100%": { opacity: 1 } }, { sx: aside })}
      >
        per league sources
      </Typography>
    </>,
  );
}

const LOOK: Record<ArrivalKind, () => ReactNode> = { waiver: MovingTruck, trade: SchefterAlert };

/** The animation itself, filling the player's part of the row (the overlay around it places it). */
export function ArrivalBanner({ play }: { play: ArrivalPlay }) {
  const Look = LOOK[play.kind];
  return (
    <Box
      key={play.n}
      role="status"
      aria-label={play.kind === "trade" ? "Traded to the roster" : "Joined the roster"}
      data-arrival={play.kind}
    >
      <Look />
    </Box>
  );
}
