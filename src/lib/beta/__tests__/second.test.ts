import { currentMatchups } from "@/content/matchups";
import { teamsOf } from "@/lib/season/auto";
import type { SeasonPoints } from "@/lib/live/season";
import { playerKey, type LivePoints } from "@/lib/live/types";
import {
  addPlayer,
  dropPlayer,
  nightAfter,
  ownerOf,
  processTrades,
  proposeTrade,
  reorderClaims,
  respondTrade,
  setLineup,
  setTradeBlock,
  standings,
  undoMove,
  viewFor,
  waiverUntil,
} from "../engine";
import { secondBracket } from "../brackets";
import {
  BONUSES,
  bracketByes,
  eliminated,
  fitLineup,
  LAST_ROUND,
  overBy,
  rulesOf,
  SS_FAAB_FULL,
  SS_FAAB_MOST,
  SS_FAAB_START,
} from "../rules";
import { advanceSecond, finalizeRound, newSecondSeason, payAll, payMoves, rollOver, type SecondSeed } from "../second";
import { seasonSchedule } from "../schedule";
import type { BetaPlayer, BetaState, Pos, RosterEntry } from "../types";
import { inboxFor } from "@/lib/inbox";

const START = Date.UTC(2027, 0, 5, 20);
// 11:59 PM Mountain on Tuesday, Jan 12: two days after the NFL's last regular-season game.
const CUT = nightAfter(Date.UTC(2027, 0, 12, 19), 0);
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const p = (name: string, pos: Pos, team: string): BetaPlayer => ({ id: playerKey(name, team), name, pos, team });
const at = (x: BetaPlayer, slot: string): RosterEntry => ({ ...x, slot });

// A starter for each of the 7 spots, on teams of the test's choosing, plus a bench.
const roster = (m: string, teams: string[]): RosterEntry[] => [
  at(p(`${m} Qb`, "QB", teams[0]), "QB"),
  at(p(`${m} Rba`, "RB", teams[1]), "RB"),
  at(p(`${m} Rbb`, "RB", teams[2]), "BN"),
  at(p(`${m} Wra`, "WR", teams[3]), "WR"),
  at(p(`${m} Wrb`, "WR", teams[4]), "BN"),
  at(p(`${m} Te`, "TE", teams[5]), "TE"),
  at(p(`${m} Flex`, "WR", teams[6]), "W/R/T"),
  at(p(`${m} Kick`, "K", teams[0]), "K"),
  at(p(`${m} Def`, "DEF", teams[0]), "DEF"),
  at(p(`${m} Bench`, "RB", teams[1]), "BN"),
  at(p(`${m} Hurt`, "WR", teams[2]), "IR"),
];
const FIELD = {
  teams: ["BUF", "DEN", "JAX", "PIT", "KC", "CIN", "NE", "SF", "PHI", "DET", "TB", "LAR", "GB", "SEA"],
  byes: ["BUF", "SF"],
  final: true,
};
const seedOf = (rosters: Record<string, RosterEntry[]>): SecondSeed[] =>
  Object.entries(rosters).map(([manager, r], i) => ({ manager, wins: i, roster: r }));
const two = () =>
  newSecondSeason(
    seedOf({
      Al: roster("Al", ["BUF", "DEN", "JAX", "PIT", "KC", "CIN", "NE"]),
      Bo: roster("Bo", ["SF", "PHI", "DET", "TB", "LAR", "GB", "SEA"]),
    }),
    2026,
    START,
    true,
  );
const cut = () => advanceSecond(two(), CUT + 1, null, undefined, null, { field: FIELD });
// 11:59 PM Mountain on Thursday, Jan 14: the waivers after the cut clear, and everyone left is a free agent.
const CLEAR = nightAfter(CUT, 2);
/** After the cut's waivers have cleared: free agents can be added straight away. */
const open = () => advanceSecond(cut(), CLEAR + 1);
const ok = (r: ReturnType<typeof dropPlayer>): BetaState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const err = (r: ReturnType<typeof dropPlayer>) => (r.ok ? null : r.error);
const id = (name: string, team: string) => playerKey(name, team);

/** The live file for a round: [home, away, home score, away score] and everyone's points. */
function round(
  espn: number,
  games: [string, string, number, number][],
  points: Record<string, number>,
  state: "pre" | "in" | "post",
  start: number,
): LivePoints {
  const live: LivePoints = {
    source: "ESPN",
    season: 2026,
    seasonType: 3,
    week: espn,
    updatedAt: "",
    games: {},
    players: {},
    defenses: {},
  };
  for (const [h, a, hs, as] of games) {
    const base = { state, detail: "", start: new Date(start).toISOString() };
    live.games[h] = { ...base, opp: a, home: true, ...(state === "pre" ? {} : { score: hs, oppScore: as }) };
    live.games[a] = { ...base, opp: h, home: false, ...(state === "pre" ? {} : { score: as, oppScore: hs }) };
  }
  for (const [key, pts] of Object.entries(points))
    live.players[key] = { name: key.split("|")[0], team: key.split("|")[1], points: pts, line: "" };
  return live;
}
const WC: [string, string, number, number][] = [
  ["DEN", "NE", 20, 10],
  ["JAX", "CIN", 20, 10],
  ["PIT", "KC", 10, 20],
  ["PHI", "SEA", 20, 10],
  ["DET", "GB", 20, 10],
  ["TB", "LAR", 10, 20],
];
const WC_AT = Date.UTC(2027, 0, 16, 21);
const DIV: [string, string, number, number][] = [
  ["BUF", "KC", 20, 10],
  ["DEN", "JAX", 20, 10],
  ["SF", "LAR", 20, 10],
  ["PHI", "DET", 20, 10],
];
const DIV_AT = Date.UTC(2027, 0, 23, 21);

describe("the start and the cut to 7", () => {
  test("Yahoo rosters come over whole, with nobody on IR, and nobody is a free agent", () => {
    const s = two();
    expect(s.teams.Al.roster).toHaveLength(11);
    expect(s.teams.Al.roster.some((r) => r.slot === "IR")).toBe(false);
    expect(s.teams.Al.roster.filter((r) => r.slot !== "BN").map((r) => r.slot)).toEqual([
      "QB",
      "RB",
      "WR",
      "TE",
      "W/R/T",
      "K",
      "DEF",
    ]);
    expect(s.teams.Al.faab).toBe(SS_FAAB_START);
    expect(s.ss!.keepUntil).toBe(CUT);
    // Only a claim, which settles after the cut.
    const r = ok(addPlayer(s, "Al", { player: p("Free Guy", "WR", "PHI"), dropId: id("Al Wra", "PIT") }, START, "c"));
    expect(r.claims).toHaveLength(1);
    expect(ownerOf(r, id("Free Guy", "PHI"))).toBeNull();
  });

  test("at the deadline starters stay and the bench clears waivers two nights later", () => {
    expect(advanceSecond(two(), CUT - 1).ss!.cut).toBe(false);
    const s = cut();
    expect(s.teams.Al.roster).toHaveLength(7);
    expect(s.onWaivers[id("Al Bench", "DEN")].until).toBe(nightAfter(CUT, 2));
    expect(s.onWaivers[id("Al Hurt", "JAX")]).toBeTruthy();
  });

  test("a manager's own picks are kept, and an empty spot is filled from his bench", () => {
    let s = two();
    const slots = s.teams.Al.roster.map((r) => ({
      id: r.id,
      slot: r.name === "Al Bench" ? "RB" : r.name === "Al Rba" ? "BN" : r.name === "Al Flex" ? "BN" : r.slot,
    }));
    s = ok(setLineup(s, "Al", slots, START));
    s = advanceSecond(s, CUT + 1);
    expect(s.teams.Al.roster).toHaveLength(7);
    expect(ownerOf(s, id("Al Bench", "DEN"))).toBe("Al");
    // One of the two he benched fills the spot he left open; the other is on waivers.
    expect([id("Al Rba", "DEN"), id("Al Flex", "NE")].filter((x) => ownerOf(s, x) === "Al")).toHaveLength(1);
  });

  test("the field is set before the cut, so an open spot goes to a bench player whose team made it", () => {
    let s = two();
    // Al benches Rba, whose team missed the playoffs, and leaves his spot open.
    Object.assign(
      s.teams.Al.roster.find((r) => r.name === "Al Rba")!,
      { team: "NYJ", slot: "BN" },
    );
    s = advanceSecond(s, CUT - HOUR, null, undefined, null, { field: FIELD });
    expect(s.ss!.cut).toBe(false);
    s = advanceSecond(s, CUT + 1);
    expect(s.teams.Al.roster).toHaveLength(7);
    expect(s.teams.Al.roster.find((r) => r.slot === "RB")!.name).toBe("Al Rbb");
    expect(ownerOf(s, id("Al Rba", "DEN"))).toBeNull();
  });

  test("the league's real rosters all cut to 7", () => {
    const seed = teamsOf(currentMatchups).map((t) => ({
      manager: t.manager,
      wins: 0,
      roster: t.players.map((x) => ({
        id: playerKey(x.name, x.nflTeam),
        name: x.name,
        pos: x.position as Pos,
        team: x.nflTeam,
        slot: x.slot,
      })),
    }));
    const s = advanceSecond(newSecondSeason(seed, 2026, START, true), CUT + 1);
    expect(Object.keys(s.teams)).toHaveLength(12);
    for (const t of Object.values(s.teams)) {
      expect(t.roster).toHaveLength(7);
      expect(t.roster.some((r) => r.slot === "BN")).toBe(false);
    }
    const weeks = seasonSchedule(s, [], { playoffs: { rounds: [] }, toiletbowl: { rounds: [] } } as never);
    expect(weeks.map((w) => w.games.length)).toEqual([6, 4, 2, 1]);
    expect(weeks.flatMap((w) => w.byes)).toEqual([]);
    // Everyone has a Wild Card game; who plays whom after it waits for its scores.
    expect(weeks[0].games.every((g) => g.source === "beta")).toBe(true);
    expect(weeks[1].games.every((g) => g.source === "tbd" && g.sides[0].label === "To be decided")).toBe(true);
  });
});

