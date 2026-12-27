"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { alpha, type SxProps, type Theme } from "@mui/material/styles";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { loadWeather, type NflGame } from "@/lib/beta/client";
import {
  gameKind,
  gameTemp,
  gustWorthIt,
  hourKind,
  hourLabel,
  isWindy,
  kindOf,
  stickerText,
  weatherLevel,
  weatherSummary,
  type GameWeather,
  type WeatherFile,
  type WeatherKind,
} from "@/lib/beta/weather";
import type { ChatTargetInput, GameForecast } from "@/lib/beta/chat";
import { useBeta } from "./BetaContext";
import { ReactButton } from "./Chat";

// My Team's game-day weather (the beta's; see src/lib/beta/weather.ts): the weather plays faintly behind a
// player's row (rain, snow, sun, clouds), a sticker on his photo gives the temperature, and tapping it opens
// his game's forecast hour by hour.

/** NWS updates about hourly; the tick saves soon after. */
const RELOAD_MS = 15 * 60_000;
/** The forecast's kickoff and the page's are the same game within this. */
const SAME_GAME_MS = 36 * 3_600_000;

/**
 * The weather for each player's game, or null for none (off, a bye, kicked off, not a game the forecast has). The beta, the
 * league site and Second Season all use it: a game is matched by its teams and kickoff, whatever its week is called.
 */
export function useWeather(on = true) {
  const [file, setFile] = useState<WeatherFile | null>(null);
  useEffect(() => {
    if (!on) return;
    let gone = false;
    const load = () => loadWeather().then((next) => !gone && setFile((was) => next ?? was));
    load();
    const timer = setInterval(load, RELOAD_MS);
    return () => {
      gone = true;
      clearInterval(timer);
    };
  }, [on]);
  const weatherOf = useCallback(
    (team: string, g: NflGame | "bye" | "out" | "tbd" | null): GameWeather | null => {
      // Only before kickoff: once his game starts he's locked in, so its weather can't change anything.
      if (!on || !file || typeof g !== "object" || !g || g.out || (g.state && g.state !== "pre")) return null;
      const w = file.games[team];
      // The same game under both teams: the opponent the page has must be the one the forecast is for.
      if (!w || file.games[g.opp]?.start !== w.start) return null;
      // And this week's game, not next week's rematch: kickoffs within a day and a half (a flexed game moves hours).
      if (g.start && Math.abs(Date.parse(g.start) - Date.parse(w.start)) > SAME_GAME_MS) return null;
      // Kicked off (in case the live file hasn't said so).
      return Date.now() >= Date.parse(w.start) ? null : w;
    },
    [on, file],
  );
  return weatherOf;
}

/**
 * For a list of players: each one's game weather with a way to open its forecast, and the forecast sheet to render.
 * `on` false (another week, say) gives nothing.
 */
export function useWeatherRows(on = true) {
  const { gameOf } = useBeta();
  const weatherOf = useWeather(on);
  const [open, setOpen] = useState<{ w: GameWeather; title: string; sub: string; react: ChatTargetInput } | null>(null);
  const bitsOf = (p: { name: string; team: string } | null | undefined) => {
    if (!p) return null;
    const g = gameOf(p.team);
    const w = weatherOf(p.team, g);
    if (!w || !g || typeof g !== "object") return null;
    const title = g.home ? `${g.opp} @ ${p.team}` : `${p.team} @ ${g.opp}`;
    const day = new Date(w.start).toLocaleDateString([], { weekday: "short" });
    const sub = `${p.name}'s game · kickoff ${day} ${hourLabel(w.start)}`;
    // The league can react to it like anything else: the server posts its own copy of the forecast.
    const react: ChatTargetInput = {
      kind: "weather",
      team: p.team,
      player: p.name,
      title,
      start: w.start,
      forecast: w,
    };
    return { w, open: () => setOpen({ w, title, sub, react }) };
  };
  const sheet = open ? (
    <WeatherSheet w={open.w} title={open.title} sub={open.sub} react={open.react} onClose={() => setOpen(null)} />
  ) : null;
  return { bitsOf, sheet };
}

/** A repeatable spread of positions, so a row's drops don't jump around on every render. */
function spread(seed: string, n: number): number[][] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  return Array.from({ length: n }, () => [next(), next(), next(), next()]);
}

