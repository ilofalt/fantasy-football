import type { LivePoints } from "../../../src/lib/live/types";
import { staleness } from "../watch";

const KICKOFF = Date.parse("2026-12-20T18:00:00Z");
const schedule = {
  season: 2026,
  weeks: { "16": { DAL: { start: "2026-12-20T18:00Z" }, NYG: { start: "2026-12-20T18:00Z" } } },
};
const noSchedule = { season: 2026, weeks: {} };
const min = 60_000;

const live = (updatedAt: number, games: LivePoints["games"] = {}): LivePoints =>
  ({
    season: 2026,
    seasonType: 2,
    week: 16,
    updatedAt: new Date(updatedAt).toISOString(),
    games,
    players: {},
    defenses: {},
  }) as LivePoints;

describe("staleness", () => {
  it("is fine while the file keeps updating during a game", () => {
    const now = KICKOFF + 60 * min;
    expect(staleness(live(now - 1 * min), now, schedule)).toBeNull();
  });

  it("flags a file more than 5 minutes old during a game", () => {
    const now = KICKOFF + 60 * min;
    expect(staleness(live(now - 7 * min), now, schedule)).toMatch(/7 minutes old/);
  });

  it("flags a file that can't be read during a game", () => {
    expect(staleness(null, KICKOFF + 30 * min, schedule)).toMatch(/couldn't be read/);
  });

  it("says nothing when no game is on, however old the file is", () => {
    expect(staleness(live(KICKOFF - 3 * 24 * 60 * min), KICKOFF - 2 * 24 * 60 * min, schedule)).toBeNull();
    expect(staleness(null, KICKOFF + 6 * 60 * min, schedule)).toBeNull();
  });

  it("gives ESPN a few minutes after kickoff", () => {
    expect(staleness(live(KICKOFF - 60 * min), KICKOFF + 5 * min, schedule)).toBeNull();
  });

  it("uses the live file's own games when the schedule doesn't have them (the playoffs)", () => {
    const now = KICKOFF + 60 * min;
    const on = live(now - 20 * min, { KC: { state: "in", detail: "Q2 3:00" } });
    expect(staleness(on, now, noSchedule)).toMatch(/20 minutes old/);
    // The scoreboard stopped before kickoff: the game still reads "pre" long after it started.
    const stuck = live(KICKOFF - 30 * min, {
      KC: { state: "pre", detail: "Sun 11:00 AM", start: "2026-12-20T18:00Z" },
    });
    expect(staleness(stuck, now, noSchedule)).toMatch(/90 minutes old/);
  });
});
