// The best lineup a roster can field for a week from projections, filling the league's slots:
// QB, 2 RB, 2 WR, TE, one W/R/T flex, K and DEF. Used by the trade analyzer.

export interface Projected {
  pos: string;
  proj: number;
}

const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);

/** `superflex`: Second Season's lineup, where the quarterback's spot takes anyone. */
export function bestLineup(players: Projected[], superflex = false): number {
  const by = (pos: string) =>
    players
      .filter((p) => p.pos === pos)
      .map((p) => p.proj)
      .sort((a, b) => b - a);
  const qb = by("QB"),
    rb = by("RB"),
    wr = by("WR"),
    te = by("TE"),
    k = by("K"),
    def = by("DEF");
  if (superflex) {
    // Position spots first, then the best player left at FLEX, then the best of everyone still left.
    const rest = [...rb.slice(2), ...wr.slice(2), ...te.slice(1)].sort((a, b) => b - a);
    const last = Math.max(0, qb[0] ?? 0, rest[1] ?? 0);
    return (
      Math.round((sum(rb.slice(0, 2)) + sum(wr.slice(0, 2)) + (te[0] ?? 0) + Math.max(0, rest[0] ?? 0) + last) * 100) /
      100
    );
  }
  const core = (qb[0] ?? 0) + sum(rb.slice(0, 2)) + sum(wr.slice(0, 2)) + (te[0] ?? 0) + (k[0] ?? 0) + (def[0] ?? 0);
  const flex = Math.max(0, ...rb.slice(2), ...wr.slice(2), ...te.slice(1));
  return Math.round((core + flex) * 100) / 100;
}

// --- My Team: the best projected lineup, and what's wrong with the one set now ------------------

/** One player on the roster, as the optimizer sees him. */
export interface LineupPlayer {
  id: string;
  name: string;
  pos: string;
  /** His slot now. */
  slot: string;
  /** This week's projection (null when there isn't one). */
  proj: number | null;
  /** His game has started: he stays where he is. */
  locked: boolean;
  /** On a bye this week, or listed as Out: he won't score, so he's never started. */
  unusable: boolean;
}

const STARTING = ["QB", "RB", "RB", "WR", "WR", "TE", "K", "DEF", "W/R/T"] as const;
const FITS: Record<string, readonly string[]> = {
  QB: ["QB"],
  RB: ["RB"],
  WR: ["WR"],
  TE: ["TE"],
  K: ["K"],
  DEF: ["DEF"],
  "W/R/T": ["RB", "WR", "TE"],
};
/** Second Season: no kicker or defense, and the "QB" spot is a superflex, filled last from everyone left. */
const SF_STARTING = ["RB", "RB", "WR", "WR", "TE", "W/R/T", "QB"] as const;
const SF_FITS: Record<string, readonly string[]> = { ...FITS, QB: ["QB", "RB", "WR", "TE"] };
const isStarterSlot = (slot: string) => slot !== "BN" && slot !== "IR";

/**
 * The lineup with the most projected points: each starting spot gets the best healthy player who
 * fits it, the flex last (from the running backs, receivers and tight ends left over). Players whose
 * game has started stay where they are, IR stays as it is, and nobody on a bye or listed as Out is
 * started. A spot nobody healthy can fill is left empty. Returns each player's slot by id. `superflex` is
 * Second Season's lineup.
 */