const STILL = "@media (prefers-reduced-motion: reduce)";

/** "Sat 1:31 PM", in the viewer's time. */
const when = (at: string) => new Date(at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });

/**
 * The weather faintly behind a row (which needs PLAY_ROW): it takes no space and no taps. `across`: it's in a table
 * row's first cell and spans the row, as wide as the table's box (which needs containerType inline-size).
 */
export function WeatherBackdrop({ w, seed, across = false }: { w: GameWeather; seed: string; across?: boolean }) {
  const kind = gameKind(w);
  const level = weatherLevel(w);
  const pick = <T,>(by: readonly [T, T, T]) => by[level];
  const n =
    (kind === "rain"
      ? pick([8, 24, 56])
      : kind === "snow"
        ? pick([6, 16, 34])
        : kind === "cold"
          ? pick([8, 15, 24])
          : pick([6, 10, 18])) * (across ? 2 : 1);
  const bits = useMemo(() => spread(seed, n), [seed, n]);
  // The heaviest weather's extras: splashes, debris.
  const extra = useMemo(() => spread(`${seed}+`, level === 2 ? (across ? 16 : 8) : 0), [seed, level, across]);
  // Only what changes a game: snow, rain, strong wind, freezing. Sun and clouds get no picture.
  if (kind !== "rain" && kind !== "snow" && kind !== "wind" && kind !== "cold") return null;
  const box: SxProps<Theme> = {
    position: "absolute",
    inset: 0,
    ...(across && { right: "auto", width: "100cqw" }),
    zIndex: -1,
    overflow: "hidden",
    pointerEvents: "none",
    [STILL]: { "& *, &::before, &::after": { animation: "none !important" } },
  };
  const dark = (t: Theme) => t.palette.mode === "dark";
  if (kind === "rain") {
    const hard = level === 2;
    return (
      <Box
        aria-hidden
        data-weather="rain"
        data-weather-level={level}
        sx={{
          ...box,
          background: (t) =>
            `linear-gradient(90deg, transparent 15%, ${alpha(t.palette.info.main, pick([0.05, 0.1, 0.22]))})`,
          "@keyframes ffRain": { to: { transform: "translate(-18px, 90px) rotate(14deg)" } },
          "@keyframes ffRainHard": { to: { transform: "translate(-34px, 95px) rotate(22deg)" } },
          "@keyframes ffFlash": {
            "0%, 91%, 100%": { opacity: 0 },
            "92%": { opacity: 0.55 },
            "93%": { opacity: 0.1 },
            "95%": { opacity: 0.4 },
            "97%": { opacity: 0 },
          },
          "@keyframes ffSplash": {
            from: { transform: "scale(.2)", opacity: 0.8 },
            to: { transform: "scale(1.4)", opacity: 0 },
          },
        }}
      >
        {bits.map(([x, d, delay], i) => (
          <Box
            key={i}
            component="i"
            sx={{
              position: "absolute",
              top: -24,
              left: `${x * 110}%`,
              width: hard ? 2 : 1.5,
              height: pick([9, 13, 20]),
              borderRadius: 1,
              bgcolor: (t) => alpha(dark(t) ? "#8fb8ff" : "#285fb4", pick([0.25, 0.35, 0.5])),
              transform: `rotate(${hard ? 22 : 14}deg)`,
              animation: `${hard ? "ffRainHard" : "ffRain"} ${pick([0.9, 0.6, 0.36]) + d * 0.25}s linear infinite`,
              animationDelay: `-${delay}s`,
            }}
          />
        ))}
        {hard && (
          <>
            {/* Lightning: the row flashes now and then. */}
            <Box
              component="i"
              sx={{
                position: "absolute",
                inset: 0,
                opacity: 0,
                bgcolor: (t) => alpha(dark(t) ? "#dfe8ff" : "#c8d7ff", 0.7),
                animation: `ffFlash ${6 + (bits[0]?.[1] ?? 0) * 3}s linear infinite`,
              }}
            />
            {extra.map(([x, d, delay], i) => (
              <Box
                key={`s${i}`}
                component="i"
                sx={{
                  position: "absolute",
                  bottom: 2,
                  left: `${5 + x * 90}%`,
                  width: 14,
                  height: 4,
                  opacity: 0,
                  borderRadius: "50%",
                  border: 1,
                  borderColor: (t) => alpha(dark(t) ? "#8fb8ff" : "#285fb4", 0.6),
                  animation: `ffSplash ${0.6 + d * 0.4}s ease-out infinite`,
                  animationDelay: `-${delay}s`,
                }}
              />
            ))}
          </>
        )}
      </Box>
    );
  }
  if (kind === "snow") {
    // A blizzard drives the snow sideways, in a whiteout.
    const blizzard = level === 2;
    return (
      <Box
        aria-hidden
        data-weather="snow"
        data-weather-level={level}
        sx={{
          ...box,
          background: (t) =>
            `linear-gradient(90deg, transparent 15%, ${alpha("#96afcd", pick([0.08, 0.18, 0.3]) * (dark(t) ? 0.7 : 1))})`,
          "@keyframes ffSnow": {
            "0%": { transform: "translate(0, 0)" },
            "25%": { transform: "translate(6px, 22px)" },
            "50%": { transform: "translate(-4px, 45px)" },
            "75%": { transform: "translate(5px, 68px)" },
            "100%": { transform: "translate(-2px, 90px)" },
          },
          "@keyframes ffSnowSide": { to: { transform: "translate(-160px, 80px)" } },
          "@keyframes ffHaze": { "0%, 100%": { opacity: 0.35 }, "50%": { opacity: 0.65 } },
        }}
      >
        {bits.map(([x, d, delay, s], i) => (
          <Box
            key={i}
            component="i"
            sx={{
              position: "absolute",
              top: -8,
              left: `${x * (blizzard ? 140 : 100)}%`,
              width: pick([2, 2.5, 3]) + s * pick([1.5, 2.5, 3]),
              height: pick([2, 2.5, 3]) + s * pick([1.5, 2.5, 3]),
              borderRadius: "50%",
              bgcolor: (t) => (dark(t) ? alpha("#ffffff", 0.75) : alpha("#6e8cb4", 0.6)),
              animation: blizzard
                ? `ffSnowSide ${1.1 + d * 0.6}s linear infinite`
                : `ffSnow ${pick([5, 3.4, 2.4]) + d * 2}s linear infinite`,
              animationDelay: `-${delay * 5}s`,
            }}
          />
        ))}
        {blizzard && (
          <Box
            component="i"
            sx={{
              position: "absolute",
              inset: 0,
              background: (t) => `linear-gradient(90deg, transparent, ${alpha(dark(t) ? "#c8d6e6" : "#ebf2fa", 0.55)})`,
              animation: "ffHaze 3s ease-in-out infinite",
            }}
          />
        )}
      </Box>
    );
  }
  if (kind === "wind") {
    const gale = level === 2;
    return (
      <Box
        aria-hidden
        data-weather="wind"
        data-weather-level={level}
        sx={{
          ...box,
          background: (t) =>
            `linear-gradient(90deg, transparent 20%, ${alpha(t.palette.text.secondary, pick([0.06, 0.09, 0.15]))})`,
          "@keyframes ffWind": {
            from: { left: "-30%", opacity: 0 },
            "15%": { opacity: 1 },
            "85%": { opacity: 1 },
            to: { left: "105%", opacity: 0 },
          },
          "@keyframes ffDebris": {
            from: { left: "-8%", transform: "translateY(0) rotate(0)" },
            "50%": { transform: "translateY(-10px) rotate(200deg)" },
            to: { left: "108%", transform: "translateY(6px) rotate(420deg)" },
          },
        }}
      >
        {bits.map(([y, d, delay, len], i) => (
          <Box
            key={i}
            component="i"
            sx={{
              position: "absolute",
              top: `${8 + y * 80}%`,
              width: `${12 + len * (gale ? 28 : 16)}%`,
              height: gale ? 2 : 1.5,
              borderRadius: 1,
              background: (t) =>
                `linear-gradient(90deg, transparent, ${alpha(dark(t) ? "#cfd8e3" : "#5b6b7d", pick([0.35, 0.45, 0.6]))}, transparent)`,
              animation: `ffWind ${pick([1.6, 1.0, 0.6]) + d * 0.6}s linear infinite`,
              animationDelay: `-${delay * 2}s`,
            }}
          />
        ))}
        {/* A gale blows debris across. */}
        {extra.slice(0, across ? 6 : 3).map(([y, d, delay], i) => (
          <Box
            key={`d${i}`}
            component="i"
            sx={{
              position: "absolute",
              left: "-8%",
              top: `${20 + y * 55}%`,
              width: 7,
              height: 4,
              borderRadius: "0 4px 0 4px",
              bgcolor: "#9c7a3c",
              opacity: 0.75,
              animation: `ffDebris ${1.2 + d * 0.6}s linear infinite`,
              animationDelay: `-${delay * 1.5}s`,
            }}
          />
        ))}
      </Box>
    );
  }
  // Freezing: icicles along the top and frost twinkling; bitter cold frosts the row's edges.
  const icicles = bits.slice(0, Math.ceil(bits.length * 0.6));
  const sparkles = bits.slice(icicles.length);
  const bitter = level === 2;
  return (
    <Box
      aria-hidden
      data-weather="cold"
      data-weather-level={level}
      sx={{
        ...box,
        background: (t) =>
          `linear-gradient(90deg, transparent 15%, ${alpha("#8cc8f5", pick([0.14, 0.22, 0.34]) * (dark(t) ? 0.6 : 1))})`,
        "@keyframes ffTwinkle": {
          "0%, 100%": { opacity: 0, transform: "rotate(45deg) scale(.4)" },
          "50%": { opacity: 1, transform: "rotate(45deg) scale(1)" },
        },
        "@keyframes ffDrip": {
          "0%, 80%": { transform: "scaleY(1)" },
          "90%": { transform: "scaleY(1.12)" },
          "100%": { transform: "scaleY(1)" },
        },
        "@keyframes ffFrost": { "0%, 100%": { opacity: 0.55 }, "50%": { opacity: 0.9 } },
      }}
    >
      {icicles.map(([x, d, delay, len], i) => (
        <Box
          key={`i${i}`}
          component="i"
          sx={{
            position: "absolute",
            top: 0,
            left: `${x * 100}%`,
            width: 0,
            height: 0,
            borderLeft: `${bitter ? 3.5 : 3}px solid transparent`,
            borderRight: `${bitter ? 3.5 : 3}px solid transparent`,
            borderTop: (t) =>
              `${pick([5, 7, 11]) + len * pick([5, 9, 12])}px solid ${alpha(dark(t) ? "#cfeaff" : "#6fb0e0", 0.55)}`,
            transformOrigin: "top",
            animation: `ffDrip ${3 + d * 3}s ease-in-out infinite`,
            animationDelay: `-${delay * 5}s`,
          }}
        />
      ))}
      {sparkles.map(([x, d, delay, y], i) => (
        <Box
          key={`s${i}`}
          component="i"
          sx={{
            position: "absolute",
            top: `${25 + y * 60}%`,
            left: `${x * 100}%`,
            width: 5,
            height: 5,
            bgcolor: (t) => alpha(dark(t) ? "#ffffff" : "#5aa7e0", 0.6),
            transform: "rotate(45deg)",
            animation: `ffTwinkle ${1.8 + d * 2}s ease-in-out infinite`,
            animationDelay: `-${delay * 3}s`,
          }}
        />
      ))}
      {bitter && (
        <>
          <Box
            component="i"
            sx={{
              position: "absolute",
              inset: 0,
              boxShadow: (t) => `inset 0 0 18px 6px ${alpha(dark(t) ? "#9fc9ec" : "#c8e6ff", 0.85)}`,
              animation: "ffFrost 3s ease-in-out infinite",
            }}
          />
          <Box
            component="i"
            sx={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 5,
              opacity: 0.8,
              background: (t) =>
                `repeating-linear-gradient(90deg, ${alpha(dark(t) ? "#cfeaff" : "#dcf0ff", 0.9)} 0 3px, transparent 3px 7px)`,
            }}
          />
        </>
      )}
    </Box>
  );
}

