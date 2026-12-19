import { addPlayer, dropPlayer, setLineup } from "../engine";
import type { BetaState, RosterEntry } from "../types";

// Lineups lock player by player at kickoff: once his NFL game starts, he stays where he is.

const roster: RosterEntry[] = [
  { id: "qb1|PHI", name: "Jalen Hurts", pos: "QB", team: "PHI", slot: "QB" },
  { id: "rb1|SEA", name: "Ken Walker", pos: "RB", team: "SEA", slot: "RB" },
  { id: "rb2|BUF", name: "James Cook", pos: "RB", team: "BUF", slot: "RB" },
  { id: "rb3|ATL", name: "Bijan Robinson", pos: "RB", team: "ATL", slot: "BN" },
];

const state = {
  teams: { Isaiah: { roster, faab: 100 } },
  onWaivers: {},
  claims: [],
  log: [],
  settings: { lineupsLocked: false },
} as unknown as BetaState;

const slots = (moves: Record<string, string>) => roster.map((r) => ({ id: r.id, slot: moves[r.id] ?? r.slot }));
const started = new Set(["SEA"]);

describe("lineup lock at kickoff", () => {
  it("won't bench a player whose game has started", () => {
    const r = setLineup(state, "Isaiah", slots({ "rb1|SEA": "BN", "rb3|ATL": "RB" }), 0, started);
    expect(r.ok).toBe(false);
  });

  it("still lets players whose games haven't started move", () => {
    const r = setLineup(state, "Isaiah", slots({ "rb2|BUF": "BN", "rb3|ATL": "RB" }), 0, started);
    expect(r.ok).toBe(true);
  });

  it("allows any move before kickoff", () => {
    expect(setLineup(state, "Isaiah", slots({ "rb1|SEA": "BN", "rb3|ATL": "RB" }), 0).ok).toBe(true);
  });

  it("won't drop a player whose game has started", () => {
    expect(dropPlayer(state, "Isaiah", "rb1|SEA", 0, started).ok).toBe(false);
    expect(dropPlayer(state, "Isaiah", "rb2|BUF", 0, started).ok).toBe(true);
  });

  it("won't drop a locked player to add a free agent", () => {
    const player = { id: "wr|DAL", name: "CeeDee Lamb", pos: "WR" as const, team: "DAL" };
    expect(addPlayer(state, "Isaiah", { player, dropId: "rb1|SEA" }, 0, "c1", started).ok).toBe(false);
  });
});

describe("benching on a full roster", () => {
  // 9 starters, 5 on the bench and 1 on IR: 15 players, every spot full.
  const slotsFull = ["QB", "RB", "RB", "WR", "WR", "TE", "W/R/T", "K", "DEF", "BN", "BN", "BN", "BN", "BN", "IR"];
  const pos = ["QB", "RB", "RB", "WR", "WR", "TE", "WR", "K", "DEF", "RB", "WR", "QB", "TE", "RB", "WR"];
  const full: RosterEntry[] = slotsFull.map((slot, i) => ({ id: `p${i}|T${i}`, name: `Player ${i}`, pos: pos[i] as RosterEntry["pos"], team: `T${i}`, slot }));
  const fullState = { ...state, teams: { Isaiah: { roster: full, faab: 0 } } } as unknown as BetaState;

  it("a starter can always go to the bench, leaving his spot empty", () => {
    const r = setLineup(fullState, "Isaiah", full.map((p) => ({ id: p.id, slot: p.id === "p1|T1" ? "BN" : p.slot })), 0);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.teams.Isaiah.roster.filter((p) => p.slot === "BN")).toHaveLength(6);
  });

  it("IR still holds only one player", () => {
    const r = setLineup(fullState, "Isaiah", full.map((p) => ({ id: p.id, slot: p.id === "p9|T9" ? "IR" : p.slot })), 0);
    expect(r.ok).toBe(false);
  });
});
