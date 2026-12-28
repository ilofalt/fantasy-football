import rules from "../../../rules/scoring.json";
import { LONG_YARDS, yahooTeam, type GameShape, type LiveEntry } from "./types";

// Turns one NFL game's ESPN data into fantasy points with the league's rules
// (rules/scoring.json; rules/README.md explains how each stat is read).
//
// Two ESPN feeds per game:
//  - the site API "summary": box score, team stats, drives. Refreshes every ~10s.
//  - the core API "plays": every play with the players involved. Refreshes
//    every ~3 min. Only first downs, 2-point conversions, field goal
//    distances, safeties and blocked kicks come from it.

// ---------- The slices of ESPN's responses this file reads ----------

interface EspnTeamRef {
  id: string;
  abbreviation: string;
}

interface BoxCategory {
  name: string;
  keys: string[];
  athletes: { athlete: { id: string; displayName: string }; stats: string[] }[];
}

interface SummaryDrive {
  team?: { abbreviation?: string };
  offensivePlays?: number;
  /** e.g. "PUNT", "TD", "FUMBLE", "DOWNS". */
  result?: string;
}

export interface EspnSummary {
  header: {
    competitions: {
      competitors: { homeAway: "home" | "away"; score?: string; team: EspnTeamRef }[];
    }[];
  };
  boxscore: {
    teams: { team: EspnTeamRef; statistics: { name: string; displayValue: string }[] }[];
    players?: { team: EspnTeamRef; statistics: BoxCategory[] }[];
  };
  drives?: { previous?: SummaryDrive[] };
}

interface PlayDownState {
  down?: number;
  distance?: number;
  yardsToEndzone?: number;
  team?: { $ref?: string };
}

export interface CorePlay {
  type?: { text?: string };
  text?: string;
  statYardage?: number;
  scoringPlay?: boolean;
  homeScore?: number;
  awayScore?: number;
  start?: PlayDownState;
  end?: PlayDownState;
  participants?: { type: string; athlete?: { $ref?: string } }[];
}

// ---------- Stats ----------

export interface PlayerStats {
  passYds: number;
  passTD: number;
  int: number;
  rushYds: number;
  rushTD: number;
  recYds: number;
  recTD: number;
  rush1D: number;
  rec1D: number;
  retYds: number;
  retTD: number;
  twoPt: number;
  fumLost: number;
  fgYds: number;
  /** Distances of missed (and blocked) field goals. */
  fgMissed: number[];
  patMade: number;
  patMissed: number;
}

export interface DefenseStats {
  sacks: number;
  int: number;
  fumRec: number;
  td: number;
  safeties: number;
  blocks: number;
  retTD: number;
  pointsAllowed: number;
  yardsAllowed: number;
  fourthDownStops: number;
  tfl: number;
  threeAndOuts: number;
  /** Blocked extra points returned for 2 (a defensive two-point conversion). */
  xpReturns?: number;
}

const emptyPlayer = (): PlayerStats => ({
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
});

/**
 * A box score number: "56", "-1" (a catch for a loss), or the first of a pair like "3-21" (sacks and
 * the yards they cost) or "18/27". Splitting on "-" used to turn negative yards into 0.
 */
