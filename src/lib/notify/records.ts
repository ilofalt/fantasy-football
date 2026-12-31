import type { LivePoints } from "@/lib/live/types";
import type { RosterPlayer, RosterTeam } from "@/lib/matchups/types";
import { seasonBests, totalKey, type LeagueRecords, type RecordHolder } from "@/lib/seasons/records";
import type { SeasonData } from "@/lib/seasons/types";
import type { Alert } from "./alerts";
import { BODY_MAX, TITLE_MAX } from "./fit";
import { recentGame } from "./moments";

// When a league record is close or broken while the games are on: a player's best week at his position, his season
// as one manager's starter, a team's best week, and a team's season. His manager hears when it's close, and the
// whole league when it falls. Each is said once.

/** How close is close, in points. */
const CLOSE = { week: 5, season: 10, teamWeek: 10, teamSeason: 20 };

type Team = Pick<RosterTeam, "manager" | "points"> & {
  players: Pick<RosterPlayer, "name" | "nflTeam" | "position" | "slot" | "points">[];
};

export interface RecordNews {
  /** The same every time, to remember it's been told. */
  key: string;
  alerts: Alert[];
}

const better = (a: RecordHolder, b: RecordHolder) => (b.points > a.points ? b : a);
const top = (xs: Record<string, RecordHolder>) => Object.values(xs).reduce(better);
const starts = (p: { slot: string }) => p.slot !== "BN" && p.slot !== "IR";
const round2 = (n: number) => Math.round(n * 100) / 100;
const kind = (position: string) => (position === "DEF" ? "a defense" : position === "RB" ? "an RB" : `a ${position}`);

/** The longest way of saying it that fits. */
const fit = (max: number, ...ways: string[]) =>
  ways.find((w) => w.length <= max) ?? ways[ways.length - 1].slice(0, max);

/**
 * `past` is the records before this season, and `season` this season through last week: null when last week isn't
 * in the files yet, which leaves out the season-long ones.
 */
export function recordNews(
  teams: Team[],
  live: LivePoints,
  past: LeagueRecords,
  season: SeasonData | null,
  now: number,
): RecordNews[] {
  const league = teams.map((t) => t.manager);
  const so = season && season.weeks.length ? seasonBests(season) : null;
  const news: RecordNews[] = [];
  const check = (
    key: string,
    who: { manager: string; name: string },
    points: number,
    record: RecordHolder,
    close: number,
    /** "week by a QB" */
    what: string,
    playing: boolean,
  ) => {
    const old = record.name === record.manager ? record.name : `${record.name} (${record.manager})`;
    const player = who.name !== who.manager;
    if (points > record.points) {
      const lead = player
        ? `${who.manager}'s ${who.name} has ${points.toFixed(2)}`
        : `${who.name} has ${points.toFixed(2)}`;
      const body = fit(
        BODY_MAX,
        `${lead}, the best ${what} in league history. It was ${record.points.toFixed(2)}, ${old}, ${record.year}.`,
        `${lead}, the best ${what} in league history. It was ${record.points.toFixed(2)}, ${record.year}.`,
        `${lead}, the best ${what} in league history.`,
      );
      const title = fit(TITLE_MAX, `New league record! ${who.name}`, `New record! ${who.name}`, "New league record!");
      news.push({ key: `broke|${key}`, alerts: league.map((to) => ({ to, title, body })) });
    } else if (playing && points >= record.points - close) {
      const needs = round2(record.points - points + 0.01).toFixed(2);
      const body = fit(
        BODY_MAX,
        `He has ${points.toFixed(2)} and needs ${needs} more for the best ${what} ever. It's ${old}, ${record.year}.`,
        `He has ${points.toFixed(2)} and needs ${needs} more for the best ${what} ever.`,
      );
      news.push({
        key: `close|${key}`,
        alerts: [
          {
            to: who.manager,
            title: player
              ? fit(TITLE_MAX, `Close to a record: ${who.name}`, "Close to a league record")
              : "You're close to a record",
            body: player ? body : body.replace("He has", "You have").replace("and needs", "and need"),
          },
        ],
      });
    }
  };

  for (const t of teams) {
    const left = t.players.some((p) => starts(p) && live.games[p.nflTeam] && live.games[p.nflTeam].state !== "post");
    const on = t.players.some((p) => starts(p) && recentGame(live.games[p.nflTeam], now));
    for (const p of t.players) {
      const game = live.games[p.nflTeam];
      if (p.points === undefined || !recentGame(game, now)) continue;
      // A defense starts with points it loses as it's scored on, so it waits for the end.
      if (p.position === "DEF" && game.state !== "post") continue;
      const who = { manager: t.manager, name: p.name };
      const id = totalKey(t.manager, p.name, p.position);
      const playing = game.state !== "post";
      // Two in the same week: only the better one has the record.
      const today = teams.flatMap((x) =>
        x.players
          .filter((o) => o !== p && o.position === p.position && o.points !== undefined)
          .map((o): RecordHolder => ({ name: o.name, manager: x.manager, year: live.season, points: o.points! })),
      );
      const best = [past.week[p.position], ...(so?.week[p.position] ? [so.week[p.position]] : []), ...today];
      if (best[0])
        check(`week|${id}`, who, p.points, best.reduce(better), CLOSE.week, `week by ${kind(p.position)}`, playing);
      if (!so || !starts(p)) continue;
      const before = so.totals.get(id)?.points ?? 0;
      const total = round2(before + p.points);
      const others = [...so.totals].filter(([k]) => k !== id).map(([, x]) => x);
      const all = [top(past.season), ...others].reduce(better);
      const his = [past.season[p.position], ...others.filter((x) => x.position === p.position)].reduce(better);
      // The record for any player is the bigger news, so it goes instead of his position's.
      if (before <= all.points && total >= all.points - CLOSE.season)
        check(`season|${id}`, who, total, all, CLOSE.season, "season by any player", playing);
      else if (before <= his.points)
        check(`season-pos|${id}`, who, total, his, CLOSE.season, `season by ${kind(p.position)}`, playing);
    }
    if (!on || t.points === undefined || t.points === null) continue;
    const team = { manager: t.manager, name: t.manager };
    const today = teams
      .filter((x) => x !== t)
      .map((x): RecordHolder => ({ name: x.manager, manager: x.manager, year: live.season, points: x.points ?? 0 }));
    const week = [past.teamWeek, ...(so ? [so.teamWeek] : []), ...today].reduce(better);
    check(`team-week|${t.manager}`, team, t.points, week, CLOSE.teamWeek, "week by a team", left);
    if (!so) continue;
    const before = so.teams.get(t.manager)?.points ?? 0;
    const others = [...so.teams.values()].filter((x) => x.manager !== t.manager);
    const year = [past.teamSeason, ...others].reduce(better);
    if (before <= year.points)
      check(
        `team-season|${t.manager}`,
        team,
        round2(before + t.points),
        year,
        CLOSE.teamSeason,
        "season by a team",
        left,
      );
  }
  return news;
}
