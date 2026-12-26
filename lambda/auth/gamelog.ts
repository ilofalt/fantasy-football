import nflSchedule from "../../public/beta/nfl-schedule.json";
import { type GameLine, type SeasonLines, type SeasonPoints } from "../../src/lib/live/season";
import { nameKey, playerKey, yahooTeam, type LivePoints } from "../../src/lib/live/types";
import type { Table } from "./beta-profile";

// A player's (or a team defense's) game log: one row for every week so far, Week 1 first. A week he didn't
// play is still there, as his team's bye or "Did not play", so nothing looks like it's missing.

/** One game as ESPN's game log has it. */
export interface PlayedGame {
  eventId: string;
  week: number;
  date: string;
  /** His team that week, Yahoo style: a traded player's bye is his team's at the time. */
  team: string;
  /** "@ LV" */
  opp: string;
  /** "W 31-30" */
  result: string;
  stats: string[];
}

export interface RawLog {
  title: string;
  labels: string[];
  games: PlayedGame[];
}

type Week = Record<string, { opp: string; home: boolean; start: string }>;
const WEEKS = nflSchedule.weeks as Record<string, Week>;
const seasonStart = Math.min(...Object.values(WEEKS["1"]).map((g) => Date.parse(g.start)));

const NO_GAME = "–";

/**
 * `official` gives Yahoo's own points for a week, where the site has them, and `officialLine` Yahoo's stat
 * line for them. `lines` has each game's stat lines, for the popup on a week's points.
 */
export function gameLog(
  who: { name: string; team: string; defense?: boolean },
  raw: RawLog | null,
  sources: {
    live: LivePoints | null;
    season: SeasonPoints | null;
    official: (week: number) => number | undefined;
    officialLine?: (week: number) => string | undefined;
    lines?: SeasonLines | null;
  },
  now = Date.now(),
): Table | null {
  const { live, season, official, officialLine, lines } = sources;
  const key = nameKey(who.name);
  const current = yahooTeam(who.team);
  // ESPN shows last season's games for someone who hasn't played in this one.
  const played = new Map((raw?.games ?? []).filter((g) => Date.parse(g.date) >= seasonStart).map((g) => [g.week, g]));
  const statLabels = played.size ? raw!.labels : [];
  const known = [...played.values()].filter((g) => g.team).sort((a, b) => a.week - b.week);
  const teamIn = (week: number) => (known.filter((g) => g.week <= week).at(-1) ?? known[0])?.team ?? current;
  const thisWeek = live?.seasonType === 2 ? live : null;

  /** His points in a week, or undefined if he didn't play. */
  const pointsIn = (week: number, team: string): number | undefined => {
    const games = Object.values(season?.games ?? {}).filter((g) => g.week === week);
    const g = played.get(week);
    const scored = who.defense
      ? games.find((x) => team in x.defenses)?.defenses[team]
      : ((g && season?.games[g.eventId]?.players[key]) ??
        games.find((x) => team in x.defenses && key in x.players)?.players[key]);
    const now =
      thisWeek?.week === week
        ? (who.defense ? thisWeek.defenses[team] : thisWeek.players[playerKey(who.name, team)])?.points
        : undefined;
    const yahoo = official(week);
    // Yahoo gives a player who sat out a 0, so that alone doesn't mean he played.
    if (yahoo !== undefined && (g || scored !== undefined || yahoo !== 0)) return yahoo;
    return scored ?? now;
  };

  /** His stat line in a week, to go with pointsIn's points: Yahoo's with Yahoo's points, else the site's scoring. */
  const lineIn = (week: number, team: string, points: number): GameLine | undefined => {
    const g = played.get(week);
    const nowEntry =
      thisWeek?.week === week
        ? who.defense
          ? thisWeek.defenses[team]
          : thisWeek.players[playerKey(who.name, team)]
        : undefined;
    const games = Object.entries(lines?.games ?? {}).filter(([, x]) => x.week === week);
    let found: GameLine | undefined;
    if (who.defense) {
      const d = games.find(([, x]) => team in x.defenses)?.[1].defenses[team];
      if (d !== undefined) found = { line: d };
    } else {
      found =
        (g && lines?.games[g.eventId]?.players[key]) ??
        games.find(([, x]) => team in x.defenses && key in x.players)?.[1].players[key] ??
        games.find(([, x]) => key in x.players)?.[1].players[key];
    }
    found ??= nowEntry ? { line: nowEntry.line, ...(nowEntry.box ? { box: nowEntry.box } : {}) } : undefined;
    const yahoo = official(week);
    const yahooLine = yahoo !== undefined && Math.abs(yahoo - points) < 0.005 ? officialLine?.(week) : undefined;
    if (yahooLine !== undefined) return { line: yahooLine, ...(found?.box ? { box: found.box } : {}) };
    return found;
  };

  const rows: Table["rows"] = [];
  let any = false;
  for (const week of Object.keys(WEEKS)
    .map(Number)
    .sort((a, b) => a - b)) {
    if (!Object.values(WEEKS[week]).some((g) => Date.parse(g.start) <= now)) break;
    const g = played.get(week);
    const team = g?.team || teamIn(week);
    const slot = WEEKS[week][team];
    if (!g && slot && Date.parse(slot.start) > now) continue; // his game is still to come
    const points = pointsIn(week, team);
    const on = thisWeek?.week === week && thisWeek.games[team]?.state === "in";
    if (g || points !== undefined) any = true;
    const opp = g?.opp || (slot ? `${slot.home ? "vs" : "@"} ${slot.opp}` : "Bye");
    // Only said when it's known: his ESPN log is here, or that game's been scored without him. Defenses always play.
    const sure =
      played.size > 0 || Object.values(season?.games ?? {}).some((x) => x.week === week && team in x.defenses);
    const result =
      g?.result || (on ? "Live" : slot && points === undefined && sure && !who.defense ? "Did not play" : "");
    const stats = points === undefined ? undefined : lineIn(week, team, points);
    rows.push({
      key: String(week),
      ...(stats && (stats.line || stats.box)
        ? { stats: { ...stats, team, game: [`Week ${week}`, `${result} ${opp}`.trim()].filter(Boolean).join(" · ") } }
        : {}),
      cells: [
        `Week ${week}`,
        opp,
        points === undefined ? NO_GAME : points.toFixed(2),
        result,
        ...statLabels.map((_, i) => g?.stats[i] ?? ""),
      ],
    });
  }
  if (!any) return null;
  return { title: `${nflSchedule.season} game log`, labels: ["Week", "Opp", "FPTS", "Result", ...statLabels], rows };
}
