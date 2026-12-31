"use client";

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type CSSProperties,
} from "react";
import Box from "@mui/material/Box";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import { nameKey } from "@/lib/beta/client";
import { liveEntryOf } from "@/lib/beta/engine";
import { liveNow } from "@/lib/beta/rules";
import type { BetaPlayer } from "@/lib/beta/types";
import {
  paceOf,
  playBetween,
  resultOf,
  touchdownCounts,
  type BadPlay,
  type BigPlay,
  type Blunder,
  type Pace,
  type Play,
  type Reading,
} from "@/lib/live/play";
import { blunderId, scorerKey, touchdownId } from "@/lib/permalink";
import { blunderSound, type Sound } from "@/lib/notify/sound";
import { readyTouchdown, touchdownOpened, touchdownSeen } from "../NotificationSound";
import { FIRST_DOWN_YELLOW } from "@/theme";
import { useBeta } from "./BetaContext";
import { ArrivalBanner, useArrivalPlay } from "./ArrivalFx";
import { InjuryBanner, useInjuryPlay } from "./InjuryFx";
import { AgainstBanner, LONG_MS, LongBanner } from "./MomentBanners";

// Players in a game stand out in My Team and the matchup window: a glowing bar and a tint, a pulsing dot by the clock,
// and points in green or red when they're ahead of or behind their projection. When a play moves someone's
// points his row flashes green or red with what it was worth, and a 20-yard play gets a banner and a
// touchdown gets a bigger one, with confetti.

/**
 * Whether a player's game is on right now, and how he's doing against his projection so far. Once it's over
 * `pace` is how he finished, so his points keep their color and it's clear he's played.
 */
/**
 * Points up to 15% under the projection stay white instead of red, for players (in their game and after it)
 * and teams: they did about what they were projected. Everywhere: the league site, the beta and Second Season.
 * The share of the projection that still counts as about on it.
 */
export const NEAR_PROJECTION = 0.15;

export function useInGame() {
  const { state, live, pointsOf, projOf, leftOf } = useBeta();
  const close = NEAR_PROJECTION;
  return (p: BetaPlayer | null): { on: boolean; pace: Pace | null } => {
    const game = p && live && liveNow(state, live) ? live.games[p.team] : undefined;
    const on = game?.state === "in";
    const points = p && (on || game?.state === "post") ? pointsOf(p) : null;
    // Started, but ESPN has no stats for the game yet: its zeros aren't real.
    if (!p || points === null || game?.unscored) return { on, pace: null };
    return {
      on,
      pace: on ? paceOf(points, projOf(p), leftOf(p), close) : resultOf(points, projOf(p), close),
    };
  };
}

export const paceColor = (pace: Pace | null) =>
  pace === "over" ? "success.main" : pace === "under" ? "error.main" : undefined;

const mix = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;
const STILL = "@media (prefers-reduced-motion: reduce)";
const PRIMARY = "var(--mui-palette-primary-main)";
/** The tint behind a player whose game is on, for a table row; InGameGlow has it everywhere else. */
export const inGameTint = mix(PRIMARY, 13);

/**
 * Behind a player whose game is on: a glowing bar down the outside edge, fading into a tint. `bar` is just the
 * bar, for a table row's first cell. Goes in a `position: relative` box; `sx` places it in part of one.
 */
export function InGameGlow({
  edge = "left",
  bar = false,
  sx,
}: {
  edge?: "left" | "right";
  bar?: boolean;
  sx?: object;
}) {
  return (
    <Box
      aria-hidden
      data-in-game
      sx={{
        position: "absolute",
        inset: 0,
        zIndex: -1,
        pointerEvents: "none",
        borderRadius: bar ? 0 : 1,
        overflow: "hidden",
        background: bar
          ? undefined
          : `linear-gradient(to ${edge === "left" ? "right" : "left"}, ${mix(PRIMARY, 30)}, ${mix(PRIMARY, 10)} 70%)`,
        ...sx,
        "&::before": {
          content: '""',
          position: "absolute",
          top: 0,
          bottom: 0,
          [edge]: 0,
          width: 4,
          bgcolor: "primary.main",
          boxShadow: `0 0 10px 1px ${PRIMARY}`,
          "@keyframes ffInGame": { "50%": { opacity: 0.35 } },
          animation: "ffInGame 1.6s ease-in-out infinite",
          [STILL]: { animation: "none" },
        },
      }}
    />
  );
}

