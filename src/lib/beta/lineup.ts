import { STARTER_SLOTS } from "./types";

// The best lineup a roster can field for a week from projections, filling the starting spots it's given: the
// league's (QB, 2 RB, 2 WR, TE, one W/R/T flex, K and DEF) unless told otherwise. Second Season passes its
// own (rulesOf(state).starterSlots).

export interface Projected {
  pos: string;
  proj: number;
}

const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);

/** How many of each spot there are. */
const countOf = (slots: readonly string[]): Record<string, number> =>
  slots.reduce<Record<string, number>>((n, s) => ({ ...n, [s]: (n[s] ?? 0) + 1 }), {});

/** Its projected points. */
export function bestLineup(players: Projected[], slots: readonly string[] = STARTER_SLOTS): number {
  const { RB = 0, WR = 0 } = countOf(slots);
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
  const core = (qb[0] ?? 0) + sum(rb.slice(0, RB)) + sum(wr.slice(0, WR)) + (te[0] ?? 0) + (k[0] ?? 0) + (def[0] ?? 0);
  const flex = Math.max(0, ...rb.slice(RB), ...wr.slice(WR), ...te.slice(1));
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

/** The order spots are filled in: the flex last. */
const flexLast = (slots: readonly string[]) => [
  ...slots.filter((s) => s !== "W/R/T"),
  ...slots.filter((s) => s === "W/R/T"),
];
const FITS: Record<string, readonly string[]> = {
  QB: ["QB"],
  RB: ["RB"],
  WR: ["WR"],
  TE: ["TE"],
  K: ["K"],
  DEF: ["DEF"],
  "W/R/T": ["RB", "WR", "TE"],
};
const isStarterSlot = (slot: string) => slot !== "BN" && slot !== "IR";

/**
 * The lineup with the most projected points: each starting spot gets the best healthy player who
 * fits it, the flex last (from the running backs, receivers and tight ends left over). Players whose
 * game has started stay where they are, IR stays as it is, and nobody on a bye or listed as Out is
 * started. A spot nobody healthy can fill is left empty. Returns each player's slot by id.
 */
export function optimalLineup(
  players: LineupPlayer[],
  slots: readonly string[] = STARTER_SLOTS,
): Record<string, string> {
  const starting = flexLast(slots);
  const out: Record<string, string> = {};
  const open = countOf(slots);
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
    // RB and WR can come up twice; open[] counts what's left of each.
    const pick = free.find((p) => !taken.has(p.id) && !p.unusable && FITS[slot].includes(p.pos));
    if (!pick) continue;
    taken.add(pick.id);
    out[pick.id] = slot;
    open[slot] -= 1;
  }
  for (const p of free) if (!taken.has(p.id)) out[p.id] = "BN";
  return keepSpots(free, out, open, starting) ?? out;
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
): Record<string, string> | null {
  const starters = free.filter((p) => isStarterSlot(picked[p.id]));
  // Spots open to the free players: what the locked players didn't take, before any were filled.
  const open: Record<string, number> = { ...leftOpen };
  for (const p of starters) open[picked[p.id]] += 1;
  const out = { ...picked };
  const placed = new Set<string>();
  for (const p of starters) {
    if (isStarterSlot(p.slot) && open[p.slot] > 0 && FITS[p.slot].includes(p.pos)) {
      out[p.id] = p.slot;
      open[p.slot] -= 1;
      placed.add(p.id);
    }
  }
  for (const slot of starting) {
    while (open[slot] > 0) {
      const p = starters.find((x) => !placed.has(x.id) && FITS[slot].includes(x.pos));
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
export function lineupProblems(
  players: (LineupPlayer & { bye: boolean })[],
  slots: readonly string[] = STARTER_SLOTS,
): LineupProblem[] {
  const out: LineupProblem[] = [];
  const counts: Record<string, number> = {};
  for (const p of players) if (isStarterSlot(p.slot)) counts[p.slot] = (counts[p.slot] ?? 0) + 1;
  for (const [slot, n] of Object.entries(countOf(slots)))
    for (let i = counts[slot] ?? 0; i < n; i++) out.push({ kind: "empty", slot });
  for (const p of players) {
    if (!isStarterSlot(p.slot) || p.locked) continue;
    if (p.bye) out.push({ kind: "bye", slot: p.slot, name: p.name });
    else if (p.unusable) out.push({ kind: "out", slot: p.slot, name: p.name });
  }
  return out;
}
