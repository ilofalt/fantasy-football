import { gameKind, gameTemp, isWindy, kindOf, weatherSummary, type GameWeather, type WeatherHour } from "../weather";

const at = (h: number) => new Date(2026, 11, 27, h).toISOString();
const hr = (h: number, word: string, extra: Partial<WeatherHour> = {}): WeatherHour => ({
  at: at(h),
  word,
  temp: 30,
  pop: 10,
  dir: "NW",
  wind: 8,
  day: true,
  ...extra,
});

test("NWS's words become rain, snow, sun, moon or clouds", () => {
  expect(kindOf("Chance Light Snow")).toBe("snow");
  expect(kindOf("Rain And Snow")).toBe("snow");
  expect(kindOf("Showers And Thunderstorms")).toBe("rain");
  expect(kindOf("Mostly Sunny")).toBe("sun");
  expect(kindOf("Partly Cloudy")).toBe("sun");
  expect(kindOf("Mostly Clear", false)).toBe("moon");
  expect(kindOf("Mostly Cloudy")).toBe("cloud");
  expect(kindOf("Patchy Fog")).toBe("cloud");
});

test("a game looks like its worst hour, and says when the snow comes and the wind", () => {
  const g: GameWeather = {
    start: at(11),
    venue: "Soldier Field",
    snow: 1.6,
    hours: [
      hr(11, "Cloudy", { temp: 26 }),
      hr(12, "Snow", { pop: 70, wind: 16, gust: 26 }),
      hr(13, "Heavy Snow", { pop: 90, wind: 20, gust: 32 }),
      hr(14, "Snow Showers", { pop: 60 }),
    ],
  };
  expect(gameKind(g)).toBe("snow");
  expect(gameTemp(g)).toBe(26);
  expect(isWindy(g)).toBe(true);
  expect(weatherSummary(g)).toBe(
    "Snow from about 12p to 3p, most likely around 1p (about 2 in.). Wind NW up to 20 mph, gusts to 32.",
  );
});

test("a slight chance of rain stays cloudy, and the summary says there's a small chance", () => {
  const g: GameWeather = {
    start: at(11),
    venue: "Acrisure Stadium",
    hours: [
      hr(11, "Mostly Cloudy", { temp: 46, pop: 14 }),
      hr(12, "Mostly Cloudy", { temp: 47, pop: 14 }),
      hr(13, "Slight Chance Light Rain", { temp: 46, pop: 17 }),
      hr(14, "Slight Chance Light Rain", { temp: 45, pop: 22 }),
    ],
  };
  expect(gameKind(g)).toBe("cloud");
  expect(weatherSummary(g)).toBe("Mostly Cloudy, 47° to 45°. A small chance of rain (up to 22%). Light wind from the NW.");
});

test("a dry game, a dome, and ESPN's line alone", () => {
  const dry: GameWeather = { start: at(11), venue: "Hard Rock Stadium", hours: [hr(11, "Sunny", { temp: 75 }), hr(12, "Sunny", { temp: 77 })] };
  expect(gameKind(dry)).toBe("sun");
  expect(weatherSummary(dry)).toBe("Sunny and dry, 77° to 75°. Light wind from the NW.");
  expect(gameKind({ start: at(11), venue: "Ford Field", cover: "dome" })).toBe("cover");
  expect(weatherSummary({ start: at(11), venue: "Ford Field", cover: "dome" })).toBe(
    "Indoors at Ford Field: the weather won't matter.",
  );
  const espn: GameWeather = { start: at(11), venue: "Wembley", word: "Light rain", temp: 48 };
  expect(gameKind(espn)).toBe("rain");
  expect(gameTemp(espn)).toBe(48);
  expect(weatherSummary(espn)).toMatch(/^Light rain, 48°\./);
});
