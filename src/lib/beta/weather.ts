// Game-day weather for the beta's My Team: the National Weather Service's hourly forecast at each open-air
// stadium, saved by the every-minute tick (lambda/auth/weather.ts) about once an hour. Domes say so. A game
// NWS can't forecast (abroad, too far off, NWS down) gets ESPN's word and temperature instead.

/** One hour of a game, as NWS forecasts it. */
export interface WeatherHour {
  /** The hour's start, ISO. */
  at: string;
  /** NWS's words, e.g. "Chance Light Snow". */
  word: string;
  /** °F */
  temp: number;
  /** Chance of rain or snow that hour, %. */
  pop: number;
  /** Where the wind comes from, e.g. "NW". */
  dir: string;
  /** mph */
  wind: number;
  /** mph, when NWS gives one. */
  gust?: number;
  day: boolean;
}

export interface GameWeather {
  /** Kickoff, ISO. */
  start: string;
  venue: string;
  /** Under a roof: no weather to show. "roof" is SoFi's, roofed but open at the sides. */
  cover?: "dome" | "roof";
  /** From NWS: kickoff's hour and the three after it. */
  hours?: WeatherHour[];
  /** Expected during the game, inches (NWS). */
  snow?: number;
  rain?: number;
  /** When NWS last updated the forecast, ISO. */
  updated?: string;
  /** When this last asked NWS for it, ISO. */
  checked?: string;
  /** ESPN's, when there are no hours. */
  word?: string;
  temp?: number;
}

/** What /api/beta/weather gives: the NFL week ESPN is on, each game under both teams (Yahoo style). */
export interface WeatherFile {
  season: number;
  /** ESPN's season type: 2 the regular season, 3 the playoffs. */
  type: number;
  week: number;
  /** When it was saved, ms. */
  at: number;
  games: Record<string, GameWeather>;
}

export type WeatherKind = "snow" | "rain" | "wind" | "cold" | "sun" | "moon" | "cloud" | "cover";

/** Freezing: 32° or colder. */
export const FREEZING = 32;
/** A steady wind this strong (mph), for at least half the game, makes it a wind game. */
export const HIGH_WIND = 20;

/** What a forecast's words look like. */
export function kindOf(word: string, day = true): "snow" | "rain" | "sun" | "moon" | "cloud" {
  const w = word.toLowerCase();
  if (/snow|flurr|sleet|ice|wintry|freezing/.test(w)) return "snow";
  if (/rain|shower|drizzle|thunder|storm/.test(w)) return "rain";
  if (/cloudy|overcast|fog|haze|smoke/.test(w) && !/partly|mostly sunny|mostly clear/.test(w)) return "cloud";
  if (/sun|clear|fair|partly/.test(w)) return day ? "sun" : "moon";
  return "cloud";
}

/** An hour likely enough to be wet to show as rain or snow; "Slight Chance Light Rain" at 20% isn't. */
export const LIKELY = 30;

/** What an hour shows as: rain or snow only at LIKELY or more, otherwise clouds. */
export function hourKind(h: WeatherHour): "snow" | "rain" | "sun" | "moon" | "cloud" {
  const kind = kindOf(h.word, h.day);
  return (kind === "rain" || kind === "snow") && h.pop < LIKELY ? "cloud" : kind;
}

/** Strong wind for at least half the game. */
export function isWindGame(g: GameWeather): boolean {
  const hours = g.hours ?? [];
  return hours.length > 0 && hours.filter((h) => h.wind >= HIGH_WIND).length * 2 >= hours.length;
}

/** 32° or colder at some point in the game. */
export function isFreezing(g: GameWeather): boolean {
  const temps = g.hours?.length ? g.hours.map((h) => h.temp) : g.temp !== undefined ? [g.temp] : [];
  return temps.some((t) => t <= FREEZING);
}

/**
 * The game's look, most important first: snow or rain if an hour is likely to have it, then strong steady wind,
 * then freezing, otherwise kickoff's sky.
 */