const FLASH_MS = 2600;
const TOUCHDOWN_MS = 5000;
const BIG_MS = 3400;
const BAD_MS = 3600;
const msOf = (kind: Play["kind"]) =>
  kind === "long"
    ? LONG_MS
    : kind === "td"
      ? TOUCHDOWN_MS
      : kind === "big"
        ? BIG_MS
        : kind === "bad"
          ? BAD_MS
          : FLASH_MS;

/** `fromNote`: a touchdown from a notification, already in his points when the page opened. */
const rank = (play: Play | null) =>
  play?.kind === "long" ? 3 : play?.kind === "td" ? 2 : play?.kind === "big" || play?.kind === "bad" ? 1 : 0;

type Shown = Play & { n: number; fromNote?: true; id?: string };

// --- A touchdown from a notification ---------------------------------------------------
// Tapping "Touchdown! Tank Bigsby" opens his matchup, and his touchdown plays there once his row is on screen.

/** Time for the matchup window to finish opening first. */
const SETTLE_MS = 500;
/** A row that takes longer than this to show up missed it. */
const WAIT_MS = 30_000;

/** `blunder`: his mistake's, not a touchdown. */
type Party = { scorer: string; points: number; n: number; blunder?: { what: Blunder; count: number } };
let party: Party | null = null;
let parties = 0;
let waiting: ReturnType<typeof setTimeout> | undefined;
const partyListeners = new Set<() => void>();
function setParty(next: Party | null) {
  party = next;
  partyListeners.forEach((l) => l());
}
const onParty = (l: () => void) => {
  partyListeners.add(l);
  return () => void partyListeners.delete(l);
};
const endParty = (which: Party) => {
  if (party === which) setParty(null);
};

/**
 * Plays this scorer's touchdown (scorerKey) and what it was worth on his row, as soon as it's on the page. With
 * `blunder`, his mistake's red banner instead.
 */
export function celebrate(scorer: string, points: number, blunder?: { what: Blunder; count: number }) {
  const next = { scorer, points, n: ++parties, blunder };
  readyTouchdown(blunder ? blunderSound(blunder.what) : "touchdown");
  setParty(next);
  clearTimeout(waiting);
  waiting = setTimeout(() => endParty(next), WAIT_MS);
}

