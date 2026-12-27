/** @jest-environment node */
import { buildWeather, weatherTick } from "../weather";
import { createMemoryStore } from "../memory";

const KICKOFF = "2026-12-27T18:00Z";
const hour = (h: number) => new Date(Date.parse(KICKOFF) + h * 3_600_000).toISOString();

const board = {
  season: { year: 2026, type: 2 },
  week: { number: 16 },
  events: [
    {
      // Soldier Field: open air, NWS forecasts it.
      date: KICKOFF,
      competitions: [
        {
          date: KICKOFF,
          status: { type: { state: "pre" } },
          venue: { id: "3933", fullName: "Soldier Field", indoor: false },
          competitors: [{ team: { abbreviation: "GB" } }, { team: { abbreviation: "CHI" } }],
        },
      ],
      weather: { displayValue: "Snow", temperature: 25 },
    },
    {
      date: KICKOFF,
      competitions: [
        {
          date: KICKOFF,
          status: { type: { state: "pre" } },
          venue: { id: "3687", fullName: "AT&T Stadium", indoor: true },
          competitors: [{ team: { abbreviation: "WSH" } }, { team: { abbreviation: "DAL" } }],
        },
      ],
    },
    {
      // Abroad: no NWS, ESPN's line.
      date: KICKOFF,
      competitions: [
        {
          date: KICKOFF,
          status: { type: { state: "pre" } },
          venue: { id: "5534", fullName: "Tottenham Hotspur Stadium", indoor: false },
          competitors: [{ team: { abbreviation: "JAX" } }, { team: { abbreviation: "LAR" } }],
        },
      ],
      weather: { displayValue: "Light rain", temperature: 48 },
    },
    {
      date: KICKOFF,
      competitions: [
        {
          date: KICKOFF,
          status: { type: { state: "post" } },
          venue: { id: "3622", fullName: "Arrowhead Stadium", indoor: false },
          competitors: [{ team: { abbreviation: "SF" } }, { team: { abbreviation: "KC" } }],
        },
      ],
    },
  ],
};

const periods = [-1, 0, 1, 2, 3, 4].map((h) => ({
  startTime: hour(h),
  temperature: 26 - h,
  probabilityOfPrecipitation: { value: h >= 1 && h <= 2 ? 80 : 20 },
  windSpeed: h === 2 ? "15 to 20 mph" : "10 mph",
  windDirection: "NW",
  shortForecast: h >= 1 && h <= 2 ? "Snow" : "Cloudy",
  isDaytime: true,
}));
const grid = {
  properties: {
    windGust: { values: [{ validTime: `${hour(-2)}/PT12H`, value: 51.5 }] }, // km/h, 32 mph
    snowfallAmount: { values: [{ validTime: `${hour(0)}/PT6H`, value: 50.8 }] }, // 2 in. over 6 hours
    quantitativePrecipitation: { values: [{ validTime: `${hour(0)}/PT6H`, value: 0 }] },
  },
};

function mockFetch(nwsDown = false) {
  const calls: string[] = [];
  const fn = jest.fn(async (url: string, init?: RequestInit) => {
    calls.push(url);
    const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    if (url.includes("espn.com")) return ok(board);
    expect((init?.headers as Record<string, string>)["User-Agent"]).toBeTruthy();
    if (nwsDown) return { ok: false, status: 503, json: async () => ({}) };
    if (url.includes("/points/"))
      return ok({ properties: { forecastGridData: "https://api.weather.gov/gridpoints/LOT/76,72" } });
    if (url.endsWith("/forecast/hourly")) return ok({ properties: { updateTime: hour(-20), periods } });
    if (url.endsWith("/gridpoints/LOT/76,72")) return ok(grid);
    throw new Error(`unexpected ${url}`);
  });
  return { fn, calls };
}

const real = global.fetch;
afterEach(() => {
  global.fetch = real;
});

test("open-air games get NWS's hours from kickoff, domes say so, games abroad keep ESPN's line, finals are left out", async () => {
  global.fetch = mockFetch().fn as unknown as typeof fetch;
  const file = await buildWeather(0, null);
  expect(file).toMatchObject({ season: 2026, type: 2, week: 16 });
  const chi = file.games.CHI;
  expect(file.games.GB).toEqual(chi);
  expect(chi.hours?.map((h) => h.at)).toEqual([hour(0), hour(1), hour(2), hour(3)]);
  expect(chi.hours?.[2]).toMatchObject({ word: "Snow", temp: 24, pop: 80, dir: "NW", wind: 20, gust: 32 });
  // 3.5 hours of the 6-hour block's 2 inches.
  expect(chi.snow).toBeCloseTo(1.17, 2);
  expect(chi.rain).toBeUndefined();
  expect(chi.word).toBeUndefined();
  expect(file.games.WAS).toMatchObject({ cover: "dome", venue: "AT&T Stadium" });
  expect(file.games.DAL).toMatchObject({ cover: "dome" });
  expect(file.games.JAX).toMatchObject({ word: "Light rain", temp: 48 });
  expect(file.games.JAX.hours).toBeUndefined();
  expect(file.games.KC).toBeUndefined();
});

test("when NWS is down a game keeps its last forecast, and the tick saves about once an hour", async () => {
  const store = createMemoryStore();
  const first = mockFetch();
  global.fetch = first.fn as unknown as typeof fetch;
  await weatherTick(store, 1_000_000);
  const saved = await store.getWeather();
  expect(saved?.games.CHI.hours).toHaveLength(4);

  // Ten minutes later: nothing asked.
  const later = mockFetch();
  global.fetch = later.fn as unknown as typeof fetch;
  await weatherTick(store, 1_000_000 + 10 * 60_000);
  expect(later.calls).toHaveLength(0);

  // An hour later NWS is down: Chicago's hours stay.
  global.fetch = mockFetch(true).fn as unknown as typeof fetch;
  jest.spyOn(console, "error").mockImplementation(() => {});
  await weatherTick(store, 1_000_000 + 60 * 60_000);
  const next = await store.getWeather();
  expect(next?.at).toBe(1_000_000 + 60 * 60_000);
  expect(next?.games.CHI.hours).toEqual(saved?.games.CHI.hours);
});