export function gameKind(g: GameWeather): WeatherKind {
  if (g.cover) return "cover";
  const hours = g.hours ?? [];
  const kinds = hours.length ? hours.map(hourKind) : [kindOf(g.word ?? "", true)];
  if (kinds.includes("snow")) return "snow";
  if (kinds.includes("rain")) return "rain";
  if (isWindGame(g)) return "wind";
  if (isFreezing(g)) return "cold";
  return kinds[0];
}

/** How strong a game's weather is: 0 light, 1 steady, 2 heavy (a downpour, a blizzard, a gale, bitter cold). */
export type WeatherLevel = 0 | 1 | 2;

const HEAVY_RAIN = /heavy|thunder|storm/i;
const HEAVY_SNOW = /heavy|blizzard/i;
const LIGHT_WET = /light|drizzle|flurr/i;

/**
 * How strong the game's look is, from its worst hour. Rain or snow: light under 60% (or only light rain,
 * drizzle, flurries), steady at 60%, heavy at 80% with heavy rain or thunderstorms (½ in.+), or heavy snow
 * (2 in.+, or snow in 25 mph wind). Wind: 30 mph or gusts of 40 is steady, 40 or 50 heavy. Cold: 20° steady,
 * 10° heavy.
 */
export function weatherLevel(g: GameWeather): WeatherLevel {
  const kind = gameKind(g);
  const hours = g.hours ?? [];
  if (kind === "rain" || kind === "snow") {
    const wet = hours.filter((h) => hourKind(h) === kind);
    if (!wet.length) return 0;
    const pop = Math.max(...wet.map((h) => h.pop));
    const heavy =
      kind === "rain"
        ? wet.some((h) => HEAVY_RAIN.test(h.word)) || (g.rain ?? 0) >= 0.5
        : wet.some((h) => HEAVY_SNOW.test(h.word)) || (g.snow ?? 0) >= 2 || wet.some((h) => h.wind >= 25);
    if (pop >= 80 && heavy) return 2;
    return pop >= 60 && !wet.every((h) => LIGHT_WET.test(h.word)) ? 1 : 0;
  }
  if (kind === "wind") {
    const wind = Math.max(...hours.map((h) => h.wind));
    const gust = Math.max(0, ...hours.map((h) => h.gust ?? 0));
    return wind >= 40 || gust >= 50 ? 2 : wind >= 30 || gust >= 40 ? 1 : 0;
  }
  if (kind === "cold") {
    const low = Math.min(...hours.map((h) => h.temp));
    return low <= 10 ? 2 : low <= 20 ? 1 : 0;
  }
  return 0;
}

/**
 * The sticker's number: the worst hour's chance of rain or snow ("70%"), the strongest steady wind ("32"),
 * the coldest hour ("8°"); otherwise kickoff's temperature. Short, so it fits under the photo.
 */
export function stickerText(g: GameWeather): string | undefined {
  const kind = gameKind(g);
  const hours = g.hours ?? [];
  if ((kind === "rain" || kind === "snow") && hours.length) {
    const wet = hours.filter((h) => hourKind(h) === kind);
    if (wet.length) return `${Math.max(...wet.map((h) => h.pop))}%`;
  }
  if (kind === "wind" && hours.length) return String(Math.max(...hours.map((h) => h.wind)));
  if (kind === "cold" && hours.length) return `${Math.min(...hours.map((h) => h.temp))}°`;
  const temp = gameTemp(g);
  return temp !== undefined ? `${temp}°` : undefined;
}

/** Gusts worth showing: 20 mph or more, or well over the steady wind. */
export const gustWorthIt = (h: Pick<WeatherHour, "wind" | "gust">) =>
  h.gust !== undefined && h.gust > h.wind && (h.gust >= 20 || h.gust >= h.wind + 10);

/** Kickoff's temperature. */
export const gameTemp = (g: GameWeather): number | undefined => g.hours?.[0]?.temp ?? g.temp;