function useParty(p: BetaPlayer | null): { party: Party | null; shown: Shown | null } {
  const now = useSyncExternalStore(
    onParty,
    () => party,
    () => null,
  );
  const mine = now && p && now.scorer === scorerKey(p) ? now : null;
  const [on, setOn] = useState<Party | null>(null);
  useEffect(() => {
    if (!mine) return;
    const start = window.setTimeout(() => setOn(mine), SETTLE_MS);
    const end = window.setTimeout(() => endParty(mine), SETTLE_MS + (mine.blunder ? BAD_MS : TOUCHDOWN_MS));
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, [mine]);
  const playing = mine && on === mine ? mine : null;
  return {
    party: mine,
    shown: useMemo(
      (): Shown | null =>
        playing &&
        (playing.blunder
          ? {
              kind: "bad",
              what: playing.blunder.what,
              count: playing.blunder.count,
              points: playing.points,
              n: -playing.n,
              fromNote: true as const,
            }
          : { kind: "td", points: playing.points, n: -playing.n, fromNote: true as const }),
      [playing],
    ),
  };
}

/** His latest touchdown's id, as its notification has it. */
const touchdownOf = (p: BetaPlayer | null, line: string | undefined) =>
  p
    ? touchdownId(
        scorerKey(p),
        touchdownCounts(line).reduce((a, n) => a + n, 0),
      )
    : undefined;

/**
 * The play that just moved this player's points, for as long as it's on screen. Only a change seen while
 * the page is open counts: opening it, or a new player in the row, shows nothing (unless it was opened from
 * his touchdown's notification).
 */
export function usePlay(p: BetaPlayer | null): Shown | null {
  const { state, live } = useBeta();
  const { party: celebrating, shown: fromNote } = useParty(p);
  const file = p && live && liveNow(state, live) ? live : null;
  const entry = file && p ? liveEntryOf(file, p) : undefined;
  const id = file && p ? `${p.id} ${file.season} ${file.seasonType} ${file.week}` : null;
  const now: Reading = { points: entry?.points ?? 0, line: entry?.line, box: entry?.box, long: entry?.long };
  const [seen, setSeen] = useState<{
    id: string | null;
    was: Reading;
    play: Shown | null;
    n: number;
  }>({ id, was: now, play: null, n: 0 });
  const { was } = seen;
  if (
    seen.id !== id ||
    was.points !== now.points ||
    was.line !== now.line ||
    was.box !== now.box ||
    JSON.stringify(was.long) !== JSON.stringify(now.long)
  ) {
    const same = id !== null && seen.id === id;
    const play = same ? playBetween(was, now, p?.pos === "DEF") : null;
    // A banner stays up through whatever smaller change comes right behind it (his first down, say).
    const keep = same && (!play || rank(play) < rank(seen.play));
    // The page catching up on the touchdown it was opened for: that's already playing.
    const again = !!celebrating && (play?.kind === "td" || play?.kind === "bad");
    const n = seen.n + 1;
    setSeen({
      id,
      was: now,
      n,
      play: keep
        ? seen.play
        : again
          ? null
          : play && {
              ...play,
              n,
              id:
                play.kind === "bad" && p
                  ? blunderId(scorerKey(p), play.what, play.count)
                  : play.kind === "long" && p
                    ? `${scorerKey(p)}/long/${play.what}/${play.count}`
                    : touchdownOf(p, now.line),
            },
    });
  }
  const { play } = seen;
  useEffect(() => {
    if (!play) return;
    const t = window.setTimeout(() => setSeen((s) => (s.play === play ? { ...s, play: null } : s)), msOf(play.kind));
    return () => window.clearTimeout(t);
  }, [play]);
  return fromNote ?? play;
}

/** The confetti: where each piece lands across the banner (%), how high it flies and how it drifts (px), and its turn. */
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  left: 6 + ((i * 41) % 88),
  up: 26 + ((i * 17) % 34),
  drift: ((i * 23) % 21) - 10,
  turn: 240 + ((i * 97) % 480),
  color: [FIRST_DOWN_YELLOW, "#e53935", "#1e88e5", "#43a047", "#ffffff", "#fb8c00"][i % 6],
  // Two bursts: as the banner lands, and again as the football clears it.
  delay: (i % 2 ? 1500 : 400) + ((i * 53) % 260),
}));

function Confetti() {
  return CONFETTI.map((c, i) => (
    <Box
      key={i}
      component="span"
      style={{ "--up": `-${c.up}px`, "--drift": `${c.drift}px`, "--turn": `${c.turn}deg` } as CSSProperties}
      sx={{
        position: "absolute",
        left: `${c.left}%`,
        top: "40%",
        width: i % 3 ? 6 : 7,
        height: i % 3 ? 10 : 7,
        borderRadius: i % 3 ? "1px" : "50%",
        bgcolor: c.color,
        boxShadow: "0 0 1px rgba(0,0,0,.45)",
        "@keyframes ffConfetti": {
          "0%": { opacity: 0, transform: "translate(0, 0) scale(.3)", animationTimingFunction: "ease-out" },
          "8%": { opacity: 1 },
          "38%": {
            transform: "translate(var(--drift), var(--up)) rotate(calc(var(--turn) / 2))",
            animationTimingFunction: "ease-in",
          },
          "80%": { opacity: 1 },
          "100%": { opacity: 0, transform: "translate(calc(var(--drift) * 1.4), 64px) rotate(var(--turn))" },
        },
        animation: `ffConfetti 1.7s linear ${c.delay}ms both`,
        [STILL]: { display: "none" },
      }}
    />
  ));
}

