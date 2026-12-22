// Turns ESPN's weekly fantasy projections into the league's own points, for every NFL player (free
// agents included), the same way live scoring turns real stats into points (scoring.ts).
//
// ESPN's fantasy API projects raw stats by stat id; its own point totals use ESPN's scoring, not the
// league's, so they're only a fallback. ESPN doesn't project first downs, which the league scores
// (0.5 each), so they're estimated from yards at the NFL's league-wide rate; defenses get NFL averages
// for the stats ESPN leaves out (tackles for loss, three-and-outs, fourth-down stops).

import { defensePoints, playerPoints, type DefenseStats, type PlayerStats } from "./scoring";

/** ESPN fantasy stat ids (the keys of a projection's `stats`). */
const S = {
  passYds: 3,
  passTD: 4,
  passInt: 20,
  pass2pt: 19,
  rushYds: 24,
  rushTD: 25,
  rush2pt: 26,
  recYds: 42,
  recTD: 43,
  rec2pt: 44,
  fumLost: 72,
  fgMade50: 74,
  fgMade40: 77,
  fgMade0: 80,
  fgMissed: 85,
  patMade: 86,
  patMissed: 88,
  defBlockTD: 93,
  defInt: 95,
  defFumRec: 96,
  defBlock: 97,
  defSafety: 98,
  defSack: 99,
  defKickRetTD: 101,
  defPuntRetTD: 102,
  defIntTD: 103,
  defFumTD: 104,
  defPtsAllowed: 120,
  defYdsAllowed: 127,
} as const;

/** About one first down per 17 rushing yards and per 18 receiving yards, across the NFL. */
const YARDS_PER_RUSH_FIRST_DOWN = 17;
const YARDS_PER_REC_FIRST_DOWN = 18;
/** A field goal's usual length in each of ESPN's made buckets (the league scores 1 point per 10 yards). */
const FG_YARDS = { under40: 30, forties: 45, fiftyPlus: 53 };
/** League-average points and yards allowed, when ESPN leaves them out of a defense's projection. */
const AVG_POINTS_ALLOWED = 22;
const AVG_YARDS_ALLOWED = 330;
/** Per-game NFL averages for defensive stats the league scores but ESPN doesn't project. */
const AVG_TFL = 5.5;
const AVG_THREE_AND_OUTS = 3;
const AVG_FOURTH_DOWN_STOPS = 0.6;

type Stats = Record<string, number>;
const v = (s: Stats, id: number) => Number(s[String(id)]) || 0;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Projected league points for a QB, RB, WR, TE or K from ESPN's projected stats. */
export function projectedPlayerPoints(s: Stats): number {
  const rushYds = v(s, S.rushYds);
  const recYds = v(s, S.recYds);
  const missed = Math.round(v(s, S.fgMissed) * 100) / 100;
  const stats: PlayerStats = {
    passYds: v(s, S.passYds),
    passTD: v(s, S.passTD),
    int: v(s, S.passInt),
    rushYds,
    rushTD: v(s, S.rushTD),
    recYds,
    recTD: v(s, S.recTD),
    rush1D: Math.max(0, rushYds) / YARDS_PER_RUSH_FIRST_DOWN,
    rec1D: Math.max(0, recYds) / YARDS_PER_REC_FIRST_DOWN,
    retYds: 0,
    retTD: 0,
    twoPt: v(s, S.pass2pt) + v(s, S.rush2pt) + v(s, S.rec2pt),
    fumLost: v(s, S.fumLost),
    fgYds:
      v(s, S.fgMade0) * FG_YARDS.under40 + v(s, S.fgMade40) * FG_YARDS.forties + v(s, S.fgMade50) * FG_YARDS.fiftyPlus,
    // A projection's misses are fractional; every miss costs the same in this league, so any length does.
    fgMissed: [],
    patMade: v(s, S.patMade),
    patMissed: v(s, S.patMissed),
  };
  // Missed field goals cost -1 each whatever the length (rules/scoring.json), scored here so a fraction counts.
  return round2(playerPoints(stats) + missedPoints(missed));
}

function missedPoints(missed: number): number {
  // One 40-yard miss, scaled: the league's miss penalty is the same at every distance.
  const one = playerPoints({ ...EMPTY, fgMissed: [40] });
  return missed * one;
}

const EMPTY: PlayerStats = {
  passYds: 0,
  passTD: 0,
  int: 0,
  rushYds: 0,
  rushTD: 0,
  recYds: 0,
  recTD: 0,
  rush1D: 0,
  rec1D: 0,
  retYds: 0,
  retTD: 0,
  twoPt: 0,
  fumLost: 0,
  fgYds: 0,
  fgMissed: [],
  patMade: 0,
  patMissed: 0,
};

/** Projected league points for a team defense from ESPN's projected D/ST stats. */
export function projectedDefensePoints(s: Stats): number {
  const d: DefenseStats = {
    sacks: v(s, S.defSack),
    int: v(s, S.defInt),
    fumRec: v(s, S.defFumRec),
    td: v(s, S.defIntTD) + v(s, S.defFumTD) + v(s, S.defBlockTD),
    safeties: v(s, S.defSafety),
    blocks: v(s, S.defBlock),
    retTD: v(s, S.defKickRetTD) + v(s, S.defPuntRetTD),
    pointsAllowed: String(S.defPtsAllowed) in s ? v(s, S.defPtsAllowed) : AVG_POINTS_ALLOWED,
    yardsAllowed: String(S.defYdsAllowed) in s ? v(s, S.defYdsAllowed) : AVG_YARDS_ALLOWED,
    // Not projected by ESPN: every defense gets the NFL average, so they still count.
    fourthDownStops: AVG_FOURTH_DOWN_STOPS,
    tfl: AVG_TFL,
    threeAndOuts: AVG_THREE_AND_OUTS,
  };
  return defensePoints(d);
}

/** ESPN's fantasy team ids, as the league's (Yahoo-style) team abbreviations. */
export const ESPN_PRO_TEAMS: Record<number, string> = {
  1: "ATL",
  2: "BUF",
  3: "CHI",
  4: "CIN",
  5: "CLE",
  6: "DAL",
  7: "DEN",
  8: "DET",
  9: "GB",
  10: "TEN",
  11: "IND",
  12: "KC",
  13: "LV",
  14: "LAR",
  15: "MIA",
  16: "MIN",
  17: "NE",
  18: "NO",
  19: "NYG",
  20: "NYJ",
  21: "PHI",
  22: "ARI",
  23: "PIT",
  24: "LAC",
  25: "SF",
  26: "SEA",
  27: "TB",
  28: "WAS",
  29: "CAR",
  30: "JAX",
  33: "BAL",
  34: "HOU",
};

/** ESPN's fantasy position ids for the positions the league uses (16 is a team defense). */
export const ESPN_POSITIONS: Record<number, string> = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "DEF" };

/** One week's projections: players by ESPN athlete id, defenses by team. */
export interface WeekProjections {
  season: number;
  week: number;
  players: Record<string, number>;
  defenses: Record<string, number>;
}
