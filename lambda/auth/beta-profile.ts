/* eslint-disable @typescript-eslint/no-explicit-any -- ESPN's JSON is unofficial and read defensively */
import type { AuthResult } from "./core";
import { cached, getJson } from "./beta-news";

// --- Player profile: bio, season stats and game log -------------------------

const ATHLETE = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes";

export interface Table {
  title: string;
  labels: string[];
  rows: { key: string; cells: string[] }[];
}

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

function parseGamelog(data: Record<string, any>): Table | null {
  const labels: string[] = data.labels ?? [];
  const events: Record<string, any> = data.events ?? {};
  const types: any[] = data.seasonTypes ?? [];
  const regular = types.find((t) => /regular/i.test(text(t.displayName))) ?? types[0];
  if (!regular || !labels.length) return null;
  const rows: { key: string; cells: string[] }[] = [];
  for (const cat of regular.categories ?? []) {
    for (const e of cat.events ?? []) {
      const meta = events[e.eventId] ?? {};
      const when = meta.gameDate ? new Date(meta.gameDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
      const opp = `${text(meta.atVs)} ${text(meta.opponent?.abbreviation)}`.trim();
      const result = `${text(meta.gameResult)} ${text(meta.score)}`.trim();
      rows.push({ key: text(e.eventId), cells: [when, opp, result, ...(e.stats ?? []).map(text)], });
    }
  }
  if (!rows.length) return null;
  // Newest first.
  rows.reverse();
  return { title: `${text(regular.displayName)} game log`, labels: ["Date", "Opp", "Result", ...labels], rows: rows.slice(0, 20) };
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
    const [bio, stats, gamelog] = await Promise.all([
      part("", parseBio, [] as [string, string][]),
      part("/stats", parseStats, [] as Table[]),
      part("/gamelog", parseGamelog, null as Table | null),
    ]);
    return { bio, stats, gamelog, unavailable: failed === 3 };
  });
  return { status: 200, body: { ...profile } };
}