/** Windy enough to matter: 15 mph or gusts of 25. */
export const isWindy = (g: GameWeather) => (g.hours ?? []).some((h) => h.wind >= 15 || (h.gust ?? 0) >= 25);

/** "1p", "12p", "8:15p", in the viewer's time. */
export function hourLabel(at: string): string {
  const t = new Date(at);
  const h = t.getHours();
  const m = t.getMinutes();
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "a" : "p"}`;
}

const inches = (n: number) =>
  n < 0.25 ? "under ¼ in." : n < 1 ? `about ${Math.round(n * 4) / 4} in.` : `about ${Math.round(n)} in.`;
const plural = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * One line on the game: when it snows or rains, how much, and the wind. E.g. "Snow from about 12p to 2p,
 * heaviest around 1p (about 2 in.). Wind NW up to 20 mph, gusts to 32."
 */
export function weatherSummary(g: GameWeather): string {
  if (g.cover === "roof")
    return `${g.venue} has a roof. Rain and snow stay out; the sides are open, so it can be breezy.`;
  if (g.cover) return `Indoors at ${g.venue}: the weather won't matter.`;
  const hours = g.hours ?? [];
  if (!hours.length)
    return g.word
      ? `${g.word}${g.temp !== undefined ? `, ${g.temp}°` : ""}. No hour-by-hour forecast for this game yet.`
      : "No forecast yet.";
  const parts: string[] = [];
  const kind = gameKind(g);
  if (kind === "snow" || kind === "rain") {
    const wet = hours.filter((h) => hourKind(h) === kind);
    const first = wet[0];
    const last = wet[wet.length - 1];
    const peak = wet.reduce((a, b) => (b.pop > a.pop ? b : a));
    const amount = kind === "snow" ? g.snow : g.rain;
    const span =
      wet.length === 1
        ? `around ${hourLabel(first.at)}`
        : `from about ${hourLabel(first.at)} to ${hourLabel(new Date(Date.parse(last.at) + 3_600_000).toISOString())}`;
    parts.push(
      `${plural(kind)} ${span}${wet.length > 2 ? `, most likely around ${hourLabel(peak.at)}` : ""}` +
        (amount ? ` (${inches(amount)})` : "") +
        ".",
    );
  } else {
    const temps = hours.map((h) => h.temp);
    const maybe = hours.find((h) => h.pop >= 15 && ["rain", "snow"].includes(kindOf(h.word, h.day)));
    const dry = Math.max(...hours.map((h) => h.pop)) < 20;
    parts.push(
      // A freezing game's temperatures come in their own line below.
      `${hours[0].word}${dry ? " and dry" : ""}${isFreezing(g) ? "" : `, ${Math.max(...temps)}° to ${Math.min(...temps)}°`}.` +
        (maybe
          ? ` A small chance of ${kindOf(maybe.word) === "snow" ? "snow" : "rain"} (up to ${Math.max(...hours.map((h) => h.pop))}%).`
          : ""),
    );
  }
  const first = hours[0].temp;
  const last = hours[hours.length - 1].temp;
  if (isFreezing(g))
    parts.push(`Below freezing: ${first}° at kickoff${last !== first ? `, ${last}° by the end` : ""}.`);
  const top = hours.reduce((a, b) => (b.wind > a.wind ? b : a));
  const low = Math.min(...hours.map((h) => h.wind));
  const gusty = hours.filter(gustWorthIt);
  const gust = gusty.length ? `, gusts to ${Math.max(...gusty.map((h) => h.gust ?? 0))}` : "";
  if (isWindGame(g))
    parts.push(`Windy all game: ${top.dir} ${low === top.wind ? top.wind : `${low}–${top.wind}`} mph${gust}.`);
  else if (isWindy(g)) parts.push(`Wind ${top.dir} up to ${top.wind} mph${gust}.`);
  else parts.push(`Light wind${top.dir ? ` from the ${top.dir}` : ""}.`);
  return parts.join(" ");
}
