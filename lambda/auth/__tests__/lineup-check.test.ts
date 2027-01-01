import seed from "../../../public/beta/seed.json";
import schedule from "../../../public/beta/nfl-schedule.json";
import { newState, leagueDay } from "../../../src/lib/beta/engine";
import type { BetaSeed, BetaState } from "../../../src/lib/beta/types";
import { MOMENT_ROASTS } from "../../../src/lib/notify/moment-roasts";
import { MANAGER_NAMES } from "../core";
import { createMemoryStore } from "../memory";
import { lineupNotes } from "../notify";

// The lineup check as the minute's tick runs it (lambda/auth/notify.ts): once per game day, 2 hours before its
// first kickoff, to each manager with something wrong in his lineup.

let mockInjuries: Record<string, { status: string }> | null = {};
jest.mock("../beta-news", () => ({
  ...jest.requireActual("../beta-news"),
  loadInjuries: async () => {
    if (!mockInjuries) throw new Error("ESPN is down");
    return mockInjuries;
  },
}));

const games = (schedule as { weeks: Record<string, Record<string, { start: string }>> }).weeks["16"];
const dayOf = (ms: number) => {
  const { y, m, d } = leagueDay(ms);
  return `${y}-${m}-${d}`;
};

function setup() {
  const state = newState(
    seed as unknown as BetaSeed,
    MANAGER_NAMES,
    2027,
    Date.parse("2026-12-15T12:00:00Z"),
  ) as BetaState;
  const store = createMemoryStore({ users: {}, sessions: {}, bets: {}, suggestions: {}, ballots: {} });
  // Isaiah benches his flex (an empty spot) and George Kittle (TE, SF) is ruled Out.
  state.teams.Isaiah.roster.find((r) => r.slot === "W/R/T")!.slot = "BN";
  mockInjuries = { "george kittle": { status: "Out" } };
  // 2 hours before the first kickoff on the day of Kittle's game.
  const his = Date.parse(games.SF.start);
  const first = Math.min(
    ...Object.values(games)
      .map((g) => Date.parse(g.start))
      .filter((t) => dayOf(t) === dayOf(his)),
  );
  return { state, store, now: first - 90 * 60 * 1000 };
}

it("tells a manager everything wrong with his lineup, once for the day", async () => {
  const { state, store, now } = setup();
  expect(state.season).toBe(2026);
  const notes = await lineupNotes(store, state, now);
  expect(notes.map((n) => [n.to, n.title, n.url, n.sound])).toEqual([
    ["Isaiah", "Lineup check: 2 problems", "/beta.html#team", "lineupCheck"],
  ]);
  expect(notes[0].body).toMatch(/^Empty FLEX · Kittle is Out\. First game at \d{1,2}:\d{2} [AP]M\. \S/);
  expect(MOMENT_ROASTS.moments.lineupCheck.Isaiah.some((r) => notes[0].body!.endsWith(r))).toBe(true);
  // The next minute: it's gone out.
  expect(await lineupNotes(store, state, now + 60_000)).toEqual([]);
});

it("says nothing outside the 2 hours before a game day, and tries again when ESPN is down", async () => {
  const { state, store, now } = setup();
  expect(await lineupNotes(store, state, now - 3 * 60 * 60 * 1000)).toEqual([]);
  mockInjuries = null;
  expect(await lineupNotes(store, state, now)).toEqual([]);
  mockInjuries = { "george kittle": { status: "Out" } };
  expect((await lineupNotes(store, state, now + 60_000)).map((n) => n.to)).toEqual(["Isaiah"]);
});

it("says nothing when everyone's lineup is fine", async () => {
  const { state, store, now } = setup();
  state.teams.Isaiah.roster.find((r) => r.name === "Josh Jacobs")!.slot = "W/R/T";
  mockInjuries = {};
  expect(await lineupNotes(store, state, now)).toEqual([]);
});
