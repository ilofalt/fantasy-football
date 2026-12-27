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
  hourKind,
  hourLabel,
  isWindy,
  kindOf,
  weatherSummary,
  type GameWeather,
  type WeatherFile,
  type WeatherKind,
} from "@/lib/beta/weather";
import { useBeta } from "./BetaContext";

// My Team's game-day weather (the beta's; see src/lib/beta/weather.ts): the weather plays faintly behind a
// player's row (rain, snow, sun, clouds), a sticker on his photo gives the temperature, and tapping it opens
// his game's forecast hour by hour.

/** NWS updates about hourly; the tick saves soon after. */
const RELOAD_MS = 15 * 60_000;

/** The weather for each player's game this week, or null for none (off, a bye, final, not this week). */
export function useWeather(on: boolean) {
  const { state } = useBeta();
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
  return useCallback(
    (team: string, g: NflGame | "bye" | "out" | "tbd" | null): GameWeather | null => {
      if (!on || !file || !state || typeof g !== "object" || !g || g.out || g.state === "post") return null;
      if (file.type !== 2 || file.season !== state.season || file.week !== state.week) return null;
      const w = file.games[team];
      // The same game under both teams: the opponent the page has must be the one the forecast is for.
      return w && file.games[g.opp]?.start === w.start ? w : null;
    },
    [on, file, state],
  );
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

/**
 * The weather faintly behind a row (which needs PLAY_ROW): it takes no space and no taps. `across`: it's in a table
 * row's first cell and spans the row, as wide as the table's box (which needs containerType inline-size).
 */
export function WeatherBackdrop({ w, seed, across = false }: { w: GameWeather; seed: string; across?: boolean }) {
  const kind = gameKind(w);
  const n = (kind === "rain" ? 24 : kind === "snow" ? 16 : 3) * (across ? 2 : 1);
  const bits = useMemo(() => spread(seed, n), [seed, n]);
  if (kind === "cover") return null;
  const box: SxProps<Theme> = {
    position: "absolute",
    inset: 0,
    ...(across && { right: "auto", width: "100cqw" }),
    zIndex: -1,
    overflow: "hidden",
    pointerEvents: "none",
    [STILL]: { "& *, &::before, &::after": { animation: "none !important" } },
  };
  if (kind === "rain")
    return (
      <Box
        aria-hidden
        data-weather="rain"
        sx={{
          ...box,
          background: (t) => `linear-gradient(90deg, transparent 25%, ${alpha(t.palette.info.main, 0.1)})`,
          "@keyframes ffRain": { to: { transform: "translate(-18px, 90px) rotate(14deg)" } },
        }}
      >
        {bits.map(([x, d, delay], i) => (
          <Box
            key={i}
            component="i"
            sx={{
              position: "absolute",
              top: -20,
              left: `${x * 105}%`,
              width: 1.5,
              height: 13,
              borderRadius: 1,
              bgcolor: (t) => alpha(t.palette.mode === "dark" ? "#8fb8ff" : "#285fb4", 0.35),
              transform: "rotate(14deg)",
              animation: `ffRain ${0.55 + d * 0.3}s linear infinite`,
              animationDelay: `-${delay}s`,
            }}
          />
        ))}
      </Box>
    );
  if (kind === "snow")
    return (
      <Box
        aria-hidden
        data-weather="snow"
        sx={{
          ...box,
          background: (t) => `linear-gradient(90deg, transparent 25%, ${alpha("#96afcd", t.palette.mode === "dark" ? 0.12 : 0.18)})`,
          "@keyframes ffSnow": {
            "0%": { transform: "translate(0, 0)" },
            "25%": { transform: "translate(6px, 22px)" },
            "50%": { transform: "translate(-4px, 45px)" },
            "75%": { transform: "translate(5px, 68px)" },
            "100%": { transform: "translate(-2px, 90px)" },
          },
        }}
      >
        {bits.map(([x, d, delay, s], i) => (
          <Box
            key={i}
            component="i"
            sx={{
              position: "absolute",
              top: -8,
              left: `${x * 100}%`,
              width: 2.5 + s * 2.5,
              height: 2.5 + s * 2.5,
              borderRadius: "50%",
              bgcolor: (t) => (t.palette.mode === "dark" ? alpha("#ffffff", 0.7) : alpha("#6e8cb4", 0.55)),
              animation: `ffSnow ${3 + d * 2.5}s linear infinite`,
              animationDelay: `-${delay * 5}s`,
            }}
          />
        ))}
      </Box>
    );
  if (kind === "sun" || kind === "moon") {
    const color = kind === "sun" ? "#ffcd3c" : "#9fb4d8";
    return (
      <Box
        aria-hidden
        data-weather={kind}
        sx={{
          ...box,
          "@keyframes ffGlow": { from: { transform: "scale(.92)", opacity: 0.8 }, to: { transform: "scale(1.08)", opacity: 1 } },
          "@keyframes ffTurn": { to: { transform: "rotate(360deg)" } },
          "&::before": {
            content: '""',
            position: "absolute",
            right: -40,
            top: -60,
            width: 170,
            height: 170,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${alpha(color, 0.36)}, ${alpha(color, 0.1)} 45%, transparent 70%)`,
            animation: "ffGlow 3.5s ease-in-out infinite alternate",
          },
          ...(kind === "sun" && {
            "&::after": {
              content: '""',
              position: "absolute",
              right: -115,
              top: -135,
              width: 320,
              height: 320,
              background: `repeating-conic-gradient(${alpha("#ffbe28", 0.13)} 0 6deg, transparent 6deg 22deg)`,
              mask: "radial-gradient(circle, #000 20%, transparent 62%)",
              animation: "ffTurn 40s linear infinite",
            },
          }),
        }}
      />
    );
  }
  return (
    <Box
      aria-hidden
      data-weather="cloud"
      sx={{ ...box, "@keyframes ffCloud": { from: { transform: "translateX(-140px)" }, to: { transform: "translateX(1200px)" } } }}
    >
      {bits.map(([y, d, delay, wide], i) => (
        <Box
          key={i}
          component="i"
          sx={{
            position: "absolute",
            top: `${y * 60}%`,
            left: 0,
            width: 70 + wide * 60,
            height: 28,
            borderRadius: 5,
            bgcolor: (t) => alpha(t.palette.text.secondary, 0.1),
            filter: "blur(5px)",
            animation: `ffCloud ${20 + d * 12}s linear infinite`,
            animationDelay: `-${delay * 30}s`,
          }}
        />
      ))}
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
  return (
    <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={sx}>
      <path d="M3 15c3-5 15-5 18 0v4H3z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M7 19v-3m5 3v-4m5 4v-3" stroke="currentColor" strokeWidth={1.5} />
    </Box>
  );
}

function WindIcon() {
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
        width: 10,
        height: 10,
        flexShrink: 0,
        "& path": { strokeDasharray: "14 6", animation: "ffGust 1.4s linear infinite" },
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
  sun: { bg: "#fff4d6", border: "#f3d58a", color: "#9a5800" },
};

/**
 * The sticker on a player's photo: the weather and kickoff's temperature (DOME indoors). Tapping it opens the
 * forecast. Put it in a box with position relative around the photo.
 */
export function WeatherSticker({ w, onOpen }: { w: GameWeather; onOpen: () => void }) {
  const kind = gameKind(w);
  const temp = gameTemp(w);
  const tint = TINT[kind];
  const label = w.cover
    ? `${w.cover === "roof" ? "Roof" : "Dome"}: weather won't matter. Open the forecast`
    : `${w.hours?.[0]?.word ?? w.word ?? "Weather"}${temp !== undefined ? `, ${temp}°` : ""}${isWindy(w) ? ", windy" : ""}. Open the forecast`;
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
        gap: "1px",
        height: 14,
        px: "3px",
        borderRadius: 7,
        border: 1,
        whiteSpace: "nowrap",
        fontSize: w.cover ? 8 : 9.5,
        fontWeight: 800,
        letterSpacing: w.cover ? 0.3 : 0,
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
          <WeatherIcon kind={kind} size={11} />
          {temp !== undefined && `${temp}°`}
          {isWindy(w) && <WindIcon />}
        </>
      )}
    </ButtonBase>
  );
}

/** Where the wind blows to, as an arrow: wind from the NW blows toward the SE. */
const FROM: Record<string, number> = {
  N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
  S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5,
};

/** His game's forecast, hour by hour from kickoff. */
export function WeatherSheet({
  w,
  title,
  sub,
  onClose,
}: {
  w: GameWeather;
  /** "GB @ CHI" */
  title: string;
  /** "Matthew Golden's game · kickoff Sun 11a" */
  sub: string;
  onClose: () => void;
}) {
  const hours = w.hours ?? [];
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="weather-title">
      <DialogTitle id="weather-title" sx={{ pb: 0.5 }}>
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
          <Table size="small" sx={{ "& td, & th": { px: 0.5, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" } }}>
            <TableHead>
              <TableRow sx={{ "& th": { color: "text.secondary", fontSize: "0.7rem", fontWeight: 600 } }}>
                <TableCell>Time</TableCell>
                <TableCell colSpan={2}>Weather</TableCell>
                <TableCell align="right">Temp</TableCell>
                <TableCell align="right" title="Chance of rain or snow">
                  Rain/snow
                </TableCell>
                <TableCell title="Wind, mph (gusts)">Wind mph</TableCell>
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
                    <TableCell align="right" sx={{ fontWeight: 700, color: h.pop >= 30 ? "info.main" : "text.secondary" }}>
                      {h.pop}%
                    </TableCell>
                    <TableCell>
                      {h.dir in FROM && (
                        <Box
                          component="span"
                          aria-hidden
                          sx={{ display: "inline-block", width: 12, textAlign: "center", transform: `rotate(${FROM[h.dir]}deg)` }}
                        >
                          ↓
                        </Box>
                      )}{" "}
                      {h.dir} {h.wind}
                      {h.gust !== undefined && h.gust > h.wind && (
                        <Box component="span" sx={{ color: "text.secondary" }}>
                          {" "}
                          g{h.gust}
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
            ? `National Weather Service hourly forecast${
                w.updated
                  ? ` · updated ${new Date(w.updated).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}`
                  : ""
              }`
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