const colorOf = (play: Pick<Play, "kind">) =>
  play.kind === "td"
    ? FIRST_DOWN_YELLOW
    : `var(--mui-palette-${play.kind === "down" || play.kind === "bad" ? "error" : "success"}-main)`;
const signed = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n).toFixed(2)}`;

/** The flash itself: two slow pulses of color. Two names, so a second play right after the first starts it over. */
function flashSx(play: Shown) {
  const c = colorOf(play);
  const name = `ffPlay-${play.kind}-${play.n % 2}`;
  return {
    [`@keyframes ${name}`]: {
      "0%, 100%": { backgroundColor: mix(c, 0) },
      "12%, 60%": { backgroundColor: mix(c, 42) },
      "36%": { backgroundColor: mix(c, 14) },
    },
    animation: `${name} ${msOf(play.kind)}ms ease-in-out both`,
    [STILL]: { animation: "none", backgroundColor: mix(c, 28) },
  };
}

/** A table row for a player that flashes with his plays (color can't cover a whole table row any other way). */
export function PlayTableRow({ player, sx, ...rest }: ComponentProps<typeof TableRow> & { player: BetaPlayer | null }) {
  const play = usePlay(player);
  return (
    <TableRow {...rest} sx={[...(Array.isArray(sx) ? sx : [sx]), play ? flashSx(play) : null] as SxProps<Theme>} />
  );
}

const MARK_ROWS = process.env.NODE_ENV !== "production";

/** For the row around a PlayOverlay: keeps the flash above the row's own color and behind its text. */
export const PLAY_ROW = {
  position: "relative",
  isolation: "isolate",
  // Its confetti flies over the rows around it.
  "&:has([data-play=td]), &:has([data-play=long])": { zIndex: 2 },
} as const;

/**
 * A player's part of a row (which needs PLAY_ROW): his flash behind what's in it, and the banner over it on a
 * touchdown or a big play. It takes no space and no taps. `flash` false leaves the color to PlayTableRow.
 */
export function PlayOverlay({ p, flash = true, sx }: { p: BetaPlayer | null; flash?: boolean; sx?: object }) {
  const { state, me } = useBeta();
  const play = usePlay(p);
  const injuryKey = p && p.pos !== "DEF" ? nameKey(p.name) : null;
  const injury = useInjuryPlay(injuryKey);
  // Just joined the roster (a waiver claim or a trade): a defense too.
  const arrival = useArrivalPlay(p ? nameKey(p.name) : null);
  // What he needs to see (a touchdown from its notification, his own player's injury news or new player): the
  // page goes to it, since he may be further down the lineup than fits on a phone.
  const box = useRef<HTMLDivElement>(null);
  const fromNote = !!play?.fromNote;
  const scrollTo = play
    ? fromNote
      ? `play${play.n}`
      : null
    : injury
      ? injury.scroll
        ? `injury${injury.n}`
        : null
      : arrival?.scroll
        ? `arrival${arrival.n}`
        : null;
  useEffect(() => {
    if (!scrollTo) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView?.({ block: "center", behavior: still ? "auto" : "smooth" });
  }, [scrollTo]);
  // The sound that goes with the gold banner: only for your own starters, not your bench or the other team.
  const slot = me && p ? state?.teams[me]?.roster.find((r) => r.id === p.id)?.slot : undefined;
  const starter = !!slot && slot !== "BN" && slot !== "IR";
  // A touchdown against you: one of this week's opponent's starters scoring. Its banner is dark, with its own sound.
  const theirs = useMemo(() => {
    if (!me || !state) return null;
    const game = state.matchups?.[String(state.week)]?.find((g) => g[0] === me || g[1] === me);
    return game ? state.teams[game[0] === me ? game[1] : game[0]] : null;
  }, [me, state]);
  const theirSlot = p ? theirs?.roster.find((r) => r.id === p.id)?.slot : undefined;
  const scoresOnMe =
    !!theirSlot &&
    theirSlot !== "BN" &&
    theirSlot !== "IR" &&
    (play?.kind === "td" || (play?.kind === "long" && play.what !== "fg"));
  // A mistake's sound plays for anyone's, on either team.
  const loudN = play?.kind === "td" || play?.kind === "bad" || play?.kind === "long" ? play.n : null;
  const id = play?.id;
  const points = play?.points ?? 0;
  const scorer = p ? scorerKey(p) : null;
  const blunder = play?.kind === "bad" ? play.what : null;
  const count = play?.kind === "bad" ? play.count : 0;
  const long = play?.kind === "long" ? play.what : null;
  useEffect(() => {
    if (loudN === null || !scorer) return;
    const sound: Sound = blunder
      ? blunderSound(blunder)
      : scoresOnMe
        ? "oppTd"
        : long === "fg"
          ? "longFg"
          : long
            ? "bigTd"
            : "touchdown";
    // Opened from its notification: always the banner and the sound, whoever's player it is.
    if (fromNote)
      touchdownOpened(loudN, () => celebrate(scorer, points, blunder ? { what: blunder, count } : undefined), sound);
    else if (id && (blunder || starter || scoresOnMe)) touchdownSeen(id, sound);
  }, [loudN, fromNote, id, points, scorer, starter, blunder, count, scoresOnMe, long]);
  const place = { position: "absolute", inset: 0, pointerEvents: "none", ...sx };
  // Not a play: the injury report changing for him (ruled Out, or cleared to play), if it just did.
  if (!play) {
    if (injury)
      return (
        <Box ref={box} sx={{ ...place, zIndex: 1, overflow: "hidden", borderRadius: 1 }}>
          <InjuryBanner play={injury} />
        </Box>
      );
    if (arrival)
      return (
        <Box ref={box} sx={{ ...place, zIndex: 1, overflow: "hidden", borderRadius: 1 }}>
          <ArrivalBanner play={arrival} />
        </Box>
      );
    // Run locally, the rows mark themselves so window.ffInjury can play one on whatever's on screen.
    return MARK_ROWS && injuryKey ? (
      <Box data-inj={injuryKey} aria-hidden sx={{ ...place, visibility: "hidden" }} />
    ) : null;
  }
  const td = play.kind === "td";
  const big = play.kind === "big";
  const bad = play.kind === "bad";
  const longPlay = play.kind === "long" ? play : null;
  return (
    <Fragment key={play.n}>
      <Box
        ref={box}
        aria-hidden
        data-play={play.kind}
        sx={{
          ...place,
          zIndex: td || big || bad || longPlay ? 1 : -1,
          overflow: "hidden",
          borderRadius: 1,
          ...(flash ? flashSx(play) : {}),
        }}
      >
        {scoresOnMe ? (
          <AgainstBanner points={play.points} long={longPlay} />
        ) : (
          <>
            {td && <Touchdown points={play.points} />}
            {longPlay && <LongBanner play={longPlay} />}
          </>
        )}
        {big && <Big play={play} />}
        {bad && <Bad play={play} />}
      </Box>
      {(td || (longPlay && longPlay.what !== "fg")) && !scoresOnMe && (
        <Box aria-hidden sx={{ ...place, zIndex: 3 }}>
          <Confetti />
        </Box>
      )}
    </Fragment>
  );
}

/** The banner: it sweeps in on first-down yellow, a football sails across, and it clears off to the points. */
function Touchdown({ points }: { points: number }) {
  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 0.75,
        color: "#1d1600",
        background: `linear-gradient(100deg, ${FIRST_DOWN_YELLOW} 40%, #fff6c9 50%, ${FIRST_DOWN_YELLOW} 60%)`,
        backgroundSize: "250% 100%",
        "@keyframes ffTdBanner": {
          "0%": { clipPath: "inset(0 100% 0 0)" },
          "9%, 80%": { clipPath: "inset(0 0 0 0)" },
          "92%, 100%": { clipPath: "inset(0 0 0 100%)" },
        },
        "@keyframes ffTdShine": { from: { backgroundPosition: "100% 0" }, to: { backgroundPosition: "0% 0" } },
        animation: `ffTdBanner ${TOUCHDOWN_MS}ms ease-in-out both, ffTdShine 1.3s linear infinite`,
        [STILL]: { animation: "none" },
      }}
    >
      <Typography
        component="span"
        sx={{
          fontFamily: (t) => t.typography.h2.fontFamily,
          fontWeight: 700,
          fontSize: { xs: "0.95rem", sm: "1.15rem" },
          lineHeight: 1,
          letterSpacing: "0.04em",
          whiteSpace: "nowrap",
          "@keyframes ffTdPop": {
            "0%, 8%": { transform: "scale(0.4)" },
            "15%": { transform: "scale(1.18)" },
            "21%, 100%": { transform: "scale(1)" },
          },
          animation: `ffTdPop ${TOUCHDOWN_MS}ms ease-out both`,
          [STILL]: { animation: "none" },
        }}
      >
        TOUCHDOWN!
      </Typography>
      <Typography
        component="span"
        sx={{ fontWeight: 800, fontSize: { xs: "0.75rem", sm: "0.9rem" }, fontVariantNumeric: "tabular-nums" }}
      >
        +{points} pts
      </Typography>
      <Box
        component="span"
        sx={{
          position: "absolute",
          top: "50%",
          fontSize: "1.3rem",
          lineHeight: 1,
          "@keyframes ffTdBall": {
            from: { left: "-15%", transform: "translateY(40%) rotate(-40deg)" },
            "50%": { transform: "translateY(-120%) rotate(320deg)" },
            to: { left: "110%", transform: "translateY(40%) rotate(680deg)" },
          },
          animation: "ffTdBall 1.5s linear 350ms both",
          [STILL]: { display: "none" },
        }}
      >
        🏈
      </Box>
    </Box>
  );
}