const CLOUD = "M7 19h10.5a4.2 4.2 0 0 0 .6-8.36A6 6 0 0 0 6.4 9.6 4.7 4.7 0 0 0 7 19z";

/** A small weather picture: drops fall, flakes drift, the sun's rays turn. */
export function WeatherIcon({ kind, size = 14, still = false }: { kind: WeatherKind; size?: number; still?: boolean }) {
  const move = (a: string) => (still ? undefined : a);
  const sx: SxProps<Theme> = {
    width: size,
    height: size,
    flexShrink: 0,
    overflow: "visible",
    "@keyframes ffSpin": { to: { transform: "rotate(360deg)" } },
    "@keyframes ffDrop": {
      "0%": { transform: "translateY(-3px)", opacity: 0 },
      "25%": { opacity: 1 },
      "100%": { transform: "translateY(6px)", opacity: 0 },
    },
    "@keyframes ffFlake": {
      "0%": { transform: "translate(0,-3px)", opacity: 0 },
      "25%": { opacity: 1 },
      "60%": { transform: "translate(1.2px,2px)" },
      "100%": { transform: "translate(-1px,6px)", opacity: 0 },
    },
    [STILL]: { "& *": { animation: "none !important", opacity: "1 !important" } },
  };
  if (kind === "sun")
    return (
      <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={sx}>
        <Box
          component="g"
          stroke="#f2a900"
          strokeWidth={2}
          strokeLinecap="round"
          sx={{ transformOrigin: "12px 12px", animation: move("ffSpin 9s linear infinite") }}
        >
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="12" y1="2.2" x2="12" y2="4.6" transform={`rotate(${a} 12 12)`} />
          ))}
        </Box>
        <circle cx="12" cy="12" r="4.6" fill="#ffc21a" />
      </Box>
    );
  if (kind === "moon")
    return (
      <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={sx}>
        <path d="M15.5 3.5a8.5 8.5 0 1 0 5 15 7 7 0 0 1-5-15z" fill="#9fb4d8" />
      </Box>
    );
  if (kind === "rain" || kind === "snow")
    return (
      <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={sx}>
        <path d={CLOUD} transform="translate(0,-4)" fill={kind === "rain" ? "#8fa3bd" : "#a9b6c6"} />
        {[8, 12, 16].map((x, i) =>
          kind === "rain" ? (
            <Box
              key={x}
              component="line"
              x1={x}
              y1={17}
              x2={x - 1}
              y2={20}
              stroke="#2a6bd1"
              strokeWidth={1.8}
              strokeLinecap="round"
              sx={{ animation: move(`ffDrop .9s linear ${i * 0.3}s infinite`), opacity: still ? 1 : 0 }}
            />
          ) : (
            <Box
              key={x}
              component="circle"
              cx={x}
              cy={18.5}
              r={1.6}
              fill="#6f8fb5"
              sx={{ animation: move(`ffFlake 2.4s linear ${i * 0.8}s infinite`), opacity: still ? 1 : 0 }}
            />
          ),
        )}
      </Box>
    );
  if (kind === "cloud")
    return (
      <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={sx}>
        <path d={CLOUD} transform="translate(0,-1)" fill="#9aa3ad" />
      </Box>
    );
  if (kind === "wind") return <WindIcon size={size} still={still} />;
  if (kind === "cold")
    return (
      <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={sx}>
        <path d="M10 4a2 2 0 0 1 4 0v9.5a4.5 4.5 0 1 1-4 0z" fill="#fff" stroke="#2f7fc1" strokeWidth={1.8} />
        <circle cx="12" cy="17.5" r="2.6" fill="#2f7fc1" />
        <rect x="11.1" y="9" width="1.8" height="7" rx=".9" fill="#2f7fc1" />
      </Box>
    );
  return (
    <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={sx}>
      <path d="M3 15c3-5 15-5 18 0v4H3z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M7 19v-3m5 3v-4m5 4v-3" stroke="currentColor" strokeWidth={1.5} />
    </Box>
  );
}

