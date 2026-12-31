import type { WeekData } from "@/lib/weekly/types";
import { isStarter } from "./seasons";
import { POSITIONS } from "./stats";
import type { SeasonData } from "./types";

// The league's scoring records, for the alerts when one's close or broken (src/lib/notify/records.ts) and Record
// watch in History Corner. Past seasons' are saved in src/content/pastRecords.ts, since the alerts can't read every
// season's lineups each minute; this season's come from the weekly files.

/** A record and who has it. `name` is the player's, or the manager's own for a team record. */
export interface RecordHolder {
  name: string;
  manager: string;
  year: number;
  points: number;
}
export type ByPosition = Record<string, RecordHolder>;

export interface LeagueRecords {
  /** The best week by anyone on a roster, bench included. */
  week: ByPosition;
  /** The most points as one manager's starter in a season. */
  season: ByPosition;
  /** The highest score in a week. */
  teamWeek: RecordHolder;
  /** The most points in a season, every week counted (the Most Points race). */
  teamSeason: RecordHolder;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const better = (a: RecordHolder | undefined, b: RecordHolder) => (a && a.points >= b.points ? a : b);

/** One season's best of each kind, and everyone's totals. */
export function seasonBests(data: SeasonData) {
  const week: ByPosition = {};
  const totals = new Map<string, RecordHolder & { position: string }>();
  const teams = new Map<string, RecordHolder>();
  let teamWeek: RecordHolder | undefined;
  for (const w of data.weeks)
    for (const t of w.teams) {
      const team = { name: t.manager, manager: t.manager, year: data.year };
      teamWeek = better(teamWeek, { ...team, points: t.points });
      teams.set(t.manager, { ...team, points: round2((teams.get(t.manager)?.points ?? 0) + t.points) });
      for (const p of t.players) {
        const [name, position] = data.players[p[0]];
        const him = { name, manager: t.manager, year: data.year, points: p[2] };
        week[position] = better(week[position], him);
        if (!isStarter(p)) continue;
        const key = totalKey(t.manager, name, position);
        totals.set(key, { ...him, position, points: round2((totals.get(key)?.points ?? 0) + p[2]) });
      }
    }
  return { week, totals, teams, teamWeek: teamWeek! };
}

export const totalKey = (manager: string, name: string, position: string) => `${manager}|${name}|${position}`;

/** The records over some seasons. */
export function recordsOf(seasons: SeasonData[]): LeagueRecords {
  const bests = seasons.map(seasonBests);
  const top = (xs: RecordHolder[]) => xs.reduce((a, b) => better(a, b));
  const at = (f: (b: (typeof bests)[number], position: string) => RecordHolder[]): ByPosition =>
    Object.fromEntries(POSITIONS.map((position) => [position, top(bests.flatMap((b) => f(b, position)))]));
  return {
    week: at((b, position) => (b.week[position] ? [b.week[position]] : [])),
    season: at((b, position) =>
      [...b.totals.values()]
        .filter((t) => t.position === position)
        .map(({ name, manager, year, points }) => ({ name, manager, year, points })),
    ),
    teamWeek: top(bests.map((b) => b.teamWeek)),
    teamSeason: top(bests.flatMap((b) => [...b.teams.values()])),
  };
}

/** The weekly files as a season, with only what the records need. */
export function weeksAsSeason(year: number, weeks: WeekData[]): SeasonData {
  const players: SeasonData["players"] = {};
  return {
    year,
    moves: {},
    players,
    log: [],
    draft: [],
    trades: [],
    weeks: weeks.map((w) => ({
      week: w.week,
      teams: w.teams.map((t) => ({
        manager: t.manager,
        points: t.points,
        players: t.players.map((p) => {
          const id = `${p.name}|${p.position}`;
          players[id] = [p.name, p.position, ""];
          return [id, p.slot, p.points, p.projected, p.nflTeam, ""];
        }),
      })),
    })),
  };
}

/** One of this season's best against the record. */
export interface Chase {
  key: string;
  /** "Season points, RB" */
  what: string;
  holder: RecordHolder;
  record: RecordHolder;
  /** What he still needs to pass it; 0 or less once he has it. */
  needs: number;
}

/** This season's leader in each season-long record, against the best of past seasons. Closest first. */
export function chases(past: LeagueRecords, season: SeasonData): Chase[] {
  const now = recordsOf([season]);
  const overall = (r: LeagueRecords) => Object.values(r.season).reduce((a, b) => better(a, b));
  const row = (key: string, what: string, holder: RecordHolder, record: RecordHolder): Chase => ({
    key,
    what,
    holder,
    record,
    needs: holder.points > record.points ? 0 : round2(record.points - holder.points + 0.01),
  });
  return [
    row("any", "Most points by a player", overall(now), overall(past)),
    row("team", "Most points by a team", now.teamSeason, past.teamSeason),
    ...POSITIONS.map((p) =>
      row(
        p,
        `Most points by ${p === "DEF" ? "a defense" : p === "RB" ? "an RB" : `a ${p}`}`,
        now.season[p],
        past.season[p],
      ),
    ),
  ].sort((a, b) => a.needs - b.needs);
}
