import type { GameType, History } from "@/lib/history/types";
import { isStarter } from "./seasons";
import { managerStats, originOf, teamWeeks, type StatRow, type TeamWeek } from "./stats";
import type { SeasonData, SeasonPlayer } from "./types";

// What every season's lineups say about one manager, one rivalry, and the all-time awards.

const round2 = (n: number) => Math.round(n * 100) / 100;

/** One player's points: a single week, or a season as a manager's starter. */
export interface Feat {
  year: number;
  /** null for a whole season. */
  week: number | null;
  manager: string;
  id: string;
  points: number;
  /** For a season: the games he started. */
  starts: number;
  line: string;
}

const feat = (w: TeamWeek, p: SeasonPlayer): Feat => ({
  year: w.year,
  week: w.week,
  manager: w.manager,
  id: p[0],
  points: p[2],
  starts: 1,
  line: p[5],
});
const best = (feats: Feat[]) => [...feats].sort((a, b) => b.points - a.points);

/** What each player scored as one manager's starter, a season at a time, most first. */
export function starterSeasons(weeks: TeamWeek[]): Feat[] {
  const by = new Map<string, Feat>();
  for (const w of weeks)
    for (const p of w.players.filter(isStarter)) {
      const key = `${w.year}|${w.manager}|${p[0]}`;
      const f = by.get(key);
      if (f) {
        f.points = round2(f.points + p[2]);
        f.starts += 1;
      } else by.set(key, { ...feat(w, p), week: null, line: "" });
    }
  return best([...by.values()]);
}

const CAREER = ["luck", "all-play", "efficiency", "perfect-weeks", "left-on-bench", "thrown-away"] as const;

export interface ManagerInsights {
  /** His career in a few stats, and where he ranks among everyone who's played. */
  stats: { id: string; label: string; about: string; text: string; rank: number; of: number }[];
  bestWeek: Feat | null;
  bestSeason: Feat | null;
  bestPickup: Feat | null;
  /** The most anyone scored on his bench. */
  benched: Feat | null;
}

export function managerInsights(history: History, seasons: SeasonData[], manager: string): ManagerInsights {
  const all = managerStats(history, seasons);
  const weeks = teamWeeks(history, seasons).filter((w) => w.manager === manager);
  const totals = starterSeasons(weeks);
  const players = weeks.flatMap((w) => w.players.map((p) => ({ w, p })));
  return {
    stats: CAREER.flatMap((id) => {
      const s = all.find((x) => x.id === id)!;
      const row = s.rows.find((r) => r.manager === manager);
      if (!row) return [];
      return {
        id,
        label: s.label,
        about: s.about,
        text: row.text,
        // Level with someone is the same place.
        rank: s.rows.findIndex((r) => r.text === row.text) + 1,
        of: s.rows.length,
      };
    }),
    bestWeek: best(players.filter(({ p }) => isStarter(p)).map(({ w, p }) => feat(w, p)))[0] ?? null,
    bestSeason: totals[0] ?? null,
    bestPickup: totals.find((t) => originOf(seasons, t.year, manager, t.id) === "pickup") ?? null,
    benched: best(players.filter(({ p }) => p[1] === "BN").map(({ w, p }) => feat(w, p)))[0] ?? null,
  };
}

export interface RivalryInsights {
  /** The best games by a starter when these two played. */
  performances: Feat[];
  /** The most left on a bench when these two played. */
  benched: Feat[];
  /** Games the loser's best lineup would have won, newest first. */
  flipped: { year: number; week: number; type: GameType; loser: string; lost: string; best: number }[];
}

export function rivalryInsights(history: History, seasons: SeasonData[], a: string, b: string): RivalryInsights {
  const weeks = teamWeeks(history, seasons).filter(
    (w) => (w.manager === a && w.game?.opponent === b) || (w.manager === b && w.game?.opponent === a),
  );
  const players = weeks.flatMap((w) => w.players.map((p) => ({ w, p })));
  return {
    performances: best(players.filter(({ p }) => isStarter(p)).map(({ w, p }) => feat(w, p))).slice(0, 5),
    benched: best(players.filter(({ p }) => p[1] === "BN").map(({ w, p }) => feat(w, p)))
      .filter((f) => f.points > 0)
      .slice(0, 3),
    flipped: weeks
      .filter((w) => w.points < w.game!.points && w.perfect > w.game!.points)
      .map((w) => ({
        year: w.year,
        week: w.week,
        type: w.game!.type,
        loser: w.manager,
        lost: `${w.game!.points.toFixed(2)}–${w.points.toFixed(2)}`,
        best: w.perfect,
      }))
      .sort((x, y) => y.year - x.year || y.week - x.week),
  };
}

