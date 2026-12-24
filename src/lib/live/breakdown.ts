import rules from "../../../rules/scoring.json";

// A game's stat line, one stat per row with the fantasy points it earned, for the popup on a player's
// points (src/components/beta/StatsPopover.tsx), like Yahoo's. It reads the short scoring line the live
// file and the weekly files already carry: "212 Pass Yds, 2 Pass TD, 1 Int" (ESPN's, src/lib/live/scoring.ts)
// or Yahoo's own ("Pts Allow 21-27", "FGM 50+"), and prices each part with the league's rules.

export interface StatRow {
  /** Spelled out, e.g. "Passing yards". */
  label: string;
  /** As the line has it: "212", or a range like "21-27". */
  value: string;
  /** The fantasy points it's worth; null when the line alone can't say (it's in another row's points). */
  points: number | null;
}

const o = rules.offense;
const k = rules.kicker;
const d = rules.defense;

function tier(value: number, tiers: { max: number | null; points: number }[]): number {
  return (tiers.find((t) => t.max === null || value <= t.max) ?? tiers[tiers.length - 1]).points;
}

// A missed field goal's points depend on its distance, which the line doesn't give; with every distance
// worth the same (as in this league) the count is enough.
const missed = k.fieldGoalMissed.every((t) => t.points === k.fieldGoalMissed[0].points)
  ? k.fieldGoalMissed[0].points
  : null;

type Price = (v: number) => number | null;
const per =
  (n: number): Price =>
  (v) =>
    v * n;
const every =
  (yards: number): Price =>
  (v) =>
    v / yards;

/** By the line's label: the spelled-out name and the points, for a player and for a team defense. */
const PLAYER: Record<string, [string, Price]> = {
  "Pass Yds": ["Passing yards", every(o.passingYardsPerPoint)],
  "Pass TD": ["Passing TDs", per(o.passingTouchdown)],
  Int: ["Interceptions thrown", per(o.interception)],
  "Rush Yds": ["Rushing yards", every(o.rushingYardsPerPoint)],
  "Rush TD": ["Rushing TDs", per(o.rushingTouchdown)],
  "Rush 1st Downs": ["Rushing first downs", per(o.rushingFirstDown)],
  "Rec Yds": ["Receiving yards", every(o.receivingYardsPerPoint)],
  "Rec TD": ["Receiving TDs", per(o.receivingTouchdown)],
  "Rec 1st Downs": ["Receiving first downs", per(o.receivingFirstDown)],
  "Ret Yds": ["Return yards", every(o.returnYardsPerPoint)],
  "Ret TD": ["Return TDs", per(o.returnTouchdown)],
  "2-PT": ["2-point conversions", per(o.twoPointConversion)],
  "Fum Lost": ["Fumbles lost", per(o.fumbleLost)],
  "FG Yds": ["Field goal yards", every(k.fieldGoalYardsPerPoint)],
  "FG Missed": ["Field goals missed", (v) => (missed === null ? null : v * missed)],
  "PAT Made": ["Extra points made", per(k.pointAfterMade)],
  "PAT Miss": ["Extra points missed", per(k.pointAfterMissed)],
};
const DEFENSE: Record<string, [string, Price]> = {
  Sack: ["Sacks", per(d.sack)],
  Int: ["Interceptions", per(d.interception)],
  "Fum Rec": ["Fumble recoveries", per(d.fumbleRecovery)],
  TD: ["Touchdowns", per(d.touchdown)],
  Safe: ["Safeties", per(d.safety)],
  "Blk Kick": ["Blocked kicks", per(d.blockedKick)],
  "Ret TD": ["Return TDs", per(d.kickoffOrPuntReturnTouchdown)],
  "4 Dwn Stops": ["4th-down stops", per(d.fourthDownStop)],
  TFL: ["Tackles for loss", per(d.tackleForLoss)],
  "3 and Outs": ["3-and-outs", per(d.threeAndOutForced)],
  "XP Ret": ["Extra points returned", per(d.extraPointReturned)],
  "Pts Allow": ["Points allowed", (v) => tier(v, d.pointsAllowed)],
  "Yds Allow": ["Yards allowed", (v) => tier(v, d.yardsAllowed)],
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The line's parts as rows, in its order. Empty for no line. */
export function breakdown(line: string | null | undefined, defense: boolean): StatRow[] {
  const table = defense ? DEFENSE : PLAYER;
  const rows: StatRow[] = [];
  for (const part of String(line ?? "").split(/,\s*/)) {
    const text = part.trim();
    if (!text) continue;
    // "212 Pass Yds": a count and its label.
    const counted = /^(-?\d+(?:\.\d+)?)\s+(.+)$/.exec(text);
    if (counted) {
      const [, value, name] = counted;
      // Yahoo's "1 FGM 40-49": field goals made at that distance. Their points are in the field goal yards.
      const fgm = /^FGM\s+(.+)$/.exec(name);
      if (fgm) {
        rows.push({ label: `Field goals made, ${fgm[1]} yds`, value, points: null });
        continue;
      }
      const known = table[name];
      const points = known ? known[1](Number(value)) : null;
      rows.push({ label: known?.[0] ?? name, value, points: points === null ? null : round2(points) });
      continue;
    }
    // Yahoo's ranges for a defense: "Pts Allow 21-27" or "Yds Allow 500+", priced by where the range starts.
    const ranged = /^(Pts Allow|Yds Allow)\s+(\d+)(?:-\d+|\+)?$/.exec(text);
    if (ranged && defense) {
      const [label, price] = DEFENSE[ranged[1]];
      rows.push({ label, value: text.slice(ranged[1].length).trim(), points: round2(price(Number(ranged[2]))!) });
      continue;
    }
    rows.push({ label: text, value: "", points: null });
  }
  return rows;
}
