/* eslint-disable @typescript-eslint/no-explicit-any -- ESPN's JSON is unofficial and read defensively */
import { weeklyData } from "../../src/content/weekly";
import type { SeasonLines, SeasonPoints } from "../../src/lib/live/season";
import { yahooTeam } from "../../src/lib/live/types";
import pool from "../../public/beta/players.json";
import type { AuthResult } from "./core";
import { getLive } from "./beta-live";
import { getJson, lastGood, nameKey } from "./beta-news";
import { gameLog, type PlayedGame, type RawLog } from "./gamelog";

// --- Player profile: bio, season stats and game log -------------------------

const ATHLETE = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes";

export interface Table {
  title: string;
  labels: string[];
  rows: {
    key: string;
    cells: string[];
    /** A game log week's stat line, for the popup on its points: "Week 15 · W 31-30 @ LV". */
    stats?: { line: string; box?: string; game?: string; team?: string };
  }[];
}

// Exact fantasy points per player per week, from the site's final weekly lineups (Yahoo's
// official numbers) for anyone who was on a roster. Keyed by nameKey(name) and week.
const OFFICIAL = new Map<string, number>();
/** Yahoo's stat line for those points, where the weekly file has it. */
const OFFICIAL_LINE = new Map<string, string>();
for (const w of weeklyData)
  for (const t of w.teams)
    for (const p of t.players) {
      if (typeof p.points === "number") OFFICIAL.set(`${nameKey(p.name)}|${w.week}`, p.points);
      if (typeof p.line === "string") OFFICIAL_LINE.set(`${nameKey(p.name)}|${w.week}`, p.line);
    }

const SEASON_URL = "https://ff.isaiahofalt.com/data/season-points.json";
/** Every finished game's points. If the file can't be read, the last copy stands; null only if there's never been one. */
export const loadSeasonPoints = (): Promise<SeasonPoints | null> =>
  lastGood("season-points", async () => {
    const sp = (await getJson(SEASON_URL)) as unknown as SeasonPoints;
    if (!sp?.games) throw new Error("No games in the season file");
    return sp;
  }).catch(() => null);

const LINES_URL = "https://ff.isaiahofalt.com/data/season-lines.json";
/** Every finished game's stat lines (lambda/scoreboard/season.ts). Null if there aren't any yet. */
const loadSeasonLines = (): Promise<SeasonLines | null> =>
  lastGood("season-lines", async () => {
    const sl = (await getJson(LINES_URL)) as unknown as SeasonLines;
    if (!sl?.games) throw new Error("No games in the lines file");
    return sl;
  }).catch(() => null);

/** Name and team by ESPN id, so his points are found even when ESPN won't say who he is. */
const known = new Map(
  (pool as { espn?: string; name: string; team: string }[]).filter((p) => p.espn).map((p) => [p.espn!, p]),
);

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
    [
      "Experience",
      text(a.experience?.displayValue ?? (a.experience?.years !== undefined ? `${a.experience.years} yrs` : "")),
    ],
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
    if (Array.isArray(cat.totals) && cat.totals.length)
      rows.push({ key: "career", cells: ["Career", ...cat.totals.map(text)] });
    if (rows.length && labels.length)
      out.push({ title: text(cat.displayName ?? cat.name), labels: ["Season", ...labels], rows });
  }
  return out;
}

function parseGamelog(data: Record<string, any>): RawLog | null {
  const labels: string[] = data.labels ?? [];
  const events: Record<string, any> = data.events ?? {};
  const regular = (data.seasonTypes ?? []).find((t: any) => /regular/i.test(text(t.displayName)));
  if (!regular || !labels.length) return null;
  const games: PlayedGame[] = [];
  for (const cat of regular.categories ?? []) {
    for (const e of cat.events ?? []) {
      const meta = events[e.eventId] ?? {};
      games.push({
        eventId: text(e.eventId),
        week: Number(meta.week) || 0,
        date: text(meta.gameDate),
        team: meta.team?.abbreviation ? yahooTeam(text(meta.team.abbreviation)) : "",
        opp: meta.opponent?.abbreviation
          ? `${text(meta.atVs)} ${yahooTeam(text(meta.opponent.abbreviation))}`.trim()
          : "",
        result: `${text(meta.gameResult)} ${text(meta.score)}`.trim(),
        stats: (e.stats ?? []).map(text),
      });
    }
  }
  return games.length ? { title: text(regular.displayName), labels, games } : null;
}

const officialFor = (name: string) => (week: number) => OFFICIAL.get(`${nameKey(name)}|${week}`);
const officialLineFor = (name: string) => (week: number) => OFFICIAL_LINE.get(`${nameKey(name)}|${week}`);

/** A team defense has no ESPN page: just its game log, from the site's own scoring. */
async function defenseProfile(team: string): Promise<AuthResult> {
  const def = (pool as { name: string; pos: string; team: string }[]).find((p) => p.pos === "DEF" && p.team === team);
  if (!def) return { status: 400, body: { error: "Unknown player." } };
  const [live, season, lines] = await Promise.all([getLive(), loadSeasonPoints(), loadSeasonLines()]);
  const gamelog = gameLog({ name: def.name, team, defense: true }, null, {
    live,
    season,
    lines,
    official: officialFor(def.name),
    officialLine: officialLineFor(def.name),
  });
  const profile: Profile = { bio: [], stats: [], gamelog, unavailable: !gamelog };
  return { status: 200, body: { ...profile } };
}

/** Each part of ESPN's profile keeps its last good copy; his points are always put in fresh. */
export async function getPlayerProfile(espnId: string): Promise<AuthResult> {
  const defense = /^def-([A-Z]{2,3})$/.exec(espnId);
  if (defense) return defenseProfile(defense[1]);
  if (!/^\d{1,10}$/.test(espnId)) return { status: 400, body: { error: "Unknown player." } };
  let failed = 0;
  const part = async <T>(path: string, parse: (d: Record<string, any>) => T, empty: T): Promise<T> => {
    try {
      return await lastGood(`athlete:${espnId}${path}`, async () =>
        parse(await getJson(`${ATHLETE}/${espnId}${path}`)),
      );
    } catch {
      failed++;
      return empty;
    }
  };
  const [who, stats, rawLog, live, season, lines] = await Promise.all([
    part(
      "",
      (d) => {
        const a = d.athlete ?? d;
        return { name: text(a.displayName), team: text(a.team?.abbreviation), bio: parseBio(d) };
      },
      { name: "", team: "", bio: [] as [string, string][] },
    ),
    part("/stats", parseStats, [] as Table[]),
    part("/gamelog", parseGamelog, null as RawLog | null),
    getLive(),
    loadSeasonPoints(),
    loadSeasonLines(),
  ]);
  const name = who.name || (known.get(espnId)?.name ?? "");
  const team = who.team || (known.get(espnId)?.team ?? "");
  const gamelog = gameLog({ name, team }, rawLog, {
    live,
    season,
    lines,
    official: officialFor(name),
    officialLine: officialLineFor(name),
  });
  const profile: Profile = { bio: who.bio, stats, gamelog, unavailable: failed === 3 && !gamelog };
  return { status: 200, body: { ...profile } };
}
