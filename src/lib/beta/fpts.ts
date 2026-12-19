import rules from "../../../rules/scoring.json";

// Fantasy points from ESPN's stat names (season totals or one game's line), with the league's
// scoring (rules/scoring.json, the same file live scoring reads).
//
// Season totals from ESPN include first downs, so those come out right. ESPN's game logs don't
// have first downs, 2-point conversions or return yards, so points worked out from a game log
// alone run a little low; `complete` says whether those stats were there.

export type StatLine = Record<string, number>;

const o = rules.offense;
const k = rules.kicker;

/** Midpoints of ESPN's field goal ranges, for when only made-by-range counts are known. */
const FG_RANGES: [string, number][] = [
  ["1_19", 18],
  ["20_29", 25],
  ["30_39", 35],
  ["40_49", 45],
  ["50", 53],
];

const missedFg = (yards: number) => (k.fieldGoalMissed.find((b) => b.maxYards === null || yards <= b.maxYards) ?? k.fieldGoalMissed[0]).points;

export function fantasyPoints(s: StatLine): { points: number; complete: boolean } {
  const v = (name: string) => s[name] ?? 0;
  const fumLost = s.fumblesLost ?? v("rushingFumblesLost") + v("receivingFumblesLost");
  let pts =
    v("passingYards") / o.passingYardsPerPoint +
    v("passingTouchdowns") * o.passingTouchdown +
    v("interceptions") * o.interception +
    v("rushingYards") / o.rushingYardsPerPoint +
    v("rushingTouchdowns") * o.rushingTouchdown +
    v("receivingYards") / o.receivingYardsPerPoint +
    v("receivingTouchdowns") * o.receivingTouchdown +
    v("rushingFirstDowns") * o.rushingFirstDown +
    v("receivingFirstDowns") * o.receivingFirstDown +
    (v("kickReturnYards") + v("puntReturnYards")) / o.returnYardsPerPoint +
    (v("kickReturnTouchdowns") + v("puntReturnTouchdowns")) * o.returnTouchdown +
    v("totalTwoPointConvs") * o.twoPointConversion +
    fumLost * o.fumbleLost;

  // Kickers: points per 10 yards of made field goals, -1 per miss, +/-1 per extra point.
  const made = v("fieldGoalsMade");
  let fgYards = s.fieldGoalsMadeYardsAverage !== undefined ? s.fieldGoalsMadeYardsAverage * made : 0;
  for (const [range, mid] of FG_RANGES) {
    const m = v(`fieldGoalsMade${range}`);
    const a = v(`fieldGoalAttempts${range}`);
    if (s.fieldGoalsMadeYardsAverage === undefined) fgYards += m * mid;
    for (let i = 0; i < a - m; i++) pts += missedFg(mid);
  }
  pts += fgYards / k.fieldGoalYardsPerPoint;
  pts += v("extraPointsMade") * k.pointAfterMade + (v("extraPointAttempts") - v("extraPointsMade")) * k.pointAfterMissed;

  const touchesBall = v("rushingAttempts") + v("receptions") > 0;
  const complete = !touchesBall || "rushingFirstDowns" in s || "receivingFirstDowns" in s;
  return { points: Math.round(pts * 100) / 100, complete };
}

/**
 * Reads one ESPN row into a stat line. ESPN pairs some stats in one column, like
 * "fieldGoalsMade-fieldGoalAttempts" with a value of "2-3".
 */
export function statLine(names: string[], values: string[]): StatLine {
  const out: StatLine = {};
  names.forEach((name, i) => {
    const raw = values[i];
    if (raw === undefined) return;
    const keys = name.split("-");
    const parts = keys.length > 1 ? String(raw).split(/[-/]/) : [String(raw)];
    keys.forEach((key, j) => {
      const n = Number(String(parts[j] ?? "").replace(/,/g, ""));
      if (Number.isFinite(n)) out[key] = n;
    });
  });
  return out;
}