/** A 20-yard play's banner: a strip of turf with its yard lines rolling by. Shorter and quieter than a touchdown's. */
function Big({ play }: { play: BigPlay }) {
  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 0.75,
        color: "#fff",
        whiteSpace: "nowrap",
        textShadow: "0 1px 2px rgba(0,0,0,.6)",
        background:
          "repeating-linear-gradient(100deg, rgba(255,255,255,.28) 0 2px, transparent 2px 36px), linear-gradient(#1f7d43, #16592f)",
        "@keyframes ffBigBanner": {
          "0%": { clipPath: "inset(0 100% 0 0)" },
          "10%, 82%": { clipPath: "inset(0 0 0 0)" },
          "95%, 100%": { clipPath: "inset(0 0 0 100%)" },
        },
        // Whole yard lines each time round, so the loop doesn't jump (36px across at 100 degrees).
        "@keyframes ffBigTurf": { to: { backgroundPosition: "-36.56px 0, 0 0" } },
        animation: `ffBigBanner ${BIG_MS}ms ease-in-out both, ffBigTurf 450ms linear infinite`,
        [STILL]: { animation: "none" },
      }}
    >
      <Typography
        component="span"
        sx={{
          fontFamily: (t) => t.typography.h2.fontFamily,
          fontWeight: 700,
          fontSize: { xs: "0.85rem", sm: "1rem" },
          lineHeight: 1,
          letterSpacing: "0.03em",
        }}
      >
        {play.yards}-YD {play.by.toUpperCase()}
      </Typography>
      <Typography
        component="span"
        sx={{ fontWeight: 800, fontSize: { xs: "0.75rem", sm: "0.85rem" }, fontVariantNumeric: "tabular-nums" }}
      >
        +{play.points} pts
      </Typography>
    </Box>
  );
}

