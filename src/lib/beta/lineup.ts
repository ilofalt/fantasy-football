// The best lineup a roster can field for a week from projections, filling the league's slots:
// QB, 2 RB, 2 WR, TE, one W/R/T flex, K and DEF. Used by the trade analyzer.

export interface Projected {
  pos: string;
  proj: number;
}

const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);

export function bestLineup(players: Projected[]): number {
  const by = (pos: string) => players.filter((p) => p.pos === pos).map((p) => p.proj).sort((a, b) => b - a);
  const qb = by("QB"), rb = by("RB"), wr = by("WR"), te = by("TE"), k = by("K"), def = by("DEF");
  const core = (qb[0] ?? 0) + sum(rb.slice(0, 2)) + sum(wr.slice(0, 2)) + (te[0] ?? 0) + (k[0] ?? 0) + (def[0] ?? 0);
  const flex = Math.max(0, ...rb.slice(2), ...wr.slice(2), ...te.slice(1));
  return Math.round((core + flex) * 100) / 100;
}