export const num = (v: string | undefined): number => {
  const m = String(v ?? "")
    .trim()
    .match(/^-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : 0;
};

const athleteId = (ref?: string) => ref?.match(/athletes\/(\d+)/)?.[1];
const teamId = (ref?: string) => ref?.match(/teams\/(\d+)/)?.[1];

// ---------- Points ----------

const round2 = (n: number) => Math.round(n * 100) / 100;

function tier(value: number, tiers: { max: number | null; points: number }[]): number {
  return (tiers.find((t) => t.max === null || value <= t.max) ?? tiers[tiers.length - 1]).points;
}

function missedFgPoints(yards: number): number {
  const t = rules.kicker.fieldGoalMissed.find((b) => b.maxYards === null || yards <= b.maxYards);
  return t?.points ?? 0;
}

export function playerPoints(s: PlayerStats): number {
  const o = rules.offense;
  const k = rules.kicker;
  return round2(
    s.passYds / o.passingYardsPerPoint +
      s.passTD * o.passingTouchdown +
      s.int * o.interception +
      s.rushYds / o.rushingYardsPerPoint +
      s.rushTD * o.rushingTouchdown +
      s.recYds / o.receivingYardsPerPoint +
      s.recTD * o.receivingTouchdown +
      s.rush1D * o.rushingFirstDown +
      s.rec1D * o.receivingFirstDown +
      s.retYds / o.returnYardsPerPoint +
      s.retTD * o.returnTouchdown +
      s.twoPt * o.twoPointConversion +
      s.fumLost * o.fumbleLost +
      s.fgYds / k.fieldGoalYardsPerPoint +
      s.fgMissed.reduce((sum, yds) => sum + missedFgPoints(yds), 0) +
      s.patMade * k.pointAfterMade +
      s.patMissed * k.pointAfterMissed,
  );
}

export function defensePoints(d: DefenseStats): number {
  const r = rules.defense;
  return round2(
    d.sacks * r.sack +
      d.int * r.interception +
      d.fumRec * r.fumbleRecovery +
      d.td * r.touchdown +
      d.safeties * r.safety +
      d.blocks * r.blockedKick +
      d.retTD * r.kickoffOrPuntReturnTouchdown +
      d.fourthDownStops * r.fourthDownStop +
      d.tfl * r.tackleForLoss +
      d.threeAndOuts * r.threeAndOutForced +
      (d.xpReturns ?? 0) * r.extraPointReturned +
      tier(d.pointsAllowed, r.pointsAllowed) +
      tier(d.yardsAllowed, r.yardsAllowed),
  );
}

// ---------- Stat lines (for display and debugging) ----------

function playerLine(s: PlayerStats): string {
  const parts: [number, string][] = [
    [s.passYds, "Pass Yds"],
    [s.passTD, "Pass TD"],
    [s.int, "Int"],
    [s.rushYds, "Rush Yds"],
    [s.rushTD, "Rush TD"],
    [s.rush1D, "Rush 1st Downs"],
    [s.recYds, "Rec Yds"],
    [s.recTD, "Rec TD"],
    [s.rec1D, "Rec 1st Downs"],
    [s.retYds, "Ret Yds"],
    [s.retTD, "Ret TD"],
    [s.twoPt, "2-PT"],
    [s.fumLost, "Fum Lost"],
    [s.fgYds, "FG Yds"],
    [s.fgMissed.length, "FG Missed"],
    [s.patMade, "PAT Made"],
    [s.patMissed, "PAT Miss"],
  ];
  return parts
    .filter(([v]) => v !== 0)
    .map(([v, label]) => `${v} ${label}`)
    .join(", ");
}

function defenseLine(d: DefenseStats): string {
  const parts: [number, string][] = [
    [d.sacks, "Sack"],
    [d.int, "Int"],
    [d.fumRec, "Fum Rec"],
    [d.td, "TD"],
    [d.safeties, "Safe"],
    [d.blocks, "Blk Kick"],
    [d.retTD, "Ret TD"],
    [d.fourthDownStops, "4 Dwn Stops"],
    [d.tfl, "TFL"],
    [d.threeAndOuts, "3 and Outs"],
    [d.xpReturns ?? 0, "XP Ret"],
  ];
  const counts = parts.filter(([v]) => v !== 0).map(([v, label]) => `${v} ${label}`);
  return [...counts, `${d.pointsAllowed} Pts Allow`, `${d.yardsAllowed} Yds Allow`].join(", ");
}

type BoxPart = "pass" | "rush" | "rec" | "kick" | "fum";
const BOX_ORDER: BoxPart[] = ["pass", "rush", "rec", "kick", "fum"];

/** "4 tgt, 3 rec, 56 yds, 1 TD": leading text, then counts; `optional` ones only when not 0. */
function joinBox(lead: string[], ...parts: [number, string, boolean?][]): string {
  return [
    ...lead,
    ...parts.filter(([n, , optional]) => !optional || n !== 0).map(([n, label]) => `${n} ${label}`),
  ].join(", ");
}

// ---------- Reading a game ----------

/**
 * A play's text as finally ruled. A play overturned on review (a challenge or a booth review) reads
 * "...for 9 yards. Buffalo challenged..., and the play was REVERSED. ...for 10 yards": only the part
 * after the review counts (Josh Allen's challenged 3rd-and-10 scramble, Week 15, was a first down).
 * ESPN's play type and yardage already follow the final ruling; its text keeps both.
 */
export const afterReview = (text: string) => text.split(/REVERSED\./i).at(-1)!;

/** Yards the ball carrier gained on the play itself, before any fumble, return or penalty. */
function gainOnPlay(play: CorePlay): number {
  const text = afterReview(play.text ?? "");
  if (/for no gain/i.test(text.split(/FUMBLES|PENALTY/i)[0])) return 0;
  const m = text.match(/for (-?\d+) yards?/i);
  const gain = m ? Number(m[1]) : (play.statYardage ?? 0);
  // A catch pitched back on laterals: the first down goes to the receiver when the whole play
  // reaches the line to gain (Amon-Ra St. Brown's 9-yard catch on a 26-yard lateral play, Week 12).
  if (/Lateral to/i.test(text) && !/FUMBLES/i.test(text)) return Math.max(gain, play.statYardage ?? 0);
  return gain;
}

/**
 * A run or catch past the line to gain that a penalty on the same play took back (offensive holding
 * enforced behind the sticks: Javonte Williams, Week 11). With an accepted penalty, the first down
 * counts only if ESPN has the same team starting its next snap on 1st down. (A fumble on the play is
 * left to lostFumble.)
 */
function lostToPenalty(play: CorePlay, text: string): boolean {
  if (!/PENALTY on/i.test(text) || /FUMBLES/i.test(text)) return false;
  const penalties = text.split(/PENALTY on/i).slice(1);
  if (penalties.every((p) => /declined|offsetting|enforced between downs/i.test(p))) return false;
  const end = play.end;
  if (!end?.down || !end.team?.$ref || end.team.$ref !== play.start?.team?.$ref) return false;
  return end.down !== 1;
}

/**
 * The ball carrier's fumble that the defense ended up with: recovered by them, or out of the end zone
 * for a touchback. Like Yahoo, a first down on that play doesn't count (DJ Moore's 12-yard catch on
 * 2nd-and-1 that Patrick Surtain II took away, Week 16). One his own team recovers still counts.
 */
function lostFumble(type: string, text: string, defense: string | undefined): boolean {
  if (/Fumble Recovery \(Opponent\)/i.test(type)) return true;
  const last = text
    .split(/FUMBLES/i)
    .slice(1)
    .at(-1);
  if (last === undefined) return false;
  if (/Touchback/i.test(last) && !/RECOVERED by/i.test(last)) return true;
  const by = /RECOVERED by ([A-Z]{2,3})-/i.exec(last)?.[1];
  return !!by && !!defense && by.toUpperCase() === defense.toUpperCase();
}

const RUSH_TYPES = /^(Rush|Rushing Touchdown)$/;
const CATCH_TYPES = /^(Pass Reception|Passing Touchdown)$/;
const FUMBLE_TYPES = /^Fumble Recovery/;
// Points scored by a team's defense or special teams, not its offense.
const NON_OFFENSIVE_SCORE =
  /(Interception Return|Fumble Return|Blocked .*Touchdown|Kickoff Return|Punt Return|Missed Field Goal Return|Safety)/i;

export interface GameResult {
  players: LiveEntry[];
  defenses: LiveEntry[];
  /** How much of the game ESPN's answer held. */
  shape: GameShape;
}

/**
 * The parts of the box score that, once a team has them, it has for good. Kicking is left out: a lone
 * kick can be wiped out by a penalty, and a kicker who goes missing keeps his points anyway (keepLast).
 */
const LASTING_PARTS = new Set(["passing", "rushing", "receiving", "defensive"]);

function shapeOf(summary: EspnSummary, plays: CorePlay[]): GameShape {
  const shape: GameShape = {
    teams: 0,
    plays: plays.length,
    drives: summary.drives?.previous?.length ?? 0,
    rows: 0,
    touches: 0,
    score: 0,
    parts: [],
  };
  for (const t of summary.boxscore.teams ?? []) if (t.statistics.some((s) => s.name === "totalYards")) shape.teams++;
  for (const c of summary.header.competitions[0]?.competitors ?? []) shape.score += num(c.score);
  for (const t of summary.boxscore.players ?? []) {
    for (const cat of t.statistics) {
      shape.rows += cat.athletes.length;
      if (cat.athletes.length && LASTING_PARTS.has(cat.name)) shape.parts.push(`${t.team.abbreviation} ${cat.name}`);
      for (const key of [
        "completions/passingAttempts",
        "rushingAttempts",
        "receptions",
        "fieldGoalsMade/fieldGoalAttempts",
      ]) {
        const i = cat.keys.indexOf(key);
        if (i >= 0)
          for (const a of cat.athletes)
            shape.touches += num(
              String(a.stats[i] ?? "")
                .split("/")
                .at(-1),
            );
      }
    }
  }
  return shape;
}

export function scoreGame(summary: EspnSummary, plays: CorePlay[]): GameResult {
  const competitors = summary.header.competitions[0]?.competitors ?? [];
  const byId = new Map(competitors.map((c) => [c.team.id, c]));
  const abbrById = new Map(competitors.map((c) => [c.team.id, c.team.abbreviation]));
  const opponentId = (id: string) => competitors.find((c) => c.team.id !== id)?.team.id ?? "";

  // ----- Players: box score -----
  const stats = new Map<string, PlayerStats>();
  const info = new Map<string, { name: string; team: string }>();
  const tfl = new Map<string, number>(); // by team id
  const returnTDs = new Map<string, number>(); // by team id
  // Defensive TDs by athlete, then by team. ESPN's team total also counts kick and punt
  // return TDs (sometimes twice), and those already score as return TDs.
  const defTDs = new Map<string, { team: string; def: number; ret: number }>();
  const defTD = (id: string, team: string) => {
    let d = defTDs.get(id);
    if (!d) defTDs.set(id, (d = { team, def: 0, ret: 0 }));
    return d;
  };
  // The box score in words, for a glance at a player's day: "4 tgt, 3 rec, 56 yds, 1 TD".
  const box = new Map<string, Partial<Record<BoxPart, string>>>();
  const boxPart = (id: string, part: BoxPart, text: string) => box.set(id, { ...box.get(id), [part]: text });

  const get = (id: string) => {
    let s = stats.get(id);
    if (!s) stats.set(id, (s = emptyPlayer()));
    return s;
  };

  for (const team of summary.boxscore.players ?? []) {
    for (const cat of team.statistics) {
      for (const a of cat.athletes) {
        const v = Object.fromEntries(cat.keys.map((k, i) => [k, a.stats[i]]));
        const id = a.athlete.id;
        info.set(id, { name: a.athlete.displayName, team: team.team.abbreviation });
        switch (cat.name) {
          case "passing": {
            boxPart(
              id,
              "pass",
              joinBox(
                [String(v["completions/passingAttempts"] ?? "0/0")],
                [num(v.passingYards), "yds"],
                [num(v.passingTouchdowns), "TD", true],
                [num(v.interceptions), "INT", true],
              ),
            );
            const s = get(id);
            s.passYds += num(v.passingYards);
            s.passTD += num(v.passingTouchdowns);
            s.int += num(v.interceptions);
            break;
          }
          case "rushing": {
            boxPart(
              id,
              "rush",
              joinBox(
                [],
                [num(v.rushingAttempts), "car"],
                [num(v.rushingYards), "yds"],
                [num(v.rushingTouchdowns), "TD", true],
              ),
            );
            const s = get(id);
            s.rushYds += num(v.rushingYards);
            s.rushTD += num(v.rushingTouchdowns);
            break;
          }
          case "receiving": {
            boxPart(
              id,
              "rec",
              joinBox(
                [],
                [num(v.receivingTargets), "tgt"],
                [num(v.receptions), "rec"],
                [num(v.receivingYards), "yds"],
                [num(v.receivingTouchdowns), "TD", true],
              ),
            );
            const s = get(id);
            s.recYds += num(v.receivingYards);
            s.recTD += num(v.receivingTouchdowns);
            break;
          }
          case "fumbles":
            if (num(v.fumblesLost)) boxPart(id, "fum", `${num(v.fumblesLost)} fum lost`);
            get(id).fumLost += num(v.fumblesLost);
            break;
          case "kickReturns":
          case "puntReturns": {
            const s = get(id);
            const prefix = cat.name === "kickReturns" ? "kickReturn" : "puntReturn";
            s.retYds += num(v[`${prefix}Yards`]);
            const td = num(v[`${prefix}Touchdowns`]);
            s.retTD += td;
            defTD(id, team.team.id).ret += td;
            returnTDs.set(team.team.id, (returnTDs.get(team.team.id) ?? 0) + td);
            break;
          }
          case "kicking": {
            boxPart(
              id,
              "kick",
              `FG ${v["fieldGoalsMade/fieldGoalAttempts"] ?? "0/0"}, XP ${v["extraPointsMade/extraPointAttempts"] ?? "0/0"}`,
            );
            const s = get(id);
            const [made, att] = String(v["extraPointsMade/extraPointAttempts"] ?? "0/0")
              .split("/")
              .map(Number);
            s.patMade += made || 0;
            s.patMissed += Math.max(0, (att || 0) - (made || 0));
            break;
          }
          case "defensive":
            tfl.set(team.team.id, (tfl.get(team.team.id) ?? 0) + num(v.tacklesForLoss));
            defTD(id, team.team.id).def += num(v.defensiveTouchdowns);
            break;
        }
      }
    }
  }

  const defenseTDs = new Map<string, number>(); // by team id
  for (const d of defTDs.values()) {
    const n = Math.max(0, d.def - d.ret);
    if (n) defenseTDs.set(d.team, (defenseTDs.get(d.team) ?? 0) + n);
  }

  // ----- Players and defenses: play by play -----
  const safeties = new Map<string, number>(); // by defending team id
  const blocks = new Map<string, number>(); // by blocking team id
  const nonOffensivePoints = new Map<string, number>(); // by scoring team id
  const xpReturns = new Map<string, number>(); // by scoring team id
  // Fumbles that went out of the end zone for a touchback: the offense lost the ball, but
  // nobody recovered it, so the defense gets no fumble recovery.
  const touchbackFumbles = new Map<string, number>(); // by defending team id
  // The long ones the notifications call out (LiveEntry.long): touchdowns and made field goals of
  // LONG_YARDS or more, by athlete id, and pick-sixes, by the intercepting team's id.
  const longTDs = new Map<string, number[]>();
  const longFGs = new Map<string, number[]>();
  const pickSixes = new Map<string, number>();
  const addLong = (to: Map<string, number[]>, id: string, yards: number) => to.set(id, [...(to.get(id) ?? []), yards]);
  const home = competitors.find((c) => c.homeAway === "home")?.team.id ?? "";
  const away = competitors.find((c) => c.homeAway === "away")?.team.id ?? "";
  let lastHome = 0;
  let lastAway = 0;

  for (const play of plays) {
    const type = play.type?.text ?? "";
    const text = afterReview(play.text ?? "");
    const who = (role: string) =>
      (play.participants ?? [])
        .filter((p) => p.type === role)
        .map((p) => athleteId(p.athlete?.$ref))
        .filter((id): id is string => !!id);
    const offense = teamId(play.start?.team?.$ref) ?? "";
    const defense = offense ? opponentId(offense) : "";

    // Points from each scoring play, to leave defensive/special teams scores out of points allowed.
    if (typeof play.homeScore === "number" && typeof play.awayScore === "number") {
      const homeGain = play.homeScore - lastHome;
      const awayGain = play.awayScore - lastAway;
      if (play.scoringPlay && NON_OFFENSIVE_SCORE.test(type)) {
        if (homeGain > 0) nonOffensivePoints.set(home, (nonOffensivePoints.get(home) ?? 0) + homeGain);
        if (awayGain > 0) nonOffensivePoints.set(away, (nonOffensivePoints.get(away) ?? 0) + awayGain);
      }
      // A blocked extra point returned for 2: inside the touchdown play's text, or its own
      // "Defensive 2pt Conversion" play. The team whose score went up by exactly 2 gets it.
      if (/Defensive 2pt/i.test(type) || /DEFENSIVE TWO-POINT ATTEMPT[\s\S]*ATTEMPT SUCCEEDS/i.test(text)) {
        for (const [team, gain] of [
          [home, homeGain],
          [away, awayGain],
        ] as const) {
          if (gain !== 2) continue;
          xpReturns.set(team, (xpReturns.get(team) ?? 0) + 1);
          nonOffensivePoints.set(team, (nonOffensivePoints.get(team) ?? 0) + 2);
        }
      }
      lastHome = Math.max(lastHome, play.homeScore);
      lastAway = Math.max(lastAway, play.awayScore);
    }

    if (/NULLIFIED|No Play\./i.test(text)) continue;

    const lastFumble = text
      .split(/FUMBLES/i)
      .slice(1)
      .at(-1);
    if (defense && lastFumble !== undefined && /Touchback/i.test(lastFumble) && !/RECOVERED by/i.test(lastFumble)) {
      touchbackFumbles.set(defense, (touchbackFumbles.get(defense) ?? 0) + 1);
    }

    // First downs: the carry or catch gained the yards needed, or scored, and his team kept the ball.
    // One he fumbles away doesn't count, as on Yahoo (Omarion Hampton's 4-yard 3rd-and-2, Week 15).
    const down = play.start?.down ?? 0;
    if (down > 0 && (RUSH_TYPES.test(type) || CATCH_TYPES.test(type) || FUMBLE_TYPES.test(type))) {
      // A score: ESPN's touchdown play types, and a carry or catch he fumbled into the end zone and his
      // own team recovered for the touchdown, which ESPN files as a fumble recovery (Jonathan Taylor's
      // 8-yard run on 1st-and-goal, Week 16).
      const isTD =
        /Touchdown/.test(type) ||
        (/Fumble Recovery \(Own\)/i.test(type) && !!play.scoringPlay && /TOUCHDOWN/.test(text));
      const firstDown =
        (isTD || gainOnPlay(play) >= (play.start?.distance ?? Infinity)) &&
        !lostToPenalty(play, text) &&
        !lostFumble(type, text, abbrById.get(defense));
      if (firstDown) {
        const rushers = who("rusher");
        const receivers = who("receiver");
        if (RUSH_TYPES.test(type) || (FUMBLE_TYPES.test(type) && rushers.length))
          rushers.forEach((id) => get(id).rush1D++);
        else receivers.forEach((id) => get(id).rec1D++);
      }
    }

    // 2-point conversions: the passer and the scorer each get credit.
    if (/two-point/i.test(text) && (/ATTEMPT SUCCEEDS/i.test(text) || /Two-Point \w+ Conversion\)/i.test(text))) {
      new Set([...who("patPasser"), ...who("patScorer")]).forEach((id) => get(id).twoPt++);
    }

    // Field goals: made ones by distance; missed and blocked ones count as misses.
    if (/Field Goal/i.test(type)) {
      const kicker = who("kicker")[0];
      if (kicker) {
        const yards = Number(text.match(/(\d+)[ -]yard field goal/i)?.[1]) || (play.start?.yardsToEndzone ?? 0) + 17;
        if (type === "Field Goal Good") get(kicker).fgYds += yards;
        else get(kicker).fgMissed.push(yards);
        if (type === "Field Goal Good" && yards >= LONG_YARDS) addLong(longFGs, kicker, yards);
      }
    }

    // A long touchdown: the passer's and the scorer's. A pick-six: the defense's.
    if (play.scoringPlay && /^(Passing|Rushing) Touchdown$/.test(type)) {
      const yards = play.statYardage ?? gainOnPlay(play);
      if (yards >= LONG_YARDS)
        new Set([...who("passer"), ...who("rusher"), ...who("receiver")]).forEach((id) => addLong(longTDs, id, yards));
    }
    if (defense && play.scoringPlay && /^Interception Return Touchdown$/i.test(type))
      pickSixes.set(defense, (pickSixes.get(defense) ?? 0) + 1);

    if (defense && /Safety/i.test(type)) safeties.set(defense, (safeties.get(defense) ?? 0) + 1);
    if (defense && (/^Blocked/i.test(type) || /extra point is blocked/i.test(text))) {
      blocks.set(defense, (blocks.get(defense) ?? 0) + 1);
    }
  }

  // ----- Defenses: team stats and drives -----
  const teamStats = new Map(
    summary.boxscore.teams.map((t) => [
      t.team.id,
      Object.fromEntries(t.statistics.map((s) => [s.name, s.displayValue])),
    ]),
  );
  // Three-and-outs: drives of 3 or fewer plays that end in a punt (what matches Yahoo).
  const threeAndOuts = new Map<string, number>(); // by offense abbreviation
  for (const drive of summary.drives?.previous ?? []) {
    const plays = drive.offensivePlays ?? 0;
    const team = drive.team?.abbreviation;
    if (team && plays > 0 && plays <= 3 && /PUNT/i.test(drive.result ?? "")) {
      threeAndOuts.set(team, (threeAndOuts.get(team) ?? 0) + 1);
    }
  }

  const defenses: LiveEntry[] = competitors.map((c) => {
    const id = c.team.id;
    const opp = opponentId(id);
    const theirs = teamStats.get(opp) ?? {};
    const oppAbbr = abbrById.get(opp) ?? "";
    const [fourthMade, fourthAtt] = String(theirs.fourthDownEff ?? "0-0")
      .split("-")
      .map(Number);
    const d: DefenseStats = {
      sacks: num(theirs.sacksYardsLost),
      int: num(theirs.interceptions),
      fumRec: Math.max(0, num(theirs.fumblesLost) - (touchbackFumbles.get(id) ?? 0)),
      td: defenseTDs.get(id) ?? 0,
      safeties: safeties.get(id) ?? 0,
      blocks: blocks.get(id) ?? 0,
      retTD: returnTDs.get(id) ?? 0,
      pointsAllowed: Math.max(0, num(byId.get(opp)?.score) - (nonOffensivePoints.get(opp) ?? 0)),
      yardsAllowed: num(theirs.totalYards),
      fourthDownStops: Math.max(0, (fourthAtt || 0) - (fourthMade || 0)),
      tfl: tfl.get(id) ?? 0,
      threeAndOuts: threeAndOuts.get(oppAbbr) ?? 0,
      xpReturns: xpReturns.get(id) ?? 0,
    };
    const pick6 = pickSixes.get(id);
    return {
      name: c.team.abbreviation,
      team: yahooTeam(c.team.abbreviation),
      points: defensePoints(d),
      line: defenseLine(d),
      ...(pick6 ? { long: { pick6 } } : {}),
    };
  });

  const players: LiveEntry[] = [];
  for (const [id, s] of stats) {
    const who = info.get(id);
    if (!who) continue; // only in the play-by-play (e.g. a long snapper)
    const b = box.get(id);
    const glance = b
      ? BOX_ORDER.map((k) => b[k])
          .filter(Boolean)
          .join(" · ")
      : "";
    players.push({
      name: who.name,
      team: yahooTeam(who.team),
      points: playerPoints(s),
      line: playerLine(s),
      ...(glance ? { box: glance } : {}),
      ...(longTDs.has(id) || longFGs.has(id)
        ? {
            long: {
              ...(longTDs.has(id) ? { td: longTDs.get(id) } : {}),
              ...(longFGs.has(id) ? { fg: longFGs.get(id) } : {}),
            },
          }
        : {}),
    });
  }

  return { players, defenses, shape: shapeOf(summary, plays) };
}
