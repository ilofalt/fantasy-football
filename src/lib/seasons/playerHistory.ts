import { nameKey } from "@/lib/live/types";
import type { Trade } from "@/lib/trades/types";
import type { CurrentMoves } from "./current";

// Everything that happened to one player in the real (Yahoo) league this season, from the draft on: the History
// tab in his window. Built from the season's draft and full log (public/seasons/<year>-moves.json) and its trades.

export type PlayerMove =
  | { at: number; kind: "drafted"; to: string; round: number; overall: number }
  | { at: number; kind: "undrafted" }
  /** how: what he bid, "W" for a waiver claim without bids, "FA" for a free agent. */
  | { at: number; kind: "added"; to: string; how: number | "W" | "FA" }
  | { at: number; kind: "dropped"; from: string }
  | { at: number; kind: "traded"; from: string; to: string };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 9" as noon that day, with the year worked out from the season (Jan and Feb are the next year). */
function day(d: string, season: number): number {
  const m = MONTHS.indexOf(d.slice(0, 3));
  return new Date(m < 2 ? season + 1 : season, m, Number(d.slice(4)), 12).getTime();
}

/** Every time he changed hands, oldest first. Empty if nobody has had him this season. */
export function playerHistory(
  name: string,
  { year, log, draft, draftDay }: CurrentMoves,
  trades: readonly Pick<Trade, "date" | "sides">[],
): PlayerMove[] {
  const key = nameKey(name);
  const is = (n: string) => n !== "" && nameKey(n) === key;
  const out: PlayerMove[] = [];
  // The log only has days and is newest first, so moves on the same day keep its order, a second apart.
  log.forEach(([date, manager, added, how, dropped], i) => {
    const at = day(date, year) + (log.length - i) * 1000;
    if (is(dropped)) out.push({ at, kind: "dropped", from: manager });
    if (is(added)) out.push({ at, kind: "added", to: manager, how: how === "" ? "FA" : how });
  });
  for (const t of trades)
    t.sides.forEach((side, i) => {
      if (side.received.some((p) => is(p.name)))
        // After that day's pickups and drops.
        out.push({
          at: new Date(`${t.date}T18:00:00`).getTime(),
          kind: "traded",
          from: t.sides[1 - i].manager,
          to: side.manager,
        });
    });
  const pick = draft.find(([, , player]) => is(player));
  const drafted = day(draftDay, year);
  if (pick) {
    const teams = Math.max(...draft.map(([, n]) => n));
    out.push({ at: drafted, kind: "drafted", to: pick[3], round: pick[0], overall: (pick[0] - 1) * teams + pick[1] });
  } else if (out.length) out.push({ at: drafted, kind: "undrafted" });
  return out.sort((a, b) => a.at - b.at);
}

/** Whose team he's on after all of it, or null. */
export function ownerAfter(moves: readonly PlayerMove[]): string | null {
  const last = moves.at(-1);
  return last && "to" in last ? last.to : null;
}

/** One move in words. `them` for a defense. */
export function moveText(m: PlayerMove, them = false): string {
  const him = them ? "them" : "him";
  switch (m.kind) {
    case "drafted":
      return `${m.to} drafted ${him} in Round ${m.round} (pick ${m.overall})`;
    case "undrafted":
      return "Went undrafted";
    case "added":
      return `${m.to} picked ${him} up ${
        m.how === "FA" ? "as a free agent" : m.how === "W" ? "off waivers" : `off waivers for $${m.how}`
      }`;
    case "dropped":
      return `${m.from} dropped ${him}`;
    case "traded":
      return `Traded from ${m.from} to ${m.to}`;
  }
}
