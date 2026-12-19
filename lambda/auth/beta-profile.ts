/* eslint-disable @typescript-eslint/no-explicit-any -- ESPN's JSON is unofficial and read defensively */
import { weeklyData } from "../../src/content/weekly";
import { fantasyPoints, statLine } from "../../src/lib/beta/fpts";
import { playerKey, type LivePoints } from "../../src/lib/live/types";
import type { AuthResult } from "./core";
import { cached, getJson, nameKey } from "./beta-news";

// --- Player profile: bio, season stats and game log -------------------------

const ATHLETE = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes";

export interface Table {
  title: string;
  labels: string[];
  rows: { key: string; cells: string[] }[];
  /** A line under the table, e.g. how some numbers were worked out. */
  note?: string;
}

// Exact fantasy points per player per week, from the site's final weekly lineups (Yahoo's
// official numbers) for anyone who was on a roster. Keyed by nameKey(name) and week.
const OFFICIAL = new Map<string, number>();
for (const w of weeklyData)
  for (const t of w.teams) for (const p of t.players) if (typeof p.points === "number") OFFICIAL.set(`${nameKey(p.name)}|${w.week}`, p.points);

const LIVE_URL = "https://ff.isaiahofalt.com/data/live-points.json";
const loadLive = () => cached("live-points", () => getJson(LIVE_URL).catch(() => null)) as Promise<LivePoints | null>;

export interface Profile {
  bio: [string, string][];
  stats: Table[];
  gamelog: Table | null;
  /** True if ESPN didn't answer for any part. */
  unavailable: boolean;
}

const text = (v: unknown) => (v === undefined || v === null ? "" : String(v));

function parseBio(data: Record<string, any>): [string, string][] {
  const a = data.athlete ?? data;
  const place = [a.birthPlace?.city, a.birthPlace?.state ?? a.birthPlace?.country].filter(Boolean).join(", ");
  const rows: [string, string][] = [
    ["Position", text(a.position?.displayName)],
    ["Team", text(a.team?.displayName)],
    ["Jersey", a.jersey ? `#${a.jersey}` : ""],
    ["Height / weight", [a.displayHeight, a.displayWeight].filter(Boolean).join(" · ")],
    ["Age", text(a.age)],
    ["Born", [a.displayDOB, place].filter(Boolean).join(" · ")],
    ["College", text(a.college?.name ?? a.college?.shortName)],
    ["Drafted", text(a.draft?.displayText)],
    ["Experience", text(a.experience?.displayValue ?? (a.experience?.years !== undefined ? `${a.experience.years} yrs` : ""))],
  ];
  return rows.filter(([, v]) => v);
}

function parseStats(data: Record<string, any>): Table[] {
  const out: Table[] = [];
  for (const cat of data.categories ?? []) {
    const labels: string[] = cat.labels ?? [];
    const rows = (cat.statistics ?? [])
      .slice(-6)
      .reverse()
      .map((s: any, i: number) => ({
        key: `${s.season?.year ?? i}-${s.teamSlug ?? ""}`,
        cells: [text(s.season?.displayName ?? s.season?.year), ...(s.stats ?? []).map(text)],
      }));
    if (Array.isArray(cat.totals) && cat.totals.length) rows.push({ key: "career", cells: ["Career", ...cat.totals.map(text)] });
    if (rows.length && labels.length) out.push({ title: text(cat.displayName ?? cat.name), labels: ["Season", ...labels], rows });
  }
  return out;
}

function parseGamelog(data: Record<string, any>): GameLog | null {
  const labels: string[] = data.labels ?? [];
  const events: Record<string, any> = data.events ?? {};
  const types: any[] = data.seasonTypes ?? [];
  const regular = types.find((t) => /regular/i.test(text(t.displayName))) ?? types[0];
  if (!regular || !labels.length) return null;
  const rows: GameRow[] = [];
  for (const cat of regular.categories ?? []) {
    for (const e of cat.events ?? []) {
      const meta = events[e.eventId] ?? {};
      const when = meta.gameDate ? new Date(meta.gameDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
      const opp = `${text(meta.atVs)} ${text(meta.opponent?.abbreviation)}`.trim();
      const result = `${text(meta.gameResult)} ${text(meta.score)}`.trim();
      const line = statLine(data.names ?? [], (e.stats ?? []).map(text));
      const { points, complete } = fantasyPoints(line);
      rows.push({
        key: text(e.eventId),
        week: Number(meta.week) || 0,
        calc: points,
        complete,
        cells: [when, opp, "", result, ...(e.stats ?? []).map(text)],
      });
    }
  }
  if (!rows.length) return null;
  // Newest first.
  rows.sort((a, b) => b.week - a.week);
  return { title: `${text(regular.displayName)} game log`, labels: ["Date", "Opp", "FPTS", "Result", ...labels], rows: rows.slice(0, 20) };
}

interface GameLog {
  title: string;
  labels: string[];
  rows: GameRow[];
}

interface GameRow {
  key: string;
  cells: string[];
  week: number;
  /** Points worked out from the game log's stats. */
  calc: number;
  /** False if the stats were missing first downs (so `calc` runs low). */
  complete: boolean;
}

/**
 * Fills the FPTS column: the official points where the site has them (final weekly lineups, or
 * this week's live scoring), otherwise the points worked out from the game log, marked with *.
 */
function fillPoints(log: GameLog, name: string, team: string, live: LivePoints | null): Table {
  let estimated = false;
  const rows = log.rows.map((r) => {
    const official =
      OFFICIAL.get(`${nameKey(name)}|${r.week}`) ??
      (live && live.seasonType === 2 && live.week === r.week ? live.players[playerKey(name, team)]?.points : undefined);
    let shown: string;
    if (official !== undefined) shown = official.toFixed(2);
    else {
      shown = `${r.calc.toFixed(2)}${r.complete ? "" : "*"}`;
      if (!r.complete) estimated = true;
    }
    const cells = [...r.cells];
    cells[2] = shown;
    return { key: r.key, cells };
  });
  return {
    title: log.title,
    labels: log.labels,
    rows,
    note: estimated
      ? "* Worked out from ESPN's game log, which leaves out first downs (0.5 each), so it runs a little low. Other numbers are the league's official points."
      : undefined,
  };
}

export async function getPlayerProfile(espnId: string): Promise<AuthResult> {
  if (!/^\d{1,10}$/.test(espnId)) return { status: 400, body: { error: "Unknown player." } };
  const profile = await cached(`profile:${espnId}`, async (): Promise<Profile> => {
    let failed = 0;
    const part = async <T>(path: string, parse: (d: Record<string, any>) => T, empty: T): Promise<T> => {
      try {
        return parse(await getJson(`${ATHLETE}/${espnId}${path}`));
      } catch {
        failed++;
        return empty;
      }
    };
    let who = { name: "", team: "" };
    const [bio, stats, rawLog, live] = await Promise.all([
      part(
        "",
        (d) => {
          const a = d.athlete ?? d;
          who = { name: text(a.displayName), team: text(a.team?.abbreviation) };
          return parseBio(d);
        },
        [] as [string, string][]
      ),
      part("/stats", parseStats, [] as Table[]),
      part("/gamelog", parseGamelog, null as GameLog | null),
      loadLive(),
    ]);
    const gamelog = rawLog ? fillPoints(rawLog, who.name, who.team, live) : null;
    return { bio, stats, gamelog, unavailable: failed === 3 };
  });
  return { status: 200, body: { ...profile } };
}
