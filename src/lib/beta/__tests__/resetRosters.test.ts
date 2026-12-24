import { resetRosters } from "../engine";
import type { BetaSeed, BetaState, RosterEntry } from "../types";

// The commissioner can put every roster back to Yahoo's without wiping the rest of the beta.

const yahoo: RosterEntry[] = [
  { id: "jalen hurts|PHI", name: "Jalen Hurts", pos: "QB", team: "PHI", slot: "QB" },
  { id: "kenneth walker|SEA", name: "Kenneth Walker III", pos: "RB", team: "SEA", slot: "RB" },
];
const seed = {
  season: 2026,
  week: 15,
  teams: { Isaiah: { faab: 100, record: { w: 1, l: 0, t: 0 }, roster: yahoo } },
  matchups: {},
} as BetaSeed;

const state = {
  week: 15,
  teams: {
    Isaiah: {
      manager: "Isaiah",
      faab: 37,
      roster: [{ id: "k1|DAL", name: "Brandon Aubrey", pos: "K", team: "DAL", slot: "K" }],
    },
  },
  onWaivers: { "kenneth walker|SEA": { player: yahoo[1], until: 5 } },
  claims: [{ id: "c1", manager: "Isaiah", player: yahoo[1], bid: 3, createdAt: 0 }],
  block: { Isaiah: ["k1|DAL"] },
  trades: [
    { id: "t1", status: "proposed" },
    { id: "t2", status: "completed" },
  ],
  scores: { "14": { Isaiah: 101 } },
  log: [],
} as unknown as BetaState;

describe("reset rosters to Yahoo", () => {
  const r = resetRosters(state, seed, 1000);
  if (!r.ok) throw new Error(r.error);
  const s = r.state;

  it("puts the Yahoo roster back", () => {
    expect(s.teams.Isaiah.roster.map((p) => p.id)).toEqual(["jalen hurts|PHI", "kenneth walker|SEA"]);
  });

  it("clears waivers, claims, trade blocks and open trades", () => {
    expect(s.onWaivers).toEqual({});
    expect(s.claims).toEqual([]);
    expect(s.block).toEqual({});
    expect(s.trades.map((t) => t.status)).toEqual(["cancelled", "completed"]);
  });

  it("puts FAAB back to Yahoo's too, and keeps scores", () => {
    expect(s.teams.Isaiah.faab).toBe(100);
    expect(s.scores).toEqual({ "14": { Isaiah: 101 } });
    expect(s.log.at(-1)?.text).toMatch(/every roster and FAAB balance to Yahoo's/);
  });

  it("refuses a seed missing a team, or a team's FAAB", () => {
    expect(resetRosters(state, { ...seed, teams: {} }, 0).ok).toBe(false);
    const noFaab = { ...seed, teams: { Isaiah: { ...seed.teams.Isaiah, faab: undefined } } } as unknown as BetaSeed;
    expect(resetRosters(state, noFaab, 0).ok).toBe(false);
  });
});
