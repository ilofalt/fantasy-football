import { seasonDrops, seasonPickups, weekDrops, weekPickups } from "@/content/waivers";
import { trades } from "@/content/trades";
import { SEASON } from "@/lib/season/config";
import type { LogEntry } from "./types";

// The season's adds, drops and trades from before the beta, taken from the league site's own pages
// (src/content/waivers.ts and trades.ts), so the transaction lists have history to show. Waivers only
// holds the notable pickups and drops, not every move.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 9" in the league's season, as noon Mountain time that day. */
function parseDay(label: string, year: number): number {
  const [mon, day] = label.split(" ");
  const m = MONTHS.indexOf(mon);
  return m < 0 ? 0 : Date.UTC(year, m, Number(day), 19);
}

export function yahooActivity(year = SEASON): LogEntry[] {
  const out: LogEntry[] = [];
  const seen = new Set<string>();
  for (const p of [...weekPickups, ...seasonPickups]) {
    const key = `${p.manager}|${p.player}|${p.added}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      at: parseDay(p.added, year),
      kind: p.method === "Waiver" ? "waiver" : "add",
      text: `${p.manager} ${p.method === "Waiver" ? `won ${p.player} (${p.position}) with a $${p.cost} waiver claim` : `added ${p.player} (${p.position}) as a free agent`}.`,
    });
  }
  for (const d of [...weekDrops, ...seasonDrops]) {
    const key = `${d.manager}|${d.player}|${d.dropped}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      at: parseDay(d.dropped, year),
      kind: "drop",
      text: `${d.manager} dropped ${d.player} (${d.position}).`,
    });
  }
  for (const t of trades) {
    const [a, b] = t.sides;
    const list = (s: typeof a) => s.received.map((r) => `${r.name} (${r.position})`).join(", ") || "picks";
    out.push({
      at: Date.parse(`${t.date}T19:00:00Z`),
      kind: "trade",
      text: `${a.manager} traded with ${b.manager}: ${a.manager} got ${list(a)}, ${b.manager} got ${list(b)}.`,
    });
  }
  return out.filter((e) => e.at > 0).sort((x, y) => y.at - x.at);
}