export function optimalLineup(players: LineupPlayer[], superflex = false): Record<string, string> {
  const starting: readonly string[] = superflex ? SF_STARTING : STARTING;
  const fits = superflex ? SF_FITS : FITS;
  const out: Record<string, string> = {};
  const open: Record<string, number> = { QB: 1, RB: 2, WR: 2, TE: 1, "W/R/T": 1, K: 1, DEF: 1 };
  const free: LineupPlayer[] = [];
  for (const p of players) {
    if (p.slot === "IR" || p.locked) {
      out[p.id] = p.slot;
      if (p.locked && isStarterSlot(p.slot)) open[p.slot] -= 1;
    } else free.push(p);
  }
  // Highest projection first; on a tie, whoever is starting now keeps the spot.
  const value = (p: LineupPlayer) => p.proj ?? 0;
  free.sort(
    (a, b) =>
      value(b) - value(a) ||
      Number(isStarterSlot(b.slot)) - Number(isStarterSlot(a.slot)) ||
      a.name.localeCompare(b.name),
  );
  const taken = new Set<string>();
  for (const slot of starting) {
    if (open[slot] <= 0) continue;
    // RB and WR come up twice in STARTING; open[] counts what's left of each.
    const pick = free.find((p) => !taken.has(p.id) && !p.unusable && fits[slot].includes(p.pos));
    if (!pick) continue;
    taken.add(pick.id);
    out[pick.id] = slot;
    open[slot] -= 1;
  }
  for (const p of free) if (!taken.has(p.id)) out[p.id] = "BN";
  return keepSpots(free, out, open, starting, fits) ?? out;
}

/**
 * The same starters, moved as little as possible: whoever is already starting keeps his spot, and
 * the rest fill what's left (position spots first, the flex last). Picking the best players can
 * shuffle two starters between RB and FLEX for nothing; this undoes that. Null if it can't place
 * everyone (then the first arrangement stands).
 */
function keepSpots(
  free: LineupPlayer[],
  picked: Record<string, string>,
  leftOpen: Record<string, number>,
  starting: readonly string[],
  fits: Record<string, readonly string[]>,
): Record<string, string> | null {
  const starters = free.filter((p) => isStarterSlot(picked[p.id]));
  // Spots open to the free players: what the locked players didn't take, before any were filled.
  const open: Record<string, number> = { ...leftOpen };
  for (const p of starters) open[picked[p.id]] += 1;
  const out = { ...picked };
  const placed = new Set<string>();
  for (const p of starters) {
    if (isStarterSlot(p.slot) && open[p.slot] > 0 && fits[p.slot].includes(p.pos)) {
      out[p.id] = p.slot;
      open[p.slot] -= 1;
      placed.add(p.id);
    }
  }
  for (const slot of starting) {
    while (open[slot] > 0) {
      const p = starters.find((x) => !placed.has(x.id) && fits[slot].includes(x.pos));
      if (!p) break;
      out[p.id] = slot;
      open[slot] -= 1;
      placed.add(p.id);
    }
  }
  return placed.size === starters.length ? out : null;
}

/** Something wrong with a lineup: an empty starting spot, or a starter on a bye or listed as Out. */
export interface LineupProblem {
  kind: "empty" | "bye" | "out";
  slot: string;
  /** The player in the spot (none for an empty one). */
  name?: string;
}

/**
 * Every problem with the lineup as set: starting spots left empty, and starters who won't play
 * (on a bye or listed as Out). Players whose game has started can't be moved, so they don't count.
 */
export function lineupProblems(players: (LineupPlayer & { bye: boolean })[]): LineupProblem[] {
  const out: LineupProblem[] = [];
  const counts: Record<string, number> = {};
  for (const p of players) if (isStarterSlot(p.slot)) counts[p.slot] = (counts[p.slot] ?? 0) + 1;
  const need: Record<string, number> = { QB: 1, RB: 2, WR: 2, TE: 1, "W/R/T": 1, K: 1, DEF: 1 };
  for (const [slot, n] of Object.entries(need))
    for (let i = counts[slot] ?? 0; i < n; i++) out.push({ kind: "empty", slot });
  for (const p of players) {
    if (!isStarterSlot(p.slot) || p.locked) continue;
    if (p.bye) out.push({ kind: "bye", slot: p.slot, name: p.name });
    else if (p.unusable) out.push({ kind: "out", slot: p.slot, name: p.name });
  }
  return out;
}
