import { gameLeft } from "../progress";
import { applyLivePoints } from "../apply";
import { liveProjection, winChance, type RosterPlayer, type RosterTeam, type WeekMatchups } from "@/lib/matchups/types";
import type { LivePoints } from "../types";

describe("gameLeft", () => {
  it("is all of the game before kickoff and none after", () => {
    expect(gameLeft(undefined)).toBe(1);
    expect(gameLeft({ state: "pre", detail: "Sun 1:00 PM" })).toBe(1);
    expect(gameLeft({ state: "post", detail: "Final" })).toBe(0);
  });

  it("uses the quarter and clock", () => {
    expect(gameLeft({ state: "in", detail: "", period: 1, clock: 900 })).toBe(1);
    expect(gameLeft({ state: "in", detail: "", period: 3, clock: 450 })).toBeCloseTo(0.375);
    expect(gameLeft({ state: "in", detail: "", period: 5, clock: 300 })).toBe(0);
  });

  it("reads ESPN's status text when there's no clock", () => {
    expect(gameLeft({ state: "in", detail: "11:07 - 1st" })).toBeCloseTo((2700 + 667) / 3600);
    expect(gameLeft({ state: "in", detail: "Halftime" })).toBe(0.5);
    expect(gameLeft({ state: "in", detail: "End of 3rd" })).toBe(0.25);
    expect(gameLeft({ state: "in", detail: "5:00 - OT" })).toBe(0);
  });
});

const player = (name: string, team: string, projected: number): RosterPlayer => ({
  slot: "RB",
  name,
  position: "RB",
  nflTeam: team,
  projected,
  game: "",
  imageUrl: null,
});
const team = (manager: string, players: RosterPlayer[]): RosterTeam => ({
  manager,
  record: "",
  rank: 1,
  logoUrl: null,
  projected: 0,
  players,
});

describe("live projection", () => {
  const week: WeekMatchups = {
    week: 15,
    updated: "",
    status: "live",
    matchups: [
      {
        id: "a-b",
        bracket: "playoffs",
        teams: [
          team("A", [player("Early Starter", "GB", 15), player("Done Guy", "MIA", 10)]),
          team("B", [player("Night Guy", "KC", 25)]),
        ],
      } as WeekMatchups["matchups"][number],
    ],
  };
  const live: LivePoints = {
    source: "ESPN",
    season: 2026,
    seasonType: 2,
    week: 15,
    updatedAt: "",
    games: {
      GB: { state: "in", detail: "14:00 - 1st", period: 1, clock: 840 },
      MIA: { state: "post", detail: "Final" },
      KC: { state: "pre", detail: "" },
    },
    players: { "done guy|MIA": { name: "Done Guy", team: "MIA", points: 12, line: "" } },
    defenses: {},
  };

  it("keeps nearly the full projection for a starter at 0 a minute into his game", () => {
    const [a, b] = applyLivePoints(week, live).matchups[0].teams;
    // 0 so far + 15 × (3540 / 3600) left, plus 12 final.
    expect(liveProjection(a)).toBeCloseTo(12 + 15 * (3540 / 3600), 2);
    expect(liveProjection(b)).toBe(25);
    // Close to the pregame read (A projected ~26.75 vs 25), not a blowout for B.
    const chance = winChance(a, b, 25);
    expect(chance).toBeGreaterThan(0.5);
    expect(chance).toBeLessThan(0.6);
  });
});