function WindIcon({ size = 10, still = false }: { size?: number; still?: boolean }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        color: "#5b6b7d",
        "& path": { strokeDasharray: "14 6", animation: still ? "none" : "ffGust 1.4s linear infinite" },
        "@keyframes ffGust": { to: { strokeDashoffset: -20 } },
        [STILL]: { "& path": { animation: "none" } },
      }}
    >
      <path d="M3 8h11a3 3 0 1 0-3-3" />
      <path d="M3 13h16a3 3 0 1 1-3 3" />
    </Box>
  );
}

const TINT: Partial<Record<WeatherKind, { bg: string; border: string; color: string }>> = {
  rain: { bg: "#e3eefc", border: "#b9cff0", color: "#1e5bb8" },
  snow: { bg: "#f2f6fa", border: "#c6d3e1", color: "#3d5675" },
  wind: { bg: "#eef2f5", border: "#c3ccd6", color: "#37474f" },
  cold: { bg: "#e6f4ff", border: "#a9d4f5", color: "#1b5e8c" },
};

/**
 * The sticker on a player's photo: the weather and kickoff's temperature (DOME indoors). Tapping it opens the
 * forecast. Put it in a box with position relative around the photo.
 */
export function WeatherSticker({ w, onOpen }: { w: GameWeather; onOpen: () => void }) {
  const kind = gameKind(w);
  const temp = gameTemp(w);
  const tint = TINT[kind];
  const text = stickerText(w);
  // Narrow enough to stay under the photo: it mustn't run into a name, a team or a stat.
  const long = (text?.length ?? 0) >= 4;
  const label = w.cover
    ? `${w.cover === "roof" ? "Roof" : "Dome"}: weather won't matter. Open the forecast`
    : `${w.hours?.[0]?.word ?? w.word ?? "Weather"}${temp !== undefined ? `, ${temp}°` : ""}${
        kind === "wind" ? `, wind ${stickerText(w)} mph` : isWindy(w) ? ", windy" : ""
      }. Open the forecast`;
  return (
    <ButtonBase
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      aria-label={label}
      title={label.replace(/\. Open the forecast$/, "")}
      data-weather-sticker={kind}
      sx={{
        position: "absolute",
        left: "50%",
        bottom: -6,
        transform: "translateX(-50%)",
        zIndex: 1,
        display: "flex",
        alignItems: "center",
        gap: 0,
        height: 14,
        px: long ? "1px" : "2px",
        borderRadius: 7,
        border: 1,
        whiteSpace: "nowrap",
        fontSize: w.cover || long ? 8 : 8.5,
        fontWeight: 800,
        letterSpacing: w.cover ? 0.3 : -0.3,
        lineHeight: 1,
        fontVariantNumeric: "tabular-nums",
        boxShadow: "0 1px 2px rgba(0,0,0,.15)",
        bgcolor: tint?.bg ?? "background.paper",
        borderColor: tint?.border ?? "divider",
        color: tint?.color ?? "text.secondary",
        // A bigger target than it looks.
        "&::before": { content: '""', position: "absolute", inset: -6 },
      }}
    >
      {w.cover ? (
        w.cover.toUpperCase()
      ) : (
        <>
          <WeatherIcon kind={kind} size={long ? 8.5 : 10} />
          {text?.endsWith("%") ? (
            <>
              {text.slice(0, -1)}
              <Box component="span" sx={{ fontSize: "0.8em" }}>
                %
              </Box>
            </>
          ) : (
            text
          )}
        </>
      )}
    </ButtonBase>
  );
}

