import { yahooTeam } from "../../src/lib/live/types";
import type { GameWeather, WeatherFile, WeatherHour } from "../../src/lib/beta/weather";
import type { Loose } from "./beta-news";
import type { AuthResult, AuthStore } from "./core";

// Game-day weather for the beta's My Team. About once an hour the every-minute tick reads ESPN's scoreboard
// (this NFL week's games, and which stadiums are indoors), then the National Weather Service's hourly forecast
// and forecast grid for each open-air US stadium: hour-by-hour words, temperature, chance of rain or snow,
// wind and gusts, and how much snow or rain is expected during the game. It's saved as WEATHER (one item);
// pages read it from /api/beta/weather. NWS is free and needs no key, only a User-Agent. A game it can't
// forecast (abroad, more than a week off, NWS down) keeps ESPN's word and temperature.

const ESPN = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";
const NWS = "https://api.weather.gov";
const UA = "fantasy-football-weather/1.0";
const HOUR = 3_600_000;
/** Kickoff's hour and the three after it: a game runs about three and a quarter hours. */
const GAME_HOURS = 4;
const GAME_MS = 3.5 * HOUR;

/** ESPN venue id → where to ask NWS. Open-air US stadiums only; ESPN says which are indoors. */
export const STADIUMS: Record<string, [number, number]> = {
  "3839": [40.8135, -74.0745], // MetLife
  "3673": [47.5952, -122.3316], // Lumen Field
  "3628": [35.2258, -80.8528], // Bank of America Stadium
  "3806": [39.9008, -75.1675], // Lincoln Financial Field
  "3933": [41.8623, -87.6167], // Soldier Field
  "3886": [27.9759, -82.5033], // Raymond James
  "3798": [44.5013, -88.0622], // Lambeau Field
  "3874": [39.0955, -84.5161], // Paycor Stadium
  "3810": [36.1665, -86.7713], // Nissan Stadium
  "3752": [40.4468, -80.0158], // Acrisure Stadium
  "3622": [39.0489, -94.4839], // Arrowhead
  "11938": [42.7738, -78.787], // Highmark Stadium
  "3738": [42.0909, -71.2643], // Gillette Stadium
  "3814": [39.278, -76.6227], // M&T Bank Stadium
  "3937": [39.7439, -105.0201], // Empower Field
  "4738": [37.403, -121.97], // Levi's Stadium
  "3679": [41.5061, -81.6995], // Huntington Bank Field
  "3948": [25.958, -80.2389], // Hard Rock Stadium
  "3719": [38.9078, -76.8645], // Northwest Stadium
  "3712": [30.3239, -81.6373], // EverBank Stadium
};
/** Roofed but open at the sides; ESPN calls it outdoors. */
const ROOFED = new Set(["7065"]); // SoFi

async function get(url: string, nws = false): Promise<Loose> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10_000),
    headers: nws ? { "User-Agent": UA, Accept: "application/geo+json" } : undefined,
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return (await res.json()) as Loose;
}

/** "PT6H", "P1DT3H" → ms. */
function durationMs(d: string): number {
  const m = /P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/.exec(d);
  return m ? ((+(m[1] ?? 0) * 24 + +(m[2] ?? 0)) * 60 + +(m[3] ?? 0)) * 60_000 : HOUR;
}

/** A grid layer's values as [from, to, value] in ms. */
function layer(grid: Loose, name: string): [number, number, number][] {
  return (grid.properties?.[name]?.values ?? []).flatMap((v: Loose) => {
    const [at, dur] = String(v.validTime).split("/");
    const from = Date.parse(at);
    return Number.isFinite(from) && typeof v.value === "number"
      ? [[from, from + durationMs(dur ?? "PT1H"), v.value]]
      : [];
  });
}

/** The layer's value at a moment. */
const valueAt = (values: [number, number, number][], t: number) => values.find(([a, b]) => a <= t && t < b)?.[2];

/** The layer's total over a stretch, sharing each block by how much of it falls inside. */
function totalOver(values: [number, number, number][], from: number, to: number): number {
  let sum = 0;
  for (const [a, b, v] of values) {
    const overlap = Math.min(b, to) - Math.max(a, from);
    if (overlap > 0) sum += (v * overlap) / (b - a);
  }
  return sum;
}

const KMH_TO_MPH = 0.621371;
const MM_TO_IN = 1 / 25.4;
/** "10 mph", "10 to 15 mph" → the top. */
const mph = (s: unknown) => Math.max(0, ...(String(s ?? "").match(/\d+/g) ?? ["0"]).map(Number));

/** Each stadium's NWS grid ("https://api.weather.gov/gridpoints/LOT/76,72"), which never changes. */
const grids = new Map<string, string>();

async function gridOf(venue: string, [lat, lon]: [number, number]): Promise<string> {
  const hit = grids.get(venue);
  if (hit) return hit;
  const points = await get(`${NWS}/points/${lat},${lon}`, true);
  const url = String(points.properties?.forecastGridData ?? "");
  if (!url) throw new Error(`No NWS grid for venue ${venue}`);
  grids.set(venue, url);
  return url;
}

