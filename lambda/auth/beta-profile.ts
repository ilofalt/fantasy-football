/* eslint-disable @typescript-eslint/no-explicit-any -- ESPN's JSON is unofficial and read defensively */
import { weeklyData } from "../../src/content/weekly";
import { gamePoints, type SeasonPoints } from "../../src/lib/live/season";
import { playerKey, type LivePoints } from "../../src/lib/live/types";
import type { AuthResult } from "./core";
import { cached, getJson, nameKey } from "./beta-news";

// --- Player profile: bio, season stats and game log -------------------------

const ATHLETE = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes";

export interface Table {
  title: string;
  labels: string[];
  rows: { key: string; cells: string[] }[];
}

// Exact fantasy points per player per week, from the site's final weekly lineups (Yahoo's
// official numbers) for anyone who was on a roster. Keyed by nameKey(name) and week.
const OFFICIAL = new Map<string, number>();
for (const w of weeklyData)
  for (const t of w.teams) for (const p of t.players) if (typeof p.points === "number") OFFICIAL.set(`${nameKey(p.name)}|${w.week}`, p.points);

const LIVE_URL = "https://ff.isaiahofalt.com/data/live-points.json";
const loadLive = () => cached("live-points", () => getJson(LIVE_URL).catch(() => null)) as Promise<LivePoints | null>;
const SEASON_URL = "https://ff.isaiahofalt.com/data/season-points.json";
export const loadSeasonPoints = () => cached("season-points", () => getJson(SEASON_URL).catch(() => null)) as Promise<SeasonPoints | null>;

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
      rows.push({
        key: text(e.eventId),
        week: Number(meta.week) || 0,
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
}

/**
 * Fills the FPTS column with the league's points, all from the one scorer (src/lib/live/scoring.ts):
 * the final weekly lineups where the site has them, otherwise that game's scored points, otherwise
 * this week's live scoring. A game the scorer hasn't reached yet shows a dash.
 */
function fillPoints(log: GameLog, name: string, team: string, live: LivePoints | null, season: SeasonPoints | null): Table {
  const rows = log.rows.map((r) => {
    const points =
      OFFICIAL.get(`${nameKey(name)}|${r.week}`) ??
      gamePoints(season, r.key, name) ??
      (live && live.seasonType === 2 && live.week === r.week ? live.players[playerKey(name, team)]?.points : undefined);
    const cells = [...r.cells];
    cells[2] = points === undefined ? "–" : points.toFixed(2);
    return { key: r.key, cells };
  });
  return { title: log.title, labels: log.labels, rows };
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
    const [bio, stats, rawLog, live, season] = await Promise.all([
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
      loadSeasonPoints(),
    ]);
    const gamelog = rawLog ? fillPoints(rawLog, who.name, who.team, live, season) : null;
    return { bio, stats, gamelog, unavailable: failed === 3 };
  });
  return { status: 200, body: { ...profile } };
}
