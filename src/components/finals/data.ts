"use client";

import { useEffect, useState } from "react";
import { history } from "@/content/history";
import { headToHead } from "@/lib/history/stats";
import { useBeta } from "@/components/beta/BetaContext";
import { useTeamProjection } from "@/components/beta/LeaguePanel";
import type { Final } from "./finals";
import { recordOf } from "./look";

/** The time, every `ms`. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** The first kickoff of either finalist's starters, while it's the final's week. */
export function useKickoff(final: Final): number | null {
  const { state, gameOf } = useBeta();
  if (!state || state.week !== final.week) return null;
  let first: number | null = null;
  for (const t of final.teams)
    for (const r of state.teams[t.manager]?.roster ?? []) {
      if (r.slot === "BN" || r.slot === "IR") continue;
      const g = gameOf(r.team);
      const at = g && typeof g === "object" && g.start ? Date.parse(g.start) : NaN;
      if (!Number.isNaN(at) && (first === null || at < first)) first = at;
    }
  return first;
}

const two = (n: number) => String(n).padStart(2, "0");

/** "1d 4h 12m", "4h 12m 05s", "12m 05s". */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h ${two(m)}m`;
  if (h) return `${h}h ${two(m)}m ${two(s % 60)}s`;
  return `${m}m ${two(s % 60)}s`;
}

export type Status = { kind: "soon"; text: string } | { kind: "live" } | { kind: "final" } | { kind: "later" };

/** Before kickoff (a countdown), on, or over. */
export function useStatus(final: Final): Status {
  const kickoff = useKickoff(final);
  const now = useNow(1000);
  if (final.decided) return { kind: "final" };
  if (kickoff === null) return { kind: "later" };
  return kickoff > now ? { kind: "soon", text: countdown(kickoff - now) } : { kind: "live" };
}

export interface TapeRow {
  label: string;
  values: [string, string];
  /** Which side it favors, if either. */
  edge?: 0 | 1;
}

/** The tale of the tape, in the order of `names`. */
export function useTape(final: Final, names: [string, string]): TapeRow[] {
  const projection = useTeamProjection();
  const team = (m: string) => final.teams.find((t) => t.manager === m)!;
  const [a, b] = names.map(team);
  const edge = (x: number, y: number, low = false): 0 | 1 | undefined =>
    x === y ? undefined : (low ? x < y : x > y) ? 0 : 1;
  const rows: TapeRow[] = [];
  if (a.wins + a.losses + b.wins + b.losses > 0)
    rows.push({
      label: "Record",
      values: [recordOf(a), recordOf(b)],
      edge: edge(a.wins - a.losses, b.wins - b.losses),
    });
  rows.push({ label: "Seed", values: [`${a.seed}`, `${b.seed}`], edge: edge(a.seed, b.seed, true) });
  rows.push({
    label: "Points for",
    values: [a.pointsFor.toFixed(2), b.pointsFor.toFixed(2)],
    edge: edge(a.pointsFor, b.pointsFor),
  });
  const pa = projection(final.week, a.manager)?.total;
  const pb = projection(final.week, b.manager)?.total;
  if (pa !== undefined && pb !== undefined)
    rows.push({ label: "Projected", values: [pa.toFixed(2), pb.toFixed(2)], edge: edge(pa, pb) });
  const h = headToHead(history, a.manager, b.manager).overall;
  if (h.games)
    rows.push({
      label: "All-time",
      values: [`${h.wins}-${h.losses}${h.ties ? `-${h.ties}` : ""}`, `${h.losses}-${h.wins}${h.ties ? `-${h.ties}` : ""}`],
      edge: edge(h.wins, h.losses),
    });
  return rows;
}
