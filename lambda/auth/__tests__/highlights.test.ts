/** @jest-environment node */
import type { LivePoints } from "../../../src/lib/live/types";
import { getHighlights, highlightsTick, playersIn } from "../highlights";
import { createMemoryStore } from "../memory";

const entry = (name: string, team: string, line: string) => ({ name, team, points: 1, line });
const live = {
  games: {},
  players: {
    a: entry("Khalil Shakir", "BUF", "103 Rec Yds, 1 Rec TD"),
    c: entry("Josh Allen", "BUF", "291 Pass Yds, 3 Pass TD"),
    b: entry("Dalton Kincaid", "BUF", "51 Rec Yds, 1 Rec TD"),
  },
} as unknown as LivePoints;

// Real titles from Week 16's Christmas games.
const who = (title: string, at = "2026-12-26T00:30:00Z", description = "") =>
  playersIn({ title, at, description }, live);

test("a clip goes to the players its title names", () => {
  expect(who("DJ Moore delivers a GIFT to Buffalo in the biggest moment!")).toEqual(["dj moore|BUF"]);
  expect(who("Allen and Shakir are in lockstep with TD connection!").sort()).toEqual([
    "josh allen|BUF",
    "khalil shakir|BUF",
  ]);
  expect(who("Merry Billsmas! Josh Allen dots up Kincaid for a Buffalo TD!").sort()).toEqual([
    "dalton kincaid|BUF",
    "josh allen|BUF",
  ]);
  expect(who("Who else but Shakir?!")).toEqual(["khalil shakir|BUF"]);
  expect(who("JSN is the gift that just keeps on giving", "2026-12-26T04:00:00Z")).toEqual(["jaxon smithnjigba|SEA"]);
  expect(
    who("Jaxon Smith-Njigba’s best plays from 122-yard, 1-TD game on Christmas Day | Week 16", "2026-12-26T04:36:39Z"),
  ).toEqual(["jaxon smithnjigba|SEA"]);
  expect(who("Marvin Harrison makes it look effortless. 🥶 TD for the Texans!", "2026-12-25T03:00:00Z")).toHaveLength(
    1,
  );
});

test("a play against someone goes to the defense, not to him", () => {
  expect(who("Bears defense pick off Jordan Love", "2026-12-25T19:00:00Z")).toEqual(["bears|CHI"]);
  expect(who("Terrel Bernard forces a Josh Allen fumble")).toEqual([]);
});

test("anything unclear, or that isn't a play, is left out", () => {
  expect(who("Walking in a Mile High Wonderland! Broncos take the lead!")).toEqual([]);
  expect(who("Buffalo Bills vs. Denver Broncos Game Highlights | NFL 2026 Season Week 16")).toEqual([]);
  expect(who("Josh Allen thinks Joe Brady deserves to be voted Coach of the Year", undefined, "#presser")).toEqual([]);
  expect(who("should JSN be the MVP?", "2026-12-26T04:37:40Z")).toEqual([]);
  // His team hasn't just played.
  expect(who("DJ Moore delivers a GIFT to Buffalo in the biggest moment!", "2026-12-24T12:00:00Z")).toEqual([]);
});

test("the tick saves new clips once, drops deleted ones, and never logs the key", async () => {
  const now = Date.parse("2026-12-26T00:40:30Z");
  const item = (id: string, title: string) => ({
    snippet: { title, description: "", publishedAt: "2026-12-26T00:30:00Z", resourceId: { videoId: id } },
  });
  let videos: unknown[] = [];
  let up = true;
  const fetchMock = jest.fn(async (url: string) => {
    if (url.includes("live-points")) return { ok: true, json: async () => live };
    if (!up) return { ok: false, status: 403 };
    if (url.includes("/videos?")) return { ok: true, json: async () => ({ items: videos }) };
    return {
      ok: true,
      json: async () => ({ items: [item("v1", "DJ Moore TD!"), item("v2", "Broncos take the lead!")] }),
    };
  });
  const real = global.fetch;
  global.fetch = fetchMock as unknown as typeof fetch;
  try {
    const store = createMemoryStore();
    await highlightsTick(store, now, "");
    expect(fetchMock).not.toHaveBeenCalled();
    await highlightsTick(store, now, "secret");
    await highlightsTick(store, now + 60_000, "secret");
    expect((await store.getHighlights(2026))!.map((c) => [c.id, c.players])).toEqual([["v1", ["dj moore|BUF"]]]);
    const r = await getHighlights(store, encodeURIComponent("dj moore|BUF"), now);
    expect(r.body).toEqual({ clips: [{ id: "v1", title: "DJ Moore TD!", at: "2026-12-26T00:30:00Z" }] });

    up = false;
    await expect(highlightsTick(store, now + 120_000, "secret")).rejects.toThrow(/403(?!.*secret)/);
    up = true;
    videos = [];
    await store.putHighlights(2026, [
      { id: "old", title: "Gone", at: "2026-11-01T00:00:00Z", players: ["x"], checked: 0 },
    ]);
    await highlightsTick(store, now + 180_000, "secret");
    expect((await store.getHighlights(2026))!.map((c) => c.id)).toEqual(["v1"]);
  } finally {
    global.fetch = real;
  }
});