const BAD_WORDS: Record<Blunder, string> = {
  fumble: "FUMBLE!",
  int: "INTERCEPTED!",
  fg: "FG NO GOOD!",
  xp: "XP NO GOOD!",
};

/**
 * A mistake's banner: red, with the ball doing what it did. A lost fumble bounces loose, an interception gets
 * grabbed, and a missed kick doinks off the upright.
 */
function Bad({ play }: { play: BadPlay }) {
  const kick = play.what === "fg" || play.what === "xp";
  const lost = Math.abs(play.points);
  const ball = {
    position: "absolute",
    top: "50%",
    mt: "-0.6rem",
    fontSize: "1.2rem",
    lineHeight: 1,
    [STILL]: { display: "none" },
  } as const;
  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 0.75,
        color: "#fff",
        whiteSpace: "nowrap",
        textShadow: "0 1px 2px rgba(0,0,0,.6)",
        background: "linear-gradient(#a3122a, #6e0b1c)",
        "@keyframes ffBadBanner": {
          "0%": { clipPath: "inset(0 100% 0 0)" },
          "9%, 82%": { clipPath: "inset(0 0 0 0)" },
          "94%, 100%": { clipPath: "inset(0 0 0 100%)" },
        },
        animation: `ffBadBanner ${BAD_MS}ms ease-in-out both`,
        [STILL]: { animation: "none" },
      }}
    >
      <Typography
        component="span"
        sx={{
          fontFamily: (t) => t.typography.h2.fontFamily,
          fontWeight: 700,
          fontSize: { xs: "0.9rem", sm: "1.1rem" },
          lineHeight: 1,
          letterSpacing: "0.04em",
        }}
      >
        {BAD_WORDS[play.what]}
      </Typography>
      <Typography
        component="span"
        sx={{ fontWeight: 800, fontSize: { xs: "0.75rem", sm: "0.9rem" }, fontVariantNumeric: "tabular-nums" }}
      >
        −{lost} {lost === 1 ? "pt" : "pts"}
      </Typography>
      {play.what === "fumble" && (
        <Box
          component="span"
          sx={{
            ...ball,
            "@keyframes ffBadLoose": {
              "0%": { left: "-8%", transform: "translateY(-14px) rotate(0deg)" },
              "15%": { transform: "translateY(10px) rotate(160deg)" },
              "28%": { transform: "translateY(-12px) rotate(320deg)" },
              "40%": { left: "40%", transform: "translateY(10px) rotate(380deg)" },
              "52%": { transform: "translateY(-6px) rotate(250deg)" },
              "64%": { left: "58%", transform: "translateY(10px) rotate(500deg)" },
              "78%": { transform: "translateY(-14px) rotate(620deg)" },
              "100%": { left: "108%", transform: "translateY(10px) rotate(900deg)" },
            },
            animation: "ffBadLoose 2400ms linear 250ms both",
          }}
        >
          🏈
        </Box>
      )}
      {play.what === "int" && (
        <>
          <Box
            component="span"
            sx={{
              ...ball,
              "@keyframes ffBadPicked": {
                from: { left: "-8%", transform: "translateY(-12px) rotate(-30deg)" },
                to: { left: "90%", transform: "translateY(0) rotate(15deg)" },
              },
              animation: "ffBadPicked 1100ms ease-in 250ms both",
            }}
          >
            🏈
          </Box>
          <Box
            component="span"
            sx={{
              ...ball,
              mt: "-0.85rem",
              fontSize: "1.45rem",
              left: "88%",
              "@keyframes ffBadHand": {
                "0%, 38%": { opacity: 0, transform: "translateY(-22px) scale(.6)" },
                "42%": { opacity: 1, transform: "translateY(0) scale(1.15)" },
                "50%": { transform: "scale(1)" },
                "60%": { left: "88%" },
                "100%": { left: "112%", opacity: 1 },
              },
              animation: "ffBadHand 2600ms ease-in-out 250ms both",
            }}
          >
            🫳
          </Box>
        </>
      )}
      {kick && (
        <>
          <Box
            component="span"
            sx={{
              position: "absolute",
              right: "4%",
              top: 4,
              bottom: 4,
              width: 26,
              border: `3px solid ${FIRST_DOWN_YELLOW}`,
              borderBottom: 0,
              borderRadius: "2px 2px 0 0",
            }}
          />
          <Box
            component="span"
            sx={{
              position: "absolute",
              right: "1%",
              top: 0,
              fontWeight: 900,
              fontSize: "0.7rem",
              color: FIRST_DOWN_YELLOW,
              "@keyframes ffBadDoinkWord": {
                "0%": { opacity: 0, transform: "scale(.3)" },
                "40%": { opacity: 1, transform: "scale(1.3)" },
                "100%": { opacity: 0, transform: "scale(1)" },
              },
              animation: "ffBadDoinkWord 700ms ease-out 1050ms both",
              [STILL]: { display: "none" },
            }}
          >
            DOINK
          </Box>
          <Box
            component="span"
            sx={{
              ...ball,
              "@keyframes ffBadDoink": {
                "0%": { left: "-8%", transform: "translateY(8px) rotate(0deg)", opacity: 1 },
                "45%": { left: "88%", transform: "translateY(-12px) rotate(540deg)" },
                "50%": { left: "89%", transform: "translateY(-12px) rotate(560deg)" },
                "100%": { left: "20%", transform: "translateY(22px) rotate(300deg)", opacity: 0 },
              },
              animation: "ffBadDoink 1800ms linear 250ms both",
            }}
          >
            🏈
          </Box>
        </>
      )}
    </Box>
  );
}

