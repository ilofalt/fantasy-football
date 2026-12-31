import type { HistoryGame } from "@/lib/history/types";
import type { SeasonData } from "@/lib/seasons/types";
import type { WeekData } from "@/lib/weekly/types";
import type { Trade } from "./types";
import { whatIf } from "./whatIf";

// Every trade in league history on one scale, for Track Trades' all-time story: each side gets what its new
// players scored while on its own roster, bench included, from the trade through the season's last week (the same
// count as History Corner's trade fleeces), and the regular-season games the trade won or cost him by the page's
// own "If this trade never happened".

export interface CareerSide {
  manager: string;
  got: string[];
  points: number;
  wins: number;
}

export interface CareerTrade {
  year: number;
  date: string;
  sides: [CareerSide, CareerSide];
}

export interface CareerRow {
  manager: string;
  trades: number;
  /** Trades he came out ahead in, and behind. */
  won: number;
  lost: number;
  /** Points received minus points given up. */
  net: number;
  /** Regular-season games his trades won him minus the ones they cost him. */
  wins: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const DAY = 86_400_000;

/** A trade's date: "2026-10-06" this season, "Oct 6" in the others. */
const dateIn = (date: string, year: number) => Date.parse(/^\d{4}-/.test(date) ? date : `${date} ${year} UTC`);

/** The first week a trade counts in: weeks run Tuesday to Monday, and one made on a Monday waits for the next. */
export function weekOfTrade(date: string, year: number): number {
  // The season opens the Thursday after Labor Day (the first Monday in September).
  const sep1 = Date.UTC(year, 8, 1);
  const laborDay = sep1 + ((8 - new Date(sep1).getUTCDay()) % 7) * DAY;
  return Math.max(
    1,
    Math.floor((dateIn(date, year) - laborDay - DAY) / (7 * DAY)) + 1 + (isMonday(date, year) ? 1 : 0),
  );
}
const isMonday = (date: string, year: number) => new Date(dateIn(date, year)).getUTCDay() === 1;

/** Every trade, oldest first. One undone before a game was played comes out even, but still isn't counted. */
export function careerTrades(seasons: readonly SeasonData[], games: readonly HistoryGame[]): CareerTrade[] {
  return [...seasons]
    .sort((a, b) => a.year - b.year)
    .flatMap((s) => {
      const nameOf = (id: string) => s.players[id][0];
      const find = (week: number, name: string, manager?: string) =>
        s.weeks
          .find((w) => w.week === week)
          ?.teams.filter((t) => !manager || t.manager === manager)
          .flatMap((t) => t.players)
          .find((p) => nameOf(p[0]) === name);
      const position = (name: string) => Object.values(s.players).find((p) => p[0] === name)?.[1] ?? "";
      const asTrades = s.trades.map((t, i): Trade => {
        const from = weekOfTrade(t.date, s.year);
        const weeksCounted = s.weeks.map((w) => w.week).filter((w) => w >= from && w <= (t.through ?? w));
        return {
          id: String(i),
          date: t.date,
          weeksCounted,
          sides: t.sides.map((x) => ({
            manager: x.manager,
            received: x.players.map((name) => ({
              name,
              position: position(name),
              weeklyPointsSinceTrade: weeksCounted.map((w) => find(w, name)?.[2] ?? null),
            })),
          })) as Trade["sides"],
          verdict: null,
          headline: "",
          writeUp: [],
        };
      });
      // Only what the comparison reads.
      const weeks = s.weeks.map((w) => ({
        week: w.week,
        matchups: games.filter((g) => g.year === s.year && g.week === w.week).map((g) => [g.a, g.b]),
        teams: w.teams.map((t) => ({
          manager: t.manager,
          points: t.points,
          players: t.players.map(([id, slot, points, projected, nflTeam]) => ({
            name: nameOf(id),
            position: s.players[id][1],
            nflTeam,
            slot,
            points,
            projected,
          })),
        })),
      })) as unknown as WeekData[];
      return asTrades
        .map((t): CareerTrade => {
          const ifs = whatIf(t, asTrades, weeks, games, s.year);
          return {
            year: s.year,
            date: t.date,
            sides: t.sides.map((x, i) => ({
              manager: x.manager,
              got: x.received.map((p) => p.name),
              points: round2(
                x.received.reduce(
                  (n, p) => n + t.weeksCounted.reduce((m, w) => m + (find(w, p.name, x.manager)?.[2] ?? 0), 0),
                  0,
                ),
              ),
              wins: ifs[i].winsGained,
            })) as CareerTrade["sides"],
          };
        })
        .filter((t) => t.sides.some((x) => x.points !== 0))
        .reverse();
    });
}

/** Everyone who's traded, best net points first. */
export function careerLedger(trades: readonly CareerTrade[]): CareerRow[] {
  const rows = new Map<string, CareerRow>();
  for (const t of trades)
    t.sides.forEach((side, i) => {
      const other = t.sides[1 - i];
      const r = rows.get(side.manager) ?? { manager: side.manager, trades: 0, won: 0, lost: 0, net: 0, wins: 0 };
      const net = side.points - other.points;
      r.trades++;
      if (net > 0) r.won++;
      else if (net < 0) r.lost++;
      r.net = round2(r.net + net);
      r.wins += side.wins;
      rows.set(side.manager, r);
    });
  return [...rows.values()].sort((a, b) => b.net - a.net);
}