/** Where the wind blows to, as an arrow: wind from the NW blows toward the SE. */
const FROM: Record<string, number> = {
  N: 0,
  NNE: 22.5,
  NE: 45,
  ENE: 67.5,
  E: 90,
  ESE: 112.5,
  SE: 135,
  SSE: 157.5,
  S: 180,
  SSW: 202.5,
  SW: 225,
  WSW: 247.5,
  W: 270,
  WNW: 292.5,
  NW: 315,
  NNW: 337.5,
};

/** His game's forecast, hour by hour from kickoff. */
export function WeatherSheet({
  w,
  title,
  sub,
  react,
  onClose,
}: {
  w: GameWeather;
  /** "GB @ CHI" */
  title: string;
  /** "Matthew Golden's game · kickoff Sun 11a" */
  sub: string;
  /** What its React button in the corner reacts to. */
  react?: ChatTargetInput;
  onClose: () => void;
}) {
  const hours = w.hours ?? [];
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="weather-title">
      {react && (
        <Box sx={{ position: "absolute", top: { xs: 20, sm: 12 }, right: 12, zIndex: 1 }}>
          <ReactButton target={react} compact />
        </Box>
      )}
      <DialogTitle id="weather-title" sx={{ pb: 0.5, pr: react ? 8 : undefined }}>
        {title}
        {w.venue ? ` · ${w.venue}` : ""}
        <Typography variant="body2" color="textSecondary">
          {sub}
        </Typography>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
        <Box
          data-weather-summary
          sx={{
            display: "flex",
            gap: 1,
            alignItems: "flex-start",
            p: 1,
            mb: 1,
            borderRadius: 2,
            bgcolor: (t) => alpha(t.palette.info.main, 0.08),
            fontSize: "0.85rem",
            lineHeight: 1.4,
          }}
        >
          <Box sx={{ pt: "2px", color: "text.secondary" }}>
            <WeatherIcon kind={gameKind(w)} size={18} />
          </Box>
          {weatherSummary(w)}
        </Box>
        {hours.length > 0 && (
          <Table
            size="small"
            sx={{ "& td, & th": { px: 0.5, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" } }}
          >
            <TableHead>
              <TableRow sx={{ "& th": { color: "text.secondary", fontSize: "0.7rem", fontWeight: 600 } }}>
                <TableCell>Time</TableCell>
                <TableCell colSpan={2}>Weather</TableCell>
                <TableCell align="right">Temp</TableCell>
                <TableCell align="right" title="Chance of rain or snow">
                  Rain/snow
                </TableCell>
                <TableCell>Wind mph</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {hours.map((h) => {
                // The picture goes by NWS's words; the row is tinted only when it's likely.
                const kind = kindOf(h.word, h.day);
                const likely = hourKind(h);
                return (
                  <TableRow
                    key={h.at}
                    sx={{
                      bgcolor: (t) =>
                        likely === "snow"
                          ? alpha("#96afcd", 0.15)
                          : likely === "rain"
                            ? alpha(t.palette.info.main, 0.07)
                            : undefined,
                    }}
                  >
                    <TableCell sx={{ fontWeight: 700 }}>{hourLabel(h.at)}</TableCell>
                    <TableCell sx={{ width: 22 }}>
                      <WeatherIcon kind={kind} size={18} />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "normal !important", fontSize: "0.8rem", lineHeight: 1.25 }}>
                      {h.word}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {h.temp}°
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ fontWeight: 700, color: h.pop >= 30 ? "info.main" : "text.secondary" }}
                    >
                      {h.pop}%
                    </TableCell>
                    <TableCell>
                      {h.dir in FROM && (
                        <Box
                          component="span"
                          aria-hidden
                          sx={{
                            display: "inline-block",
                            width: 12,
                            textAlign: "center",
                            transform: `rotate(${FROM[h.dir]}deg)`,
                          }}
                        >
                          ↓
                        </Box>
                      )}{" "}
                      {h.dir} {h.wind}
                      {gustWorthIt(h) && (
                        <Box component="span" sx={{ color: "text.secondary" }}>
                          , gusts {h.gust}
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        <Typography variant="caption" color="textSecondary" sx={{ display: "block", mt: 1 }}>
          {hours.length
            ? [
                w.updated
                  ? `National Weather Service forecast from ${when(w.updated)}`
                  : "National Weather Service forecast",
                w.checked && `checked ${when(w.checked)}`,
              ]
                .filter(Boolean)
                .join(" · ")
            : w.cover
              ? ""
              : "ESPN's forecast. The hour-by-hour forecast shows up about a week before the game."}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

/** A weather reaction's forecast, under it in the chat and in its React window: the game, and the forecast's line. */
export function ForecastCard({ weather }: { weather: GameForecast }) {
  const w = weather.forecast;
  const day = new Date(weather.start).toLocaleDateString([], { weekday: "short" });
  return (
    <Box
      data-forecast-card
      sx={{
        display: "flex",
        gap: 1,
        alignItems: "flex-start",
        mt: 0.5,
        p: 1,
        borderRadius: 2,
        border: 1,
        borderColor: "divider",
        bgcolor: (t) => alpha(t.palette.info.main, 0.06),
        fontSize: "0.85rem",
        lineHeight: 1.4,
      }}
    >
      <Box sx={{ pt: "2px", color: "text.secondary" }}>
        <WeatherIcon kind={gameKind(w)} size={20} still />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {weather.title} · {day} {hourLabel(weather.start)}
          {w.venue ? ` · ${w.venue}` : ""}
        </Typography>
        {weatherSummary(w)}
      </Box>
    </Box>
  );
}