export interface AllTimeAward {
  id: string;
  title: string;
  blurb: string;
  winner: string;
  detail: string;
  /** Next in line. */
  runnerUp: string;
}

/** The season's awards, settled by the numbers since 2022 instead of a vote. */
export function allTimeAwards(history: History, seasons: SeasonData[]): AllTimeAward[] {
  const stats = new Map(managerStats(history, seasons).map((s) => [s.id, s.rows]));
  const seasonsOf = (m: string) => seasons.filter((s) => s.weeks[0].teams.some((t) => t.manager === m)).length;
  const award = (
    id: string,
    title: string,
    blurb: string,
    stat: string,
    detail: (text: string) => string,
    { last = false, veterans = false } = {},
  ): AllTimeAward => {
    let rows: StatRow[] = stats.get(stat)!;
    if (veterans) rows = rows.filter((r) => seasonsOf(r.manager) > 1);
    if (last) rows = [...rows].reverse();
    const top = rows.filter((r) => r.text === rows[0].text);
    const next = rows.find((r) => r.text !== rows[0].text);
    return {
      id,
      title,
      blurb,
      winner: top.map((r) => r.manager).join(" and "),
      detail: detail(top[0].text),
      runnerUp: next ? `${next.manager}, ${next.text}` : "",
    };
  };

  const out = [
    award("luckiest", "Luckiest Manager", "Wins his scores didn't earn.", "luck", (t) => `${t} wins of luck`),
    award(
      "unluckiest",
      "Unluckiest Manager",
      "Allowed to complain about the schedule.",
      "luck",
      (t) => `${t.replace("-", "−")} wins of luck`,
      { last: true },
    ),
    award(
      "if-man",
      'The "If" Man',
      "Losses his own bench would have won.",
      "thrown-away",
      (t) => `${t} losses the best lineup would have won`,
    ),
    award(
      "lineup",
      "Lineup Genius",
      "Gets the most out of his roster (two seasons or more).",
      "efficiency",
      (t) => `${t} of the points his best lineups had`,
      { veterans: true },
    ),
    award(
      "laziest",
      "Laziest Manager",
      "Starters who scored nothing, empty spots included.",
      "duds",
      (t) => `${t} starters who got him nothing`,
    ),
    award("waiver-warrior", "Waiver Wire Warrior", "Lives on the wire.", "pickups", (t) => `${t} pickups`),
    award(
      "overthinker",
      "Biggest Overthinker",
      "Different players in his lineup, added up over every season.",
      "players-used",
      (t) => `${t} players started`,
    ),
    award("trader", "Trade Addict", "Can't leave a roster alone.", "trades", (t) => `${t} trades`),
  ];

  // The most FAAB spent on someone who gave the least back. Bids started in 2025.
  const totals = new Map(
    starterSeasons(teamWeeks(history, seasons)).map((f) => [`${f.year}|${f.manager}|${f.id}`, f.points]),
  );
  const bids = seasons
    .flatMap((s) =>
      s.log
        .filter((m) => typeof m[3] === "number")
        .map((m) => {
          const id = Object.keys(s.players).find((x) => s.players[x][0] === m[2]);
          return {
            year: s.year,
            manager: m[1],
            player: m[2],
            bid: m[3] as number,
            points: totals.get(`${s.year}|${m[1]}|${id}`) ?? 0,
          };
        }),
    )
    .sort((x, y) => y.bid - y.points - (x.bid - x.points));
  const say = (b: (typeof bids)[number]) =>
    `${b.player} for $${b.bid} in ${b.year}, ${b.points ? `${b.points.toFixed(2)} points as a starter` : "never started"}`;
  if (bids.length > 1)
    out.push({
      id: "worst-pickup",
      title: "Worst Waiver Pickup",
      blurb: "FAAB spent, nothing back (bids started in 2025).",
      winner: bids[0].manager,
      detail: say(bids[0]),
      runnerUp: `${bids[1].manager}, ${say(bids[1])}`,
    });
  return out;
}