/**
 * NWS's forecast for a game. Hours already gone (the game's on) aren't in the new forecast: they're kept
 * from the last one. Null if NWS has no hours for the game yet (more than a week off).
 */
export async function nwsForecast(
  venue: string,
  at: [number, number],
  start: string,
  before?: GameWeather,
): Promise<Pick<GameWeather, "hours" | "snow" | "rain" | "updated"> | null> {
  const grid = await gridOf(venue, at);
  const [hourly, raw] = await Promise.all([get(`${grid}/forecast/hourly`, true), get(grid, true)]);
  const kickoff = Date.parse(start);
  const first = Math.floor(kickoff / HOUR) * HOUR;
  const gusts = layer(raw, "windGust");
  const fresh = new Map<number, WeatherHour>();
  for (const p of hourly.properties?.periods ?? []) {
    const t = Date.parse(p.startTime);
    if (!(t >= first && t < first + GAME_HOURS * HOUR)) continue;
    const gust = valueAt(gusts, t);
    fresh.set(t, {
      at: new Date(t).toISOString(),
      word: String(p.shortForecast ?? ""),
      temp: Math.round(Number(p.temperature)),
      pop: Math.round(Number(p.probabilityOfPrecipitation?.value ?? 0)),
      dir: String(p.windDirection ?? ""),
      wind: mph(p.windSpeed),
      ...(gust !== undefined ? { gust: Math.round(gust * KMH_TO_MPH) } : {}),
      day: !!p.isDaytime,
    });
  }
  if (!fresh.size) return null;
  for (const h of before?.hours ?? []) if (!fresh.has(Date.parse(h.at))) fresh.set(Date.parse(h.at), h);
  const hours = [...fresh.values()].sort((a, b) => a.at.localeCompare(b.at)).slice(0, GAME_HOURS);
  const snow = totalOver(layer(raw, "snowfallAmount"), kickoff, kickoff + GAME_MS) * MM_TO_IN;
  const rain = totalOver(layer(raw, "quantitativePrecipitation"), kickoff, kickoff + GAME_MS) * MM_TO_IN;
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    hours,
    ...(snow >= 0.05 ? { snow: round(snow) } : {}),
    ...(rain >= 0.02 ? { rain: round(rain) } : {}),
    ...(hourly.properties?.updateTime ? { updated: String(hourly.properties.updateTime) } : {}),
  };
}

/** This NFL week's weather, every game that hasn't finished. */
export async function buildWeather(now: number, before: WeatherFile | null): Promise<WeatherFile> {
  const board = await get(ESPN);
  const games: Record<string, GameWeather> = {};
  await Promise.all(
    (board.events ?? []).map(async (ev: Loose) => {
      const comp = ev.competitions?.[0];
      if ((comp?.status?.type?.state ?? ev.status?.type?.state) === "post") return;
      const teams = (comp?.competitors ?? []).map((c: Loose) => c.team?.abbreviation).filter(Boolean) as string[];
      if (teams.length !== 2) return;
      const venueId = String(comp.venue?.id ?? "");
      const start = String(comp.date ?? ev.date);
      const base: GameWeather = { start, venue: String(comp.venue?.fullName ?? "") };
      const espn = ev.weather ?? comp.weather;
      const espnPart: Partial<GameWeather> = espn?.displayValue
        ? {
            word: String(espn.displayValue),
            ...(typeof espn.temperature === "number" ? { temp: espn.temperature } : {}),
          }
        : {};
      let g: GameWeather;
      if (comp.venue?.indoor) g = { ...base, cover: "dome" };
      else if (ROOFED.has(venueId)) g = { ...base, cover: "roof" };
      else {
        g = { ...base, ...espnPart };
        const at = STADIUMS[venueId];
        if (at) {
          const was = before?.games[yahooTeam(teams[0])];
          try {
            const nws = await nwsForecast(venueId, at, start, was?.start === start ? was : undefined);
            // When NWS wrote it is `updated`; when this checked for a newer one, `checked`.
            if (nws) g = { ...base, ...nws, checked: new Date(now).toISOString() };
          } catch (err) {
            console.error(`Weather: NWS failed for ${base.venue}:`, String(err));
            // Keep the last NWS forecast for the game over ESPN's one line.
            if (was?.hours && was.start === start) g = was;
          }
        }
      }
      for (const t of teams) games[yahooTeam(t)] = g;
    }),
  );
  return {
    season: Number(board.season?.year),
    type: Number(board.season?.type),
    week: Number(board.week?.number),
    at: now,
    games,
  };
}

/** NWS updates about once an hour. */
const EVERY_MS = 55 * 60_000;

/** The tick's part: saves this week's weather when the last is an hour old. */
export async function weatherTick(store: AuthStore, now = Date.now()) {
  const saved = await store.getWeather();
  if (saved && now - saved.at < EVERY_MS) return;
  const next = await buildWeather(now, saved);
  if (!Number.isFinite(next.week)) throw new Error("Weather: ESPN's scoreboard had no week");
  await store.putWeather(next);
}

export async function getWeather(store: AuthStore): Promise<AuthResult> {
  return { status: 200, body: { weather: await store.getWeather() } };
}