/** A season file with these points, in one game. */
const seasonOf = (players: Record<string, number>, defenses: Record<string, number> = {}): SeasonPoints => ({
  season: 2026,
  games: {
    g: { week: 1, players, defenses: { ...Object.fromEntries(FIELD.teams.map((t) => [t, 0])), ...defenses } },
  },
  weeksDone: [],
  updatedAt: "",
});

describe("fitting into 7 spots", () => {
  // As on Yahoo: 2 RB and 2 WR start.
  const yahoo = () =>
    roster("Al", ["BUF", "DEN", "JAX", "PIT", "KC", "CIN", "NE"]).map((r) =>
      r.name === "Al Rbb" ? { ...r, slot: "RB" } : r.name === "Al Wrb" ? { ...r, slot: "WR" } : r,
    );
  const start = (points: SeasonPoints) =>
    newSecondSeason(seedOf({ Al: yahoo(), Bo: roster("Bo", Array(7).fill("DEN")) }), 2026, START, true, null, points);
  const spots = (s: BetaState) =>
    Object.fromEntries(s.teams.Al.roster.filter((r) => r.slot !== "BN").map((r) => [r.slot, r.name]));
  // The bench's points don't matter: only Yahoo starters start here.
  const POINTS = { "al rba": 50, "al rbb": 90, "al wra": 80, "al wrb": 40, "al flex": 30, "al bench": 200 };

  test("a Yahoo lineup's starters with the most points keep the spots, and the rest can be picked instead", () => {
    let s = start(seasonOf(POINTS));
    const best = {
      QB: "Al Qb",
      RB: "Al Rbb",
      WR: "Al Wra",
      TE: "Al Te",
      "W/R/T": "Al Rba",
      K: "Al Kick",
      DEF: "Al Def",
    };
    expect(spots(s)).toEqual(best);
    expect(spots(advanceSecond(s, CUT + 1))).toEqual(best);
    s = ok(
      setLineup(
        s,
        "Al",
        s.teams.Al.roster.map((r) => ({
          id: r.id,
          slot: r.name === "Al Rba" ? "BN" : r.name === "Al Wrb" ? "W/R/T" : r.slot,
        })),
        START,
      ),
    );
    expect(spots(advanceSecond(s, CUT + 1))["W/R/T"]).toBe("Al Wrb");
  });

  test("an empty defense spot is filled from the bench by the defense's own points", () => {
    const s = start(seasonOf({}));
    s.teams.Al.roster.find((r) => r.slot === "DEF")!.slot = "BN";
    s.teams.Al.roster.push(at(p("Better", "DEF", "DEN"), "BN"));
    expect(spots(advanceSecond(s, CUT + 1, null, undefined, seasonOf({}, { BUF: 60, DEN: 90 }))).DEF).toBe("Better");
  });

  /** A league saved with the superflex lineup: no kicker or defense, and a WR in the QB spot. */
  const superflex = (over: boolean): BetaState => {
    const s = over ? cut() : two();
    s.teams.Al.roster = [
      ...yahoo().filter((r) => ["Al Rba", "Al Rbb", "Al Wra", "Al Wrb", "Al Te"].includes(r.name)),
      at(p("Al Flex", "WR", "NE"), "W/R/T"),
      at(p("Al Super", "WR", "DEN"), "QB"),
    ];
    return s;
  };

  test("a league saved with the superflex moves to the new spots before the cut, with nobody dropped", () => {
    const s = advanceSecond(superflex(false), START + 1, null, undefined, seasonOf(POINTS));
    expect(s.teams.Al.roster).toHaveLength(7);
    expect(spots(s)).toEqual({ RB: "Al Rbb", WR: "Al Wra", TE: "Al Te", "W/R/T": "Al Rba" });
    expect(advanceSecond(s, START + 2, null, undefined, seasonOf(POINTS))).toBe(s);
  });

  test("after the cut, whoever doesn't fit goes to waivers, never the only tight end", () => {
    const s = advanceSecond(superflex(true), CUT + 2, null, undefined, seasonOf(POINTS));
    expect(spots(s)).toEqual({ RB: "Al Rbb", WR: "Al Wra", TE: "Al Te", "W/R/T": "Al Rba" });
    for (const [n, t] of [
      ["Al Wrb", "KC"],
      ["Al Flex", "NE"],
      ["Al Super", "DEN"],
    ])
      // prettier-ignore
      expect(s.onWaivers[id(n, t)]).toBeTruthy();
    expect(advanceSecond(s, CUT + 3, null, undefined, seasonOf(POINTS))).toBe(s);
    // The kicker and defense spots are open to fill.
    expect(addPlayer(s, "Al", { player: p("Some Kicker", "K", "PHI") }, CUT + 3, "c").ok).toBe(true);
  });
});