/** "+1.30" beside his points as a play comes in (the box around his points has to be `position: relative`). */
export function PlayDelta({
  p,
  align = "right",
  under = false,
}: {
  p: BetaPlayer | null;
  align?: "left" | "right";
  under?: boolean;
}) {
  const play = usePlay(p);
  // The banners have the points on them.
  if (!play || play.kind === "td" || play.kind === "big" || play.kind === "bad") return null;
  return (
    <Box
      key={play.n}
      component="span"
      aria-hidden
      sx={{
        position: "absolute",
        // On the side away from the edge the points line up with, so it never covers them. `under`: on a phone
        // his name and the clock are there, so it goes below them instead, over his projection.
        top: under ? { xs: "1.45rem", sm: "0.15rem" } : 0,
        [align]: under ? { xs: 0, sm: "100%" } : "100%",
        [align === "right" ? "mr" : "ml"]: under ? { xs: 0, sm: 0.5 } : 0.5,
        zIndex: 2,
        px: 0.5,
        borderRadius: 1,
        fontSize: "0.75rem",
        fontWeight: 800,
        lineHeight: 1.4,
        whiteSpace: "nowrap",
        pointerEvents: "none",
        fontVariantNumeric: "tabular-nums",
        bgcolor: play.kind === "up" ? "success.main" : "error.main",
        color: play.kind === "up" ? "success.contrastText" : "error.contrastText",
        "@keyframes ffPlayDelta": {
          "0%": { opacity: 0, transform: "translateY(10px)" },
          "12%, 75%": { opacity: 1, transform: "translateY(0)" },
          "100%": { opacity: 0, transform: "translateY(-6px)" },
        },
        animation: `ffPlayDelta ${FLASH_MS}ms ease-out both`,
        [STILL]: { animation: "none" },
      }}
    >
      {signed(play.points)}
    </Box>
  );
}

/** The pulsing dot by the clock of a game that's on. */
export function LiveDot() {
  return (
    <Box
      component="span"
      role="img"
      aria-label="Playing now"
      sx={{
        display: "inline-block",
        width: 7,
        height: 7,
        mr: 0.5,
        borderRadius: "50%",
        bgcolor: "primary.main",
        verticalAlign: "0.08em",
        "@keyframes ffLiveDot": { "50%": { opacity: 0.25 } },
        animation: "ffLiveDot 1.6s ease-in-out infinite",
        [STILL]: { animation: "none" },
      }}
    />
  );
}