describe("moves", () => {
  test("the QB spot is for quarterbacks only, and the FLEX takes an RB, WR or TE", () => {
    let s = open();
    s = ok(dropPlayer(s, "Al", id("Al Qb", "BUF"), CUT + 2));
    // TE and FLEX are taken, so a tight end has nowhere to go: the open QB spot isn't for him.
    expect(err(addPlayer(s, "Al", { player: p("New Te", "TE", "PHI") }, CUT + 3, "c"))).toMatch(/full/);
    const slots = s.teams.Al.roster.map((r) => ({ id: r.id, slot: r.name === "Al Flex" ? "QB" : r.slot }));
    expect(err(setLineup(s, "Al", slots, CUT + 3))).toMatch(/can't play QB/);
    s = ok(addPlayer(s, "Al", { player: p("New Qb", "QB", "PHI") }, CUT + 4, "c"));
    s = ok(addPlayer(s, "Al", { player: p("New Te", "TE", "PHI"), dropId: id("Al Flex", "NE") }, CUT + 5, "c"));
    expect(
      s.teams.Al.roster
        .filter((r) => r.pos === "TE")
        .map((r) => r.slot)
        .sort(),
    ).toEqual(["TE", "W/R/T"]);
  });

  test("kickers and defenses can be added, one each, and knocked-out teams' players can't", () => {
    let s = open();
    const kicker = p("Some Kicker", "K", "PHI");
    expect(err(dropPlayer(s, "Bo", id("Al Kick", "BUF"), CUT + 2))).toBeTruthy();
    s = ok(addPlayer(s, "Al", { player: kicker, dropId: id("Al Kick", "BUF") }, CUT + 2, "c"));
    expect(s.teams.Al.roster.find((r) => r.slot === "K")!.name).toBe("Some Kicker");
    expect(err(addPlayer(s, "Al", { player: p("Second Kicker", "K", "DET") }, CUT + 3, "c"))).toMatch(/full/);
    s = ok(addPlayer(s, "Al", { player: p("Eagles", "DEF", "PHI"), dropId: id("Al Def", "BUF") }, CUT + 3, "c"));
    expect(s.teams.Al.roster.find((r) => r.slot === "DEF")!.name).toBe("Eagles");
    expect(err(addPlayer(s, "Al", { player: p("Gone Guy", "WR", "NYJ") }, CUT + 2, "c"))).toMatch(
      /out of the playoffs/,
    );
  });

  test("only players on a bye can be benched, and only two", () => {
    let s = open();
    const bench = (m: string, name: string) =>
      setLineup(
        s,
        m,
        s.teams[m].roster.map((r) => ({ id: r.id, slot: r.name === name ? "BN" : r.slot })),
        CUT + 2,
      );
    expect(err(bench("Al", "Al Rba"))).toMatch(/Only players on a bye/);
    s = ok(bench("Al", "Al Qb"));
    expect(rulesOf(s).bench).toBe(2);
    s = ok(addPlayer(s, "Al", { player: p("New Qb", "QB", "PHI") }, CUT + 3, "c"));
    expect(s.teams.Al.roster).toHaveLength(8);
    // An eighth player who isn't on a bye doesn't fit, one who is does, and a third on a bye doesn't.
    expect(err(addPlayer(s, "Al", { player: p("Extra", "WR", "PHI") }, CUT + 4, "c"))).toMatch(/full/);
    s = ok(addPlayer(s, "Al", { player: p("Bye Two", "WR", "SF") }, CUT + 4, "c"));
    expect(s.teams.Al.roster.filter((r) => r.slot === "BN")).toHaveLength(2);
    expect(err(addPlayer(s, "Al", { player: p("Bye Three", "WR", "SF") }, CUT + 5, "c"))).toMatch(/full/);
  });

  test("before the NFL's field is set there's no bench at all", () => {
    const s = advanceSecond(two(), CUT + 1, null, undefined, null, { field: { ...FIELD, final: false } });
    expect(
      err(
        setLineup(
          s,
          "Al",
          s.teams.Al.roster.map((r) => ({ id: r.id, slot: r.name === "Al Qb" ? "BN" : r.slot })),
          CUT + 2,
        ),
      ),
    ).toMatch(/Only players on a bye/);
    expect(eliminated(s, { team: "NYJ" })).toBe(false);
  });

  test("a trade goes through on acceptance, needs everyone to fit, and can be undone", () => {
    let s = cut();
    const legs = (give: string[], get: string[]) => [
      { from: "Al", to: "Bo", players: give, picks: [], faab: 0 },
      { from: "Bo", to: "Al", players: get, picks: [], faab: 0 },
    ];
    // Three for one: even with his quarterback benched on a bye, Al would have 8 to start.
    expect(
      err(
        proposeTrade(
          s,
          "Al",
          { legs: legs([id("Al Rba", "DEN")], [id("Bo Rba", "PHI"), id("Bo Wra", "TB"), id("Bo Flex", "SEA")]) },
          CUT + 2,
          "t0",
        ),
      ),
    ).toMatch(/don't all fit/);
    // A league saved when Second Season had no review still gets the 48 hours.
    s = { ...s, settings: { ...s.settings, tradeReviewHours: 0 } };
    s = ok(proposeTrade(s, "Al", { legs: legs([id("Al Wra", "PIT")], [id("Bo Wra", "TB")]) }, CUT + 2, "t1"));
    s = ok(respondTrade(s, "Bo", "t1", "accept", {}, CUT + 3));
    // The commissioner has 48 hours to veto it, as in the beta; then it goes through.
    expect(s.trades[0].status).toBe("review");
    s = payMoves(processTrades(s, CUT + 3 + 48 * 3_600_000));
    expect(s.trades[0].status).toBe("completed");
    expect(ownerOf(s, id("Bo Wra", "TB"))).toBe("Al");
    // Offer $10 and trade $15 for Al; the trade for Bo.
    expect([s.teams.Al.faab, s.teams.Bo.faab]).toEqual([SS_FAAB_START + 25, SS_FAAB_START + 15]);
    const done = s.log.find((l) => l.text.startsWith("Trade done"))!;
    s = ok(undoMove(s, done.at, done.text, CUT + 4));
    expect(ownerOf(s, id("Bo Wra", "TB"))).toBe("Bo");
    expect(s.teams.Al.roster).toHaveLength(7);
  });

  test("bonuses are paid once, and a claim's only when it settles", () => {
    let s = payAll(cut(), [
      ["Al", "chat"],
      ["Al", "chat"],
    ]);
    s = payAll(s, [["Al", "chat"]]);
    expect(s.teams.Al.faab).toBe(SS_FAAB_START + 5);
    s = payMoves(ok(setTradeBlock(s, "Al", [id("Al Te", "CIN")])));
    expect(s.teams.Al.faab).toBe(SS_FAAB_START + 10);
    s = ok(
      addPlayer(s, "Al", { player: p("Bo Bench", "RB", "PHI"), dropId: id("Al Rba", "DEN"), bid: 12 }, CUT + 2, "c1"),
    );
    expect(s.claims).toHaveLength(1);
    expect(s.teams.Al.faab).toBe(SS_FAAB_START + 10);
    s = advanceSecond(s, nightAfter(CUT, 2) + 1);
    expect(ownerOf(s, id("Bo Bench", "PHI"))).toBe("Al");
    expect(s.teams.Al.faab).toBe(SS_FAAB_START + 10 - 12 + 10);
    expect(s.teams.Al.roster).toHaveLength(7);
  });

  test("everyone starts at $55, the required bonuses make $100, and only a trade goes past it, to $115", () => {
    expect([SS_FAAB_START, SS_FAAB_FULL, SS_FAAB_MOST]).toEqual([55, 100, 115]);
    expect(BONUSES.filter((b) => b.extra).map((b) => b.id)).toEqual(["trade"]);
    let s = payAll(
      cut(),
      BONUSES.filter((b) => !b.extra).map((b) => ["Al", b.id] as const),
    );
    expect(s.teams.Al.faab).toBe(100);
    s = payAll(s, [["Al", "trade"]]);
    expect(s.teams.Al.faab).toBe(115);
    // Done again, none of them pays twice.
    expect(
      payAll(
        s,
        BONUSES.map((b) => ["Al", b.id] as const),
      ),
    ).toBe(s);
    // Final Yahoo rosters reset everyone to $55 plus what they've earned.
    const early = payAll({ ...two(), ss: { ...two().ss!, rolled: undefined } }, [["Al", "chat"]]);
    const rolled = rollOver(
      { ...early, teams: { ...early.teams, Al: { ...early.teams.Al, faab: 200 } } },
      seedOf({ Al: roster("Al", ["BUF", "DEN", "JAX", "PIT", "KC", "CIN", "NE"]) }),
      null,
      START + DAY,
    );
    expect(rolled.teams.Al.faab).toBe(SS_FAAB_START + 5);
  });
});

describe("the rounds", () => {
  const afterWildCard = (extra: Record<string, number> = {}) => {
    let s = cut();
    s = ok(
      setLineup(
        s,
        "Al",
        s.teams.Al.roster.map((r) => ({ id: r.id, slot: r.name === "Al Qb" ? "BN" : r.slot })),
        CUT + 2,
      ),
    );
    s = ok(addPlayer(s, "Al", { player: p("New Qb", "QB", "PHI") }, CUT + 3, "c"));
    const pts = { [id("Al Rba", "DEN")]: 10.5, [id("New Qb", "PHI")]: 20, [id("Bo Rba", "PHI")]: 7, ...extra };
    s = advanceSecond(s, WC_AT - DAY, round(1, WC, {}, "pre", WC_AT));
    s = advanceSecond(s, WC_AT + HOUR, round(1, WC, pts, "in", WC_AT));
    s = advanceSecond(s, WC_AT + 4 * HOUR, round(1, WC, pts, "post", WC_AT));
    return { s, pts };
  };

  test("a started player is locked, and playoff games are what locks him", () => {
    const s = open();
    const live = round(1, WC, {}, "in", WC_AT);
    const now = advanceSecond(s, WC_AT + HOUR, live, undefined, null, { firstKickoff: WC_AT, lastKickoff: WC_AT });
    expect(err(dropPlayer(now, "Al", id("Al Rba", "DEN"), WC_AT + HOUR, new Set(["DEN"])))).toMatch(/game has started/);
    expect(now.weekly?.teams).toContain("DEN");
  });

  test("Wild Card closes, knocked-out teams are out, and the benched player steps in", () => {
    const { s: open, pts } = afterWildCard();
    expect(open.week).toBe(19);
    const s = advanceSecond(open, WC_AT + 9 * HOUR, round(1, WC, pts, "post", WC_AT));
    expect(s.week).toBe(20);
    expect(s.scores["19"]).toEqual({ Al: 30.5, Bo: 7 });
    expect(s.ss!.out).toEqual(["CIN", "GB", "NE", "PIT", "SEA", "TB"]);
    // Al's quarterback was on a bye and can only play QB, where New Qb is: nobody knocked out opens it,
    // so he keeps both until the next kickoff.
    expect(ownerOf(s, id("Al Qb", "BUF"))).toBe("Al");
  });

  test("a team over 7 once byes end can't add anyone, even with a drop, until it's back under", () => {
    const { s: open, pts } = afterWildCard();
    let s = advanceSecond(open, WC_AT + 9 * HOUR, round(1, WC, pts, "post", WC_AT));
    const later = WC_AT + 5 * DAY;
    const add = () => addPlayer(s, "Al", { player: p("Fresh", "WR", "DEN"), dropId: id("Al Wra", "PIT") }, later, "c");
    // Two quarterbacks for one spot: dropping knocked-out players wouldn't help, so nobody is dropped.
    expect(s.teams.Al.roster).toHaveLength(8);
    expect(add().ok).toBe(false);
    s = ok(dropPlayer(s, "Al", id("Al Qb", "BUF"), later));
    expect(s.teams.Al.roster.some((r) => r.slot === "BN")).toBe(false);
    expect(add().ok).toBe(true);
  });

  test("a benched player takes a knocked-out player's spot by himself", () => {
    let s = open();
    s = ok(addPlayer(s, "Al", { player: p("Bye Back", "WR", "SF") }, CUT + 2, "c"));
    expect(s.teams.Al.roster).toHaveLength(8);
    s = advanceSecond(s, WC_AT + 9 * HOUR, round(1, WC, {}, "post", WC_AT));
    expect(s.teams.Al.roster).toHaveLength(7);
    expect(s.teams.Al.roster.some((r) => r.slot === "BN")).toBe(false);
    expect(ownerOf(s, id("Bye Back", "SF"))).toBe("Al");
    expect(s.log.filter((l) => l.text.includes("a benched player took his spot"))).toHaveLength(1);
  });

  test("a team still over 7 is trimmed at the next kickoff", () => {
    const { s: open, pts } = afterWildCard();
    let s = advanceSecond(open, WC_AT + 9 * HOUR, round(1, WC, pts, "post", WC_AT));
    s = advanceSecond(s, DIV_AT + 1, round(2, DIV, {}, "in", DIV_AT), undefined, null, {
      firstKickoff: DIV_AT,
      lastKickoff: DIV_AT,
    });
    expect(s.teams.Al.roster.some((r) => r.slot === "BN")).toBe(false);
    expect(fitLineup(s, s.teams.Al.roster)).toBeTruthy();
    expect(s.teams.Al.roster.filter((r) => r.pos === "QB")).toHaveLength(1);
  });

  test("the round's NFL games are saved once ESPN lists them, and only when they change", () => {
    const s = cut();
    const kick = "2027-01-16T21:30Z";
    const teams = { KC: { opp: "PIT", home: true, start: kick }, PIT: { opp: "KC", home: false, start: kick } };
    const when = CUT + HOUR;
    const next = advanceSecond(s, when, null, undefined, null, { games: { week: 19, teams } });
    expect(next.ss!.games).toEqual({ "19": teams });
    // The same list again changes nothing, so nothing is saved.
    expect(advanceSecond(next, when, null, undefined, null, { games: { week: 19, teams } })).toBe(next);
    // ESPN's "TBD at TBD" (nothing kept) doesn't wipe them out.
    expect(advanceSecond(next, when, null, undefined, null, { games: { week: 19, teams: {} } })).toBe(next);
    // A moved kickoff is saved.
    const moved = { ...teams, KC: { ...teams.KC, start: "2027-01-17T01:15Z" } };
    expect(advanceSecond(next, when, null, undefined, null, { games: { week: 19, teams: moved } }).ss!.games).toEqual({
      "19": moved,
    });
  });

  test("a player whose team loses comes off waivers, and a claim on him fails right away", () => {
    let s = cut();
    const at = WC_AT - DAY;
    s = ok(dropPlayer(s, "Bo", id("Bo Wra", "TB"), at));
    s = ok(addPlayer(s, "Al", { player: p("Bo Wra", "WR", "TB"), dropId: id("Al Wra", "PIT"), bid: 5 }, at + 1, "c"));
    expect(s.claims).toHaveLength(1);
    // TB loses its Wild Card game; the claim wasn't due for another day.
    s = advanceSecond(s, WC_AT + 4 * HOUR, round(1, WC, {}, "post", WC_AT));
    expect(s.ss!.out).toContain("TB");
    expect(s.onWaivers[id("Bo Wra", "TB")]).toBeUndefined();
    expect(s.claims).toHaveLength(0);
    expect(s.log.some((l) => l.text === "Al's claim for Bo Wra failed: his team is out of the playoffs.")).toBe(true);
    // No FAAB spent and nobody dropped, but the claim bonus is paid.
    expect(ownerOf(s, id("Al Wra", "PIT"))).toBe("Al");
    expect(s.teams.Al.faab).toBe(SS_FAAB_START + 10);
    // Only Al hears about it, in his own report: nobody else learns he had a claim, or what he bid.
    const bo = JSON.stringify(viewFor(s, "Bo"));
    expect(bo).not.toContain("Al's claim");
    expect(viewFor(s, "Bo").waiverRuns).toBeUndefined();
    expect(viewFor(s, "Al").waiverRuns!.Al.at(-1)!.results).toEqual([
      expect.objectContaining({ bid: 5, outcome: "failed", why: "his team is out of the playoffs" }),
    ]);
  });

  test("nobody sees another manager's claims or bids before they settle", () => {
    let s = cut();
    s = ok(
      addPlayer(s, "Al", { player: p("Hidden Te", "TE", "BUF"), dropId: id("Al Wra", "PIT"), bid: 42 }, CUT + 1, "a"),
    );
    expect(viewFor(s, "Al").claims).toEqual([expect.objectContaining({ bid: 42 })]);
    const bo = viewFor(s, "Bo");
    expect(bo.claims).toEqual([]);
    expect(JSON.stringify(bo)).not.toContain("Hidden Te");
  });

  test("a claim that comes due on a player whose team is out fails, and he doesn't become a free agent", () => {
    let s = cut();
    s = ok(dropPlayer(s, "Bo", id("Bo Wra", "TB"), CUT + HOUR));
    s = ok(
      addPlayer(s, "Al", { player: p("Bo Wra", "WR", "TB"), dropId: id("Al Wra", "PIT"), bid: 5 }, CUT + 2 * HOUR, "c"),
    );
    // Out without the usual cleanup (a league from before it, say).
    s = { ...s, ss: { ...s.ss!, out: ["TB"] } };
    s = advanceSecond(s, nightAfter(CUT + HOUR, 2) + 1);
    expect(ownerOf(s, id("Bo Wra", "TB"))).toBeNull();
    expect(s.teams.Al.faab).toBe(SS_FAAB_START + 10);
    expect(s.log.some((l) => l.text === "Al's claim for Bo Wra failed: his team is out of the playoffs.")).toBe(true);
    expect(s.log.some((l) => l.text.startsWith("Bo Wra cleared waivers"))).toBe(false);
  });

  test("a stat correction after the round closes changes nothing: the losers are already gone", () => {
    const { s: open, pts } = afterWildCard();
    const s = advanceSecond(open, WC_AT + 9 * HOUR, round(1, WC, pts, "post", WC_AT));
    const later = advanceSecond(
      s,
      WC_AT + 3 * DAY,
      round(1, WC, { ...pts, [id("Bo Rba", "PHI")]: 8.5 }, "post", WC_AT),
    );
    expect(later.scores["19"].Bo).toBe(7);
  });

  test("it plays through the Pro Bowl week to the Super Bowl and stops, with a winner", () => {
    const { s: open, pts } = afterWildCard();
    let s = advanceSecond(open, WC_AT + 9 * HOUR, round(1, WC, pts, "post", WC_AT));
    s = advanceSecond(s, DIV_AT + 9 * HOUR, round(2, DIV, { [id("Bo Rba", "PHI")]: 50 }, "post", DIV_AT));
    expect(s.week).toBe(21);
    const conf = Date.UTC(2027, 0, 31, 20);
    s = advanceSecond(
      s,
      conf + 9 * HOUR,
      round(
        3,
        [
          ["BUF", "DEN", 20, 10],
          ["SF", "PHI", 10, 20],
        ],
        { [id("Bo Rba", "PHI")]: 5 },
        "post",
        conf,
      ),
    );
    expect(s.week).toBe(LAST_ROUND);
    s = advanceSecond(s, conf + 7 * DAY, round(4, [["AFC", "NFC", 20, 10]], {}, "post", conf + 6 * DAY));
    expect(s.week).toBe(LAST_ROUND);
    expect(s.scores["22"]).toBeUndefined();
    const sb = Date.UTC(2027, 1, 14, 23);
    const last = round(5, [["BUF", "PHI", 20, 10]], { [id("Bo Rba", "PHI")]: 9 }, "post", sb);
    s = advanceSecond(s, sb + 9 * HOUR, last);
    expect(s.ss!.done).toBe(true);
    expect(s.week).toBe(LAST_ROUND);
    expect(standings(s).map((r) => r.manager)[0]).toBe("Bo");
    expect(standings(s)[0].pf).toBe(71);
    expect(s.ss!.gone).toEqual({ Al: 22 });
    // Nothing changes after that, however often it runs.
    expect(advanceSecond(s, sb + DAY, last)).toBe(s);
    expect(err(addPlayer(s, "Al", { player: p("Late", "WR", "BUF") }, sb + DAY, "c"))).toMatch(/over/);
  });

  test("a round ESPN moved past is closed with the points it had", () => {
    const { s: open } = afterWildCard();
    const s = advanceSecond(open, WC_AT + 5 * DAY, round(2, DIV, {}, "pre", DIV_AT));
    expect(s.week).toBe(20);
    expect(s.scores["19"].Al).toBe(30.5);
  });
});

describe("the guillotine", () => {
  const M = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
  // Everyone's players are on Denver, which wins every round, under names of their own.
  const twelve = () =>
    advanceSecond(
      newSecondSeason(
        seedOf(Object.fromEntries(M.map((m) => [m, roster(m, Array(7).fill("DEN"))]))),
        2026,
        START,
        true,
        M,
      ),
      CUT + 1,
      null,
      undefined,
      null,
      { field: FIELD },
    );
  const rb = (m: string) => id(`${m} Rba`, "DEN");
  /** Closes the round being played with these scores (0 for anyone left out). */
  const close = (s: BetaState, scores: Record<string, number>, now: number) =>
    ok(finalizeRound(s, s.week, Object.fromEntries(M.map((m) => [m, scores[m] ?? 0])), now));

  test("everyone plays in the Wild Card round, paired 1-12, 2-11 and so on", () => {
    const s = twelve();
    expect(s.matchups["19"]).toEqual([
      ["A", "L"],
      ["B", "K"],
      ["C", "J"],
      ["D", "I"],
      ["E", "H"],
      ["F", "G"],
    ]);
    expect(bracketByes(s, 19)).toEqual([]);
    expect(s.log.some((l) => /drawn at random\. Wild Card: A vs L, B vs K/.test(l.text))).toBe(true);
  });

  test("the 2 best losers go through, seeded behind every winner, and the bracket is set from there", () => {
    // H loses to E but outscores four winners; G edges I for the last spot.
    const s = close(
      twelve(),
      { A: 90, L: 0, B: 80, K: 0, C: 70, J: 5, D: 60, I: 10, E: 95, H: 85, F: 40, G: 30 },
      WC_AT,
    );
    expect(Object.keys(s.ss!.gone!).sort()).toEqual(["I", "J", "K", "L"]);
    expect(s.ss!.seeds).toEqual(["E", "A", "B", "C", "D", "F", "H", "G", "I", "J", "K", "L"]);
    expect(s.teams.H.roster).toHaveLength(7);
    expect(s.log.some((l) => l.text.startsWith("E beat H 95.00 to 85.00, but that was one of the 2 best"))).toBe(true);
    // 1 vs 8, 4 vs 5, 2 vs 7, 3 vs 6.
    expect(s.matchups["20"]).toEqual([
      ["E", "G"],
      ["C", "D"],
      ["A", "H"],
      ["B", "F"],
    ]);
    // The bracket shows everyone by that order now, and H as through.
    const { bracket } = secondBracket(s);
    const wc = bracket.rounds[0].games;
    expect(wc).toHaveLength(6);
    const eh = wc.find((g) => g.scores?.join() === "95,85")!;
    expect(eh.slots).toEqual([{ seed: 1 }, { seed: 7 }]);
    expect(eh.saved).toBe(1);
    expect(wc.filter((g) => g.saved !== undefined)).toHaveLength(2);
    const weeks = seasonSchedule(s, [], { playoffs: { rounds: [] }, toiletbowl: { rounds: [] } } as never);
    expect(weeks[2].games.map((g) => g.sides.map((x) => x.label))).toEqual([
      ["E or G", "C or D"],
      ["A or H", "B or F"],
    ]);
  });

  test("a best loser never meets the manager who just beat them: the two trade places", () => {
    // K loses to B by a point and has the most of the losers, so by points alone he'd play B again (2 vs 7).
    const s = close(
      twelve(),
      { A: 150, L: 50, B: 140, K: 139, C: 100, J: 40, D: 90, I: 30, E: 80, H: 70, F: 60, G: 20 },
      WC_AT,
    );
    expect(s.ss!.seeds!.slice(0, 8)).toEqual(["A", "B", "C", "D", "E", "F", "H", "K"]);
    expect(s.matchups["20"]).toEqual([
      ["A", "K"],
      ["D", "E"],
      ["B", "H"],
      ["C", "F"],
    ]);
  });

  test("a first round drawn with byes is paired again so that everyone plays", () => {
    const old = twelve();
    old.matchups["19"] = [
      ["H", "I"],
      ["E", "L"],
      ["G", "J"],
      ["F", "K"],
    ];
    const s = advanceSecond(old, CUT + 2);
    expect(s.matchups["19"]).toHaveLength(6);
    expect(advanceSecond(s, CUT + 3)).toBe(s);
  });

  test("a loser's whole team goes to waivers, with his claims and offers, and he can't do anything", () => {
    let s = twelve();
    s = ok(
      proposeTrade(
        s,
        "I",
        {
          legs: [
            { from: "I", to: "A", players: [rb("I")], picks: [], faab: 0 },
            { from: "A", to: "I", players: [rb("A")], picks: [], faab: 0 },
          ],
        },
        CUT + 2,
        "t",
      ),
    );
    s = ok(addPlayer(s, "I", { player: p("A Bench", "RB", "DEN"), dropId: rb("I"), bid: 5 }, CUT + 3, "c"));
    // The winners A-F, and of the losers, G and H have the most.
    s = close(s, { A: 1, B: 1, C: 1, D: 1, E: 1, F: 1, G: 0.5, H: 0.5 }, WC_AT);
    expect(s.ss!.gone).toEqual({ L: 19, K: 19, J: 19, I: 19 });
    expect(s.teams.I.roster).toHaveLength(0);
    expect(s.onWaivers[rb("I")].until).toBe(nightAfter(WC_AT, 2));
    expect(s.claims).toHaveLength(0);
    expect(s.trades[0].status).toBe("cancelled");
    expect(s.waiverPriority).toHaveLength(8);
    expect(s.week).toBe(20);
    expect(s.matchups["20"]).toEqual([
      ["A", "H"],
      ["D", "E"],
      ["B", "G"],
      ["C", "F"],
    ]);
    expect(err(addPlayer(s, "I", { player: p("Free", "WR", "DEN") }, WC_AT + 1, "c2"))).toMatch(/knocked out/);
    expect(
      err(proposeTrade(s, "A", { legs: [{ from: "I", to: "A", players: [], picks: [], faab: 50 }] }, WC_AT + 1, "t2")),
    ).toMatch(/knocked out/);
    // Anyone still in can claim his players.
    s = ok(addPlayer(s, "A", { player: p("I Rba", "RB", "DEN"), dropId: rb("A"), bid: 9 }, WC_AT + 1, "c3"));
    s = advanceSecond(s, nightAfter(WC_AT, 2) + 1);
    expect(ownerOf(s, rb("I"))).toBe("A");
  });

  test("a tie goes to the better draw, and it ends with one manager", () => {
    let s = close(twelve(), {}, WC_AT);
    expect(Object.keys(s.ss!.gone!).sort()).toEqual(["I", "J", "K", "L"]);
    s = close(s, {}, DIV_AT);
    expect(s.matchups["21"]).toEqual([
      ["A", "D"],
      ["B", "C"],
    ]);
    s = close(s, { D: 10 }, DIV_AT + 7 * DAY);
    expect(s.matchups["22"]).toEqual([["D", "B"]]);
    s = close(s, { B: 10 }, DIV_AT + 21 * DAY);
    expect(s.ss!.done).toBe(true);
    expect(
      standings(s)
        .map((r) => r.manager)
        .slice(0, 2),
    ).toEqual(["B", "D"]);
    expect(finalizeRound(s, 22, {}, DIV_AT + 22 * DAY).ok).toBe(false);
  });
});

test("overBy counts who has to go", () => {
  const s = cut();
  const seven = s.teams.Al.roster;
  expect(overBy(s, seven)).toBe(0);
  expect(overBy(s, [...seven, p("X", "QB", "PHI")])).toBe(0); // the bye quarterback moves to the bench
  expect(overBy(s, [...seven, p("X", "QB", "PHI"), p("Y", "QB", "PHI")])).toBeGreaterThan(0);
});

describe("the waivers after the cut", () => {
  // Using waivers pays a bonus once the claim settles.
  const bonus = BONUSES.find((b) => b.id === "claim")!.faab;
  const nobodyHad = p("Nobody Had", "WR", "KC");

  test("every NFL player is on waivers until Thursday night, whatever minute the cut runs", () => {
    for (const tick of [CUT + 1, CUT + 60_000, CUT + 6 * HOUR]) {
      const s = advanceSecond(two(), tick, null, undefined, null, { field: FIELD });
      expect(s.ss!.cut).toBe(true);
      // Cut from a team, or on nobody's: the same night either way.
      expect(waiverUntil(s, p("Al Bench", "RB", "DEN"), tick)).toBe(CLEAR);
      expect(waiverUntil(s, nobodyHad, tick)).toBe(CLEAR);
      // Nobody can grab anyone first: it's a claim.
      const after = ok(addPlayer(s, "Al", { player: nobodyHad, dropId: id("Al Wra", "PIT") }, tick, "c"));
      expect(after.claims).toHaveLength(1);
      expect(ownerOf(after, nobodyHad.id)).toBeNull();
    }
    expect(
      new Date(CLEAR).toLocaleString("en-US", {
        timeZone: "America/Denver",
        weekday: "long",
        hour: "numeric",
        minute: "2-digit",
      }),
    ).toBe("Thursday 11:59 PM");
  });

  test("the claims settle Thursday night, and then everyone left is a free agent", () => {
    let s = cut();
    s = ok(addPlayer(s, "Al", { player: nobodyHad, dropId: id("Al Wra", "PIT") }, CUT + HOUR, "c"));
    expect(advanceSecond(s, CLEAR - 1).claims).toHaveLength(1);
    s = advanceSecond(s, CLEAR + 1);
    expect(ownerOf(s, nobodyHad.id)).toBe("Al");
    expect(s.weekly).toBeUndefined();
    const fa = p("Free Later", "WR", "PHI");
    s = ok(addPlayer(s, "Bo", { player: fa, dropId: id("Bo Wra", "TB") }, CLEAR + 2, "c2"));
    expect(ownerOf(s, fa.id)).toBe("Bo");
  });

  test("the highest bid on a player wins him, even when it isn't the bidder's first claim", () => {
    let s = cut();
    const faab = s.teams.Al.faab;
    s = ok(
      addPlayer(s, "Al", { player: p("Bo Bench", "RB", "PHI"), dropId: id("Al Rba", "DEN"), bid: 5 }, CUT + 1, "a1"),
    );
    s = ok(addPlayer(s, "Al", { player: nobodyHad, dropId: id("Al Wra", "PIT"), bid: 50 }, CUT + 2, "a2"));
    s = ok(addPlayer(s, "Bo", { player: nobodyHad, dropId: id("Bo Wra", "TB"), bid: 10 }, CUT + 3, "b1"));
    s = advanceSecond(s, CLEAR + 1);
    expect(ownerOf(s, nobodyHad.id)).toBe("Al");
    expect(ownerOf(s, id("Bo Bench", "PHI"))).toBe("Al");
    expect(s.teams.Al.faab).toBe(faab - 55 + bonus);
  });

  test("two teams each with the top bid on the other's first claim: each gets the player he bid most on", () => {
    let s = cut();
    const def = p("Open Def", "DEF", "KC");
    const qb = p("Open Qb", "QB", "BUF");
    s = ok(addPlayer(s, "Al", { player: def, dropId: id("Al Rba", "DEN"), bid: 5 }, CUT + 1, "a1"));
    s = ok(addPlayer(s, "Al", { player: qb, dropId: id("Al Wra", "PIT"), bid: 20 }, CUT + 2, "a2"));
    s = ok(addPlayer(s, "Bo", { player: qb, dropId: id("Bo Wra", "TB"), bid: 10 }, CUT + 3, "b1"));
    s = ok(addPlayer(s, "Bo", { player: def, dropId: id("Bo Rba", "PHI"), bid: 20 }, CUT + 4, "b2"));
    s = advanceSecond(s, CLEAR + 1);
    expect(ownerOf(s, qb.id)).toBe("Al");
    expect(ownerOf(s, def.id)).toBe("Bo");
  });

  test("claims can add up to more FAAB than you have, and your order decides which go through", () => {
    let s = cut();
    const faab = s.teams.Al.faab;
    const bench = p("Bo Bench", "RB", "PHI");
    s = ok(addPlayer(s, "Al", { player: bench, dropId: id("Al Rba", "DEN"), bid: faab }, CUT + 1, "a1"));
    s = ok(addPlayer(s, "Al", { player: nobodyHad, dropId: id("Al Wra", "PIT"), bid: faab }, CUT + 2, "a2"));
    s = ok(addPlayer(s, "Bo", { player: nobodyHad, dropId: id("Bo Wra", "TB"), bid: 1 }, CUT + 3, "b1"));
    expect(s.claims.filter((c) => c.manager === "Al")).toHaveLength(2);

    // Al's #1 takes all his FAAB, so his #2 fails and the next bid wins that player.
    const first = advanceSecond(s, CLEAR + 1);
    expect(ownerOf(first, bench.id)).toBe("Al");
    expect(ownerOf(first, nobodyHad.id)).toBe("Bo");
    expect(first.teams.Al.faab).toBe(bonus);
    expect(first.log.map((l) => l.text)).toContain(
      `Al's claim for Nobody Had failed: not enough FAAB: $${faab} bid, $0 left after you won Bo Bench.`,
    );

    // The other way round, he gets the other one.
    const flipped = advanceSecond(ok(reorderClaims(s, "Al", ["a2", "a1"])), CLEAR + 1);
    expect(ownerOf(flipped, nobodyHad.id)).toBe("Al");
    expect(ownerOf(flipped, bench.id)).toBeNull();
  });
});

describe("claims before the cut", () => {
  const nobodyHad = p("Nobody Had", "WR", "KC");

  test("from the start every NFL player is on waivers until Thursday after the cut: no free agents", () => {
    const s = two();
    expect(waiverUntil(s, nobodyHad, START)).toBe(CLEAR);
    expect(waiverUntil(s, p("Anyone Else", "RB", "SF"), START + 3 * DAY)).toBe(CLEAR);
    expect(s.weekly).toMatchObject({ all: true, until: CLEAR });
  });

  test("a claim can be put in now, and only drops one of the 7 being kept", () => {
    const s = two();
    // The kept 7 fill every spot, so a claim has to drop one of them.
    expect(err(addPlayer(s, "Al", { player: nobodyHad, bid: 3 }, START, "c"))).toMatch(/full/);
    expect(err(addPlayer(s, "Al", { player: nobodyHad, dropId: id("Al Bench", "DEN"), bid: 3 }, START, "c"))).toMatch(
      /goes at the cut anyway/,
    );
    const after = ok(addPlayer(s, "Al", { player: nobodyHad, dropId: id("Al Wra", "PIT"), bid: 3 }, START, "c"));
    expect(after.claims).toHaveLength(1);
    expect(ownerOf(after, nobodyHad.id)).toBeNull();
  });

  test("claims from before the cut settle Thursday night, with the ones on players who were cut", () => {
    let s = two();
    const faab = s.teams.Al.faab;
    s = ok(addPlayer(s, "Al", { player: nobodyHad, dropId: id("Al Wra", "PIT"), bid: 7 }, START, "a1"));
    s = ok(addPlayer(s, "Bo", { player: nobodyHad, dropId: id("Bo Wra", "TB"), bid: 4 }, START + DAY, "b1"));
    s = advanceSecond(s, CUT + 1, null, undefined, null, { field: FIELD });
    expect(s.claims).toHaveLength(2);
    // Bo goes after one of Al's cut players too.
    s = ok(
      addPlayer(s, "Bo", { player: p("Al Bench", "RB", "DEN"), dropId: id("Bo Rba", "PHI"), bid: 1 }, CUT + HOUR, "b2"),
    );
    s = advanceSecond(s, CLEAR - 1);
    expect(s.claims).toHaveLength(3);
    s = advanceSecond(s, CLEAR + 1);
    expect(ownerOf(s, nobodyHad.id)).toBe("Al");
    expect(ownerOf(s, id("Al Bench", "DEN"))).toBe("Bo");
    expect(ownerOf(s, id("Al Wra", "PIT"))).toBeNull();
    expect(s.teams.Al.faab).toBe(faab - 7 + BONUSES.find((b) => b.id === "claim")!.faab);
  });

  test("once the byes are known, a claim on a bye player needs no drop: he takes a bench spot", () => {
    // Before the cut, with the field set (Bo's kept quarterback is on SF, which has a bye too).
    let s = advanceSecond(two(), CUT - DAY, null, undefined, null, { field: FIELD });
    expect(s.ss!.cut).toBe(false);
    const bye = p("Bye Wr", "WR", "BUF");
    const r = addPlayer(s, "Al", { player: bye, bid: 2 }, CUT - DAY, "c");
    s = ok(r);
    expect(s.claims).toHaveLength(1);
    s = advanceSecond(advanceSecond(s, CUT + 1), CLEAR + 1);
    expect(ownerOf(s, bye.id)).toBe("Al");
    expect(s.teams.Al.roster).toHaveLength(8);
    expect(s.teams.Al.roster.filter((x) => x.slot === "BN").every((x) => ["BUF", "SF"].includes(x.team))).toBe(true);
  });

  test("a league started before this gets the opening waivers on its next tick", () => {
    const { weekly: _, ...old } = two();
    void _;
    expect(advanceSecond(old as BetaState, START + HOUR).weekly).toMatchObject({ all: true, until: CLEAR });
  });

  test("claims stay when the rosters roll over to the final Yahoo ones, in order, on players nobody has", () => {
    // A league started before Week 17 was final.
    const early = two();
    let s: BetaState = { ...early, ss: { ...early.ss!, rolled: undefined } };
    s = ok(addPlayer(s, "Al", { player: nobodyHad, dropId: id("Al Wra", "PIT"), bid: 9 }, START, "a1"));
    const gone = p("Gone Soon", "WR", "PHI");
    s = ok(addPlayer(s, "Al", { player: gone, dropId: id("Al Flex", "NE"), bid: 5 }, START + 1, "a2"));
    s = ok(addPlayer(s, "Bo", { player: nobodyHad, dropId: id("Bo Wra", "TB"), bid: 2 }, START + 2, "b1"));
    s = ok(reorderClaims(s, "Al", ["a2", "a1"]));
    // On Yahoo, Bo picked up Gone Soon and Al let Al Wra go.
    const rolled = rollOver(
      s,
      seedOf({
        Al: roster("Al", ["BUF", "DEN", "JAX", "PIT", "KC", "CIN", "NE"]).filter((r) => r.name !== "Al Wra"),
        Bo: [...roster("Bo", ["SF", "PHI", "DET", "TB", "LAR", "GB", "SEA"]), at(gone, "BN")],
      }),
      null,
      START + DAY,
    );
    expect(rolled.claims.map((c) => [c.id, c.manager, c.player.name, c.dropId, c.priority])).toEqual([
      ["a1", "Al", "Nobody Had", null, 1],
      ["b1", "Bo", "Nobody Had", id("Bo Wra", "TB"), 0],
    ]);
    expect(rolled.weekly).toMatchObject({ all: true, until: CLEAR });
  });
});

describe("what waivers say when they clear", () => {
  test("winning one defense fails the next claim that drops the same one, and everyone hears how each claim went", () => {
    let s = cut();
    s = { ...s, teams: { ...s.teams, Bo: { ...s.teams.Bo, faab: 60 } } };
    const patriots = p("Patriots", "DEF", "NE");
    const bengals = p("Bengals", "DEF", "CIN");
    const wideOpen = p("Wide Open", "WR", "KC");
    const claim = (m: string, player: BetaPlayer, bid: number, drop: string, key: string) => {
      s = ok(addPlayer(s, m, { player, bid, dropId: drop }, CUT + HOUR, key));
    };
    claim("Al", patriots, 5, id("Al Def", "BUF"), "a1");
    claim("Al", bengals, 0, id("Al Def", "BUF"), "a2");
    claim("Bo", wideOpen, 50, id("Bo Wra", "TB"), "b1");
    // Bo's higher bid on the Patriots fails: his first claim leaves him $10.
    claim("Bo", patriots, 40, id("Bo Def", "SF"), "b2");
    s = advanceSecond(s, CLEAR + 1);

    expect(ownerOf(s, patriots.id)).toBe("Al");
    expect(ownerOf(s, bengals.id)).toBeNull();
    expect(ownerOf(s, wideOpen.id)).toBe("Bo");
    expect(s.teams.Al.roster.filter((r) => r.pos === "DEF").map((r) => r.name)).toEqual(["Patriots"]);

    // Al's report, in the order he ranked his claims.
    expect(s.waiverRuns!.Al[0].results).toEqual([
      { player: patriots, bid: 5, outcome: "won", dropped: "Al Def" },
      { player: bengals, bid: 0, outcome: "failed", why: "you already dropped Al Def when you won Patriots" },
    ]);
    expect(s.waiverRuns!.Bo[0].results).toEqual([
      { player: wideOpen, bid: 50, outcome: "won", dropped: "Bo Wra" },
      {
        player: patriots,
        bid: 40,
        outcome: "failed",
        why: "not enough FAAB: $40 bid, $10 left after you won Wide Open",
      },
    ]);

    // Transactions: who got him, and every bid, the failed one included.
    const win = s.log.find((l) => l.text.startsWith("Al won Patriots"))!;
    expect(win.bids).toEqual([
      { manager: "Al", bid: 5 },
      { manager: "Bo", bid: 40, why: "not enough FAAB: $40 bid, $10 left after you won Wide Open" },
    ]);

    // The inbox: one item for the run.
    const item = inboxFor("Al", { state: s, now: CLEAR + 2 }).find((i) => i.key.startsWith("waiver-run-"))!;
    expect(item.text).toBe("Waivers cleared: you got Patriots. 1 other claim didn't go through.");
    expect(item.lines).toEqual([
      { outcome: "won", text: "Patriots (DEF · NE) for $5, dropping Al Def" },
      {
        outcome: "failed",
        text: "Bengals (DEF · CIN), $0: failed. You already dropped Al Def when you won Patriots.",
      },
    ]);
  });

  test("losing to a better bid says who got him and for how much", () => {
    let s = cut();
    const guy = p("Wanted Man", "RB", "KC");
    s = ok(addPlayer(s, "Al", { player: guy, bid: 4, dropId: id("Al Rba", "DEN") }, CUT + HOUR, "a"));
    s = ok(addPlayer(s, "Bo", { player: guy, bid: 9, dropId: id("Bo Rba", "PHI") }, CUT + HOUR, "b"));
    s = advanceSecond(s, CLEAR + 1);
    expect(s.waiverRuns!.Al[0].results).toEqual([{ player: guy, bid: 4, outcome: "lost", why: "Bo got him for $9" }]);
    expect(inboxFor("Al", { state: s, now: CLEAR + 2 })[0].lines).toEqual([
      { outcome: "lost", text: "Wanted Man (RB · KC): Bo got him for $9. You bid $4." },
    ]);
  });
});

describe("the IR spot", () => {
  /** Moves one of Al's players to IR, with him listed as Out. */
  const toIr = (s: BetaState, name: string, now: number) =>
    setLineup(
      s,
      "Al",
      s.teams.Al.roster.map((r) => ({ id: r.id, slot: r.name === name ? "IR" : r.slot })),
      now,
      undefined,
      (x) => x.name === name,
    );

  test("a player listed as Out can be kept on IR at the cut, on top of the 7", () => {
    let s = ok(toIr(two(), "Al Hurt", START));
    s = advanceSecond(s, CUT + 1, null, undefined, null, { field: FIELD });
    expect(s.teams.Al.roster).toHaveLength(8);
    expect(s.teams.Al.roster.filter((r) => r.slot !== "IR")).toHaveLength(7);
    expect(s.teams.Al.roster.find((r) => r.slot === "IR")!.name).toBe("Al Hurt");
    expect(s.onWaivers[id("Al Hurt", "JAX")]).toBeUndefined();
    expect(s.log.some((l) => l.text.includes("with Al Hurt on IR"))).toBe(true);
  });

  test("only a player listed as Out, and only one", () => {
    const s = two();
    expect(err(toIr(s, "Al Bench", START))).toBeNull();
    const healthy = setLineup(
      s,
      "Al",
      s.teams.Al.roster.map((r) => ({ id: r.id, slot: r.name === "Al Bench" ? "IR" : r.slot })),
      START,
      undefined,
      () => false,
    );
    expect(err(healthy)).toMatch(/Only players listed as Out/);
    const both = setLineup(
      s,
      "Al",
      s.teams.Al.roster.map((r) => ({ id: r.id, slot: r.name === "Al Bench" || r.name === "Al Hurt" ? "IR" : r.slot })),
      START,
      undefined,
      () => true,
    );
    expect(err(both)).toMatch(/Too many players in IR/);
  });

  test("after the cut an Out starter goes to IR, his spot opens for a new player, and IR doesn't score", () => {
    let s = ok(toIr(open(), "Al Wra", CLEAR + 2));
    expect(s.teams.Al.roster.find((r) => r.name === "Al Wra")!.slot).toBe("IR");
    s = ok(addPlayer(s, "Al", { player: p("New Wr", "WR", "DEN") }, CLEAR + 3, "c"));
    expect(s.teams.Al.roster.find((r) => r.name === "New Wr")!.slot).toBe("WR");
    expect(s.teams.Al.roster).toHaveLength(8);
    // Seven and one on IR is full: dropping the IR player doesn't open a spot.
    expect(err(addPlayer(s, "Al", { player: p("Other", "TE", "DEN") }, CLEAR + 4, "d"))).toMatch(/roster is full/);
    expect(
      err(addPlayer(s, "Al", { player: p("Other", "TE", "DEN"), dropId: id("Al Wra", "PIT") }, CLEAR + 4, "d")),
    ).toMatch(/doesn't open a spot|IR player/);
    const pts = { [id("Al Wra", "PIT")]: 50, [id("New Wr", "DEN")]: 5 };
    s = advanceSecond(s, WC_AT + HOUR, round(1, WC, pts, "in", WC_AT));
    s = advanceSecond(s, WC_AT + 4 * HOUR, round(1, WC, pts, "post", WC_AT));
    s = advanceSecond(s, WC_AT + 9 * HOUR, round(1, WC, pts, "post", WC_AT));
    expect(s.scores["19"].Al).toBe(5);
  });

  test("a waiver claim can go straight to IR", () => {
    const star = p("Injured Star", "WR", "DEN");
    const isOut = (x: BetaPlayer) => x.id === star.id;
    let s = cut();
    expect(err(addPlayer(s, "Al", { player: star, toIr: true, bid: 3 }, CUT + 2, "c", undefined, () => false))).toMatch(
      /Only players listed as Out/,
    );
    s = ok(addPlayer(s, "Al", { player: star, toIr: true, bid: 3 }, CUT + 2, "c", undefined, isOut));
    s = advanceSecond(s, CLEAR + 1, null, undefined, null, { isOut });
    expect(s.teams.Al.roster.find((r) => r.id === star.id)?.slot).toBe("IR");
    expect(s.teams.Al.roster.filter((r) => r.slot !== "IR")).toHaveLength(7);
  });

  test("a healthy player left on IR blocks adds until he's moved or dropped", () => {
    const s = ok(toIr(open(), "Al Wra", CLEAR + 2));
    const add = (stays: (x: BetaPlayer) => boolean) =>
      addPlayer(s, "Al", { player: p("Other", "WR", "DEN") }, CLEAR + 3, "c", undefined, undefined, stays);
    expect(err(add(() => false))).toMatch(/healthy but still in the IR spot/);
    expect(err(add(() => true))).toBeNull();
  });

  test("fitting a lineup and trading leave the IR player where he is", () => {
    let s = ok(toIr(open(), "Al Wra", CLEAR + 2));
    const roster = s.teams.Al.roster;
    expect(overBy(s, roster)).toBe(0);
    expect(fitLineup(s, roster)!.find((r) => r.name === "Al Wra")!.slot).toBe("IR");
    expect(fitLineup(s, [...roster, at(p("Hurt Two", "RB", "DEN"), "IR")])).toBeNull();
    // Bo sends Al a receiver for his open WR spot.
    s = ok(
      proposeTrade(
        s,
        "Bo",
        {
          to: "Al",
          give: { players: [id("Bo Wra", "TB")], picks: [], faab: 0 },
          get: { players: [], picks: [], faab: 0 },
        },
        CLEAR + 3,
        "t",
      ),
    );
    s = ok(respondTrade(s, "Al", "t", "accept", {}, CLEAR + 4));
    s = processTrades(s, CLEAR + 4 + 49 * HOUR);
    expect(s.trades[0].status).toBe("completed");
    expect(s.teams.Al.roster.find((r) => r.name === "Bo Wra")!.slot).toBe("WR");
    expect(s.teams.Al.roster.find((r) => r.name === "Al Wra")!.slot).toBe("IR");
  });
});
