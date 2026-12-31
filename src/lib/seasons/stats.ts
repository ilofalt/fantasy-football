import type { GameType, History } from "@/lib/history/types";
import { isStarter } from "./seasons";
import type { SeasonData, SeasonPlayer } from "./types";

// Every stat on Previous Seasons, worked out from the seasons' own lineups, drafts and moves. All of it takes a
// list of seasons, so one season and "All-time" are the same sums over more weeks.

const round2 = (n: number) => Math.round(n * 100) / 100;
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

/** One manager's week. */
export interface TeamWeek {
  year: number;
  week: number;
  manager: string;
  points: number;
  projected: number;
  /** What his best lineup would have scored (nobody from IR). */
  perfect: number;
  bench: number;
  players: SeasonPlayer[];
  /** What everyone else scored that week. */
  field: number[];
  /** null on a week without a game. */
  game: { opponent: string; points: number; type: GameType } | null;
}

/** The most a roster could have scored: QB, 2 RB, 2 WR, TE, a flex, K and DEF. */
export function perfectLineup(players: SeasonPlayer[], position: (id: string) => string): number {
  const pool = players.filter((p) => p[1] !== "IR").sort((a, b) => b[2] - a[2]);
  // Where he started that week beats where Yahoo lists him now (Taysom Hill was a tight end).
  const at = (p: SeasonPlayer) => (["BN", "W/R/T"].includes(p[1]) ? position(p[0]) : p[1]);
  const used = new Set<string>();
  let total = 0;
  const take = (positions: string[], count: number) => {
    for (const p of pool.filter((x) => positions.includes(at(x)) && !used.has(x[0])).slice(0, count)) {
      used.add(p[0]);
      total += p[2];
    }
  };
  take(["QB"], 1);
  take(["RB"], 2);
  take(["WR"], 2);
  take(["TE"], 1);
  take(["RB", "WR", "TE"], 1);
  take(["K"], 1);
  take(["DEF"], 1);
  return round2(total);
}

export function teamWeeks(history: History, seasons: SeasonData[]): TeamWeek[] {
  // Oldest season first, so a streak can run from one into the next.
  return [...seasons]
    .sort((a, b) => a.year - b.year)
    .flatMap((data) => {
      const games = history.games.filter((g) => g.year === data.year);
      return data.weeks.flatMap((w) =>
        w.teams.map((t): TeamWeek => {
          const g = games.find((x) => x.week === w.week && (x.a === t.manager || x.b === t.manager));
          const starters = t.players.filter(isStarter);
          return {
            year: data.year,
            week: w.week,
            manager: t.manager,
            points: t.points,
            projected: round2(sum(starters.map((p) => p[3]))),
            // Never less than he really scored, if his flex was a man Yahoo now lists somewhere else.
            perfect: Math.max(
              t.points,
              perfectLineup(t.players, (id) => data.players[id][1]),
            ),
            bench: round2(sum(t.players.filter((p) => p[1] === "BN").map((p) => p[2]))),
            players: t.players,
            field: w.teams.filter((x) => x !== t).map((x) => x.points),
            game: g
              ? g.a === t.manager
                ? { opponent: g.b, points: g.bScore, type: g.type }
                : { opponent: g.a, points: g.aScore, type: g.type }
              : null,
          };
        }),
      );
    });
}

export interface StatRow {
  manager: string;
  value: number;
  text: string;
}

export interface Stat {
  id: string;
  group: string;
  label: string;
  /** What it counts, in a line. */
  about: string;
  /** Best first. */
  rows: StatRow[];
}

export const POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"] as const;
const pts = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = (n: number) => String(Math.round(n));
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`;

/** The longest run of weeks that pass, in order. */
function longest(weeks: TeamWeek[], ok: (w: TeamWeek) => boolean): number {
  let best = 0;
  let run = 0;
  for (const w of weeks) {
    run = ok(w) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

const won = (w: TeamWeek) => !!w.game && w.points > w.game.points;
const lost = (w: TeamWeek) => !!w.game && w.points < w.game.points;

/** How a manager came to have a player that season. */
export function originOf(seasons: SeasonData[], year: number, manager: string, id: string) {
  const s = seasons.find((x) => x.year === year)!;
  const name = s.players[id][0];
  // Drafted, traded away and got back is still his pick.
  if (s.draft.some((d) => d[2] === name && d[3] === manager)) return "draft";
  return s.trades.some((t) => t.sides.some((x) => x.manager === manager && x.players.includes(name)))
    ? "trade"
    : "pickup";
}

/** Every manager stat, ranked. Regular season, so everyone in a season has the same number of games. */
export function managerStats(history: History, seasons: SeasonData[]): Stat[] {
  const all = teamWeeks(history, seasons);
  const regular = all.filter((w) => w.game?.type === "regular");
  const managers = [...new Set(all.map((w) => w.manager))];
  const by = new Map(managers.map((m) => [m, regular.filter((w) => w.manager === m)]));
  const everyWeek = new Map(managers.map((m) => [m, all.filter((w) => w.manager === m)]));
  const positionOf = new Map(seasons.map((s) => [s.year, s.players]));

  const stats: Stat[] = [];
  const add = (
    group: string,
    id: string,
    label: string,
    about: string,
    value: (weeks: TeamWeek[], manager: string) => number,
    text: (n: number, weeks: TeamWeek[], manager: string) => string = pts,
    low = false,
  ) => {
    const rows = managers
      .map((manager) => {
        const weeks = by.get(manager)!;
        const n = value(weeks, manager);
        return { manager, value: n, text: text(n, weeks, manager) };
      })
      .sort((a, b) => (low ? a.value - b.value : b.value - a.value) || a.manager.localeCompare(b.manager));
    stats.push({ id, group, label, about, rows });
  };

  const avg = (ns: number[]) => (ns.length ? sum(ns) / ns.length : 0);
  const allPlay = (w: TeamWeek) => ({
    wins: w.field.filter((p) => w.points > p).length + w.field.filter((p) => p === w.points).length / 2,
    games: w.field.length,
  });
  const expected = (weeks: TeamWeek[]) => sum(weeks.map((w) => allPlay(w).wins / allPlay(w).games));

  // Results
  add(
    "Results",
    "wins",
    "Record",
    "Regular-season wins and losses, by winning percentage.",
    (ws) => ws.filter(won).length / (ws.length || 1),
    (_, ws) => {
      const ties = ws.length - ws.filter(won).length - ws.filter(lost).length;
      return `${ws.filter(won).length}-${ws.filter(lost).length}${ties ? `-${ties}` : ""}`;
    },
  );
  add(
    "Results",
    "all-play",
    "All-play record",
    "His record if he'd played every team every week.",
    (ws) => expected(ws) / (ws.length || 1),
    (n, ws) => {
      const wins = sum(ws.map((w) => allPlay(w).wins));
      return `${wins}-${sum(ws.map((w) => allPlay(w).games)) - wins} (${pct(n)})`;
    },
  );
  add(
    "Results",
    "luck",
    "Luck",
    "Wins above or below what his scores deserved against an average opponent.",
    (ws) => ws.filter(won).length - expected(ws),
    signed,
  );
  add(
    "Results",
    "win-streak",
    "Longest winning streak",
    "Regular-season games in a row.",
    (ws) => longest(ws, won),
    whole,
  );
  add(
    "Results",
    "losing-streak",
    "Longest losing streak",
    "Regular-season games in a row. Longest first.",
    (ws) => longest(ws, lost),
    whole,
  );
  const close = (w: TeamWeek) => Math.abs(w.points - w.game!.points) < 10;
  add(
    "Results",
    "close-games",
    "Close games",
    "Record in games decided by less than 10, by games won.",
    (ws) => ws.filter((w) => close(w) && won(w)).length,
    (_, ws) => `${ws.filter((w) => close(w) && won(w)).length}-${ws.filter((w) => close(w) && lost(w)).length}`,
  );
  add(
    "Results",
    "average-margin",
    "Average margin",
    "How much he won or lost by, on average.",
    (ws) => avg(ws.map((w) => w.points - w.game!.points)),
    signed,
  );

  // Scoring
  add("Scoring", "points", "Points", "Regular-season points.", (ws) => round2(sum(ws.map((w) => w.points))));
  add("Scoring", "average", "Points a game", "Regular-season average.", (ws) => avg(ws.map((w) => w.points)));
  add("Scoring", "points-against", "Points against", "What his opponents scored on him. Most first.", (ws) =>
    round2(sum(ws.map((w) => w.game!.points))),
  );
  add("Scoring", "best-week", "Best week", "His highest regular-season score.", (ws) =>
    Math.max(0, ...ws.map((w) => w.points)),
  );
  add("Scoring", "worst-week", "Worst week", "His lowest regular-season score. Highest first.", (ws) =>
    ws.length ? Math.min(...ws.map((w) => w.points)) : 0,
  );
  add(
    "Scoring",
    "top-scores",
    "Weeks with the top score",
    "Regular-season weeks he outscored the whole league.",
    (ws) => ws.filter((w) => w.points > Math.max(...w.field)).length,
    whole,
  );
  add(
    "Scoring",
    "low-scores",
    "Weeks with the lowest score",
    "Regular-season weeks everybody outscored him. Most first.",
    (ws) => ws.filter((w) => w.points < Math.min(...w.field)).length,
    whole,
  );
  add(
    "Scoring",
    "swing",
    "Steadiest scorer",
    "How far a typical week was from his average. Smallest first.",
    (ws) => {
      const mean = avg(ws.map((w) => w.points));
      return Math.sqrt(avg(ws.map((w) => (w.points - mean) ** 2)));
    },
    (n) => `±${n.toFixed(1)}`,
    true,
  );
  add(
    "Scoring",
    "projection",
    "Against the projections",
    "Points above or below Yahoo's projections, per game.",
    (ws) => avg(ws.map((w) => w.points - w.projected)),
    signed,
  );

  // Lineups
  add(
    "Lineups",
    "efficiency",
    "Lineup efficiency",
    "The share of the points his best lineups could have scored.",
    (ws) => sum(ws.map((w) => w.points)) / (sum(ws.map((w) => w.perfect)) || 1),
    pct,
  );
  add(
    "Lineups",
    "left-on-bench",
    "Points left on the bench",
    "What his best lineups would have added. Most first.",
    (ws) => round2(sum(ws.map((w) => w.perfect - w.points))),
  );
  add(
    "Lineups",
    "thrown-away",
    "Losses his bench would have won",
    "Games he lost that his best lineup would have won. Most first.",
    (ws) => ws.filter((w) => lost(w) && w.perfect > w.game!.points).length,
    whole,
  );
  add(
    "Lineups",
    "perfect-weeks",
    "Perfect lineups",
    "Weeks nobody on his bench would have helped.",
    (ws) => ws.filter((w) => w.perfect - w.points < 0.005).length,
    whole,
  );
  add("Lineups", "bench-points", "Bench points", "Everything his bench scored.", (ws) =>
    round2(sum(ws.map((w) => w.bench))),
  );
  add(
    "Lineups",
    "duds",
    "Starters who got him nothing",
    "Starters who scored 0 or less, empty spots included. Most first.",
    (ws) =>
      sum(
        ws.map((w) => {
          const starters = w.players.filter(isStarter);
          return starters.filter((p) => p[2] <= 0).length + Math.max(0, 9 - starters.length);
        }),
      ),
    whole,
  );

  // Positions
  for (const position of POSITIONS)
    add(
      "Positions",
      `position-${position.toLowerCase()}`,
      `${position} points`,
      `What his starting ${position === "DEF" ? "defenses" : `${position}s`} scored, flex included.`,
      (ws) =>
        round2(
          sum(
            ws.flatMap((w) =>
              w.players.filter((p) => isStarter(p) && positionOf.get(w.year)![p[0]][1] === position).map((p) => p[2]),
            ),
          ),
        ),
    );

  // Building the team
  const originCache = new Map<string, string>();
  const from = (w: TeamWeek, p: SeasonPlayer) => {
    const key = `${w.year}|${w.manager}|${p[0]}`;
    if (!originCache.has(key)) originCache.set(key, originOf(seasons, w.year, w.manager, p[0]));
    return originCache.get(key);
  };
  const fromPoints = (kind: string) => (ws: TeamWeek[]) =>
    round2(sum(ws.flatMap((w) => w.players.filter((p) => isStarter(p) && from(w, p) === kind).map((p) => p[2]))));
  add(
    "Building the team",
    "draft-points",
    "Points from the draft",
    "What the players he drafted scored as his starters.",
    fromPoints("draft"),
  );
  add(
    "Building the team",
    "pickup-points",
    "Points from pickups",
    "What the players he picked up scored as his starters.",
    fromPoints("pickup"),
  );
  add(
    "Building the team",
    "trade-points",
    "Points from trades",
    "What the players he traded for scored as his starters.",
    fromPoints("trade"),
  );
  const count = (f: (s: SeasonData, m: string) => number) => (_: TeamWeek[], m: string) =>
    sum(seasons.map((s) => f(s, m)));
  add(
    "Building the team",
    "pickups",
    "Pickups",
    "Players added, all season.",
    count((s, m) => s.moves[m] ?? 0),
    whole,
  );
  add(
    "Building the team",
    "drops",
    "Drops",
    "Players let go, all season.",
    count((s, m) => s.log.filter((x) => x[1] === m && x[4]).length),
    whole,
  );
  add(
    "Building the team",
    "trades",
    "Trades",
    "Trades made, all season.",
    count((s, m) => s.trades.filter((t) => t.sides.some((x) => x.manager === m)).length),
    whole,
  );
  add(
    "Building the team",
    "players-used",
    "Players started",
    "Different players in his lineup, all season.",
    (_, m) =>
      sum(
        seasons.map(
          (s) =>
            new Set(
              everyWeek
                .get(m)!
                .filter((w) => w.year === s.year)
                .flatMap((w) => w.players.filter(isStarter).map((p) => p[0])),
            ).size,
        ),
      ),
    whole,
  );
  return stats;
}

/** One line of a record list: who, when and how much. */
export interface RecordRow {
  key: string;
  title: string;
  detail: string;
  text: string;
  player?: { year: number; id: string };
}

export interface RecordList {
  id: string;
  group: string;
  label: string;
  about: string;
  rows: RecordRow[];
}

/** The top of everything: single weeks, games, player seasons, the draft and the waiver wire. */
export function recordLists(history: History, seasons: SeasonData[], size = 10): RecordList[] {
  const many = seasons.length > 1;
  const when = (year: number, week: number) => (many ? `Week ${week}, ${year}` : `Week ${week}`);
  const weeks = teamWeeks(history, seasons);
  const lists: RecordList[] = [];
  const add = (group: string, id: string, label: string, about: string, rows: RecordRow[]) => {
    if (rows.length) lists.push({ id, group, label, about, rows: rows.slice(0, size) });
  };

  // Player weeks
  const entries = weeks.flatMap((w) => w.players.map((p) => ({ w, p })));
  const data = new Map(seasons.map((s) => [s.year, s]));
  const info = (year: number, id: string) => data.get(year)!.players[id];
  const playerRow = ({ w, p }: (typeof entries)[number], text = pts(p[2])): RecordRow => ({
    key: `${w.year}-${w.week}-${w.manager}-${p[0]}`,
    title: info(w.year, p[0])[0],
    detail: [`${when(w.year, w.week)} · ${w.manager}${isStarter(p) ? "" : ", on the bench"}`, p[5]]
      .filter(Boolean)
      .join(" · "),
    text,
    player: { year: w.year, id: p[0] },
  });
  const started = entries.filter((e) => isStarter(e.p));
  const desc = (a: (typeof entries)[number], b: (typeof entries)[number]) => b.p[2] - a.p[2];
  add(
    "Players",
    "player-weeks",
    "Biggest weeks",
    "The best games by anyone on a roster.",
    [...entries].sort(desc).map((e) => playerRow(e)),
  );
  for (const position of POSITIONS)
    add(
      "Players",
      `weeks-${position.toLowerCase()}`,
      `Biggest ${position} weeks`,
      `The best games by a ${position === "DEF" ? "defense" : position}.`,
      entries
        .filter((e) => info(e.w.year, e.p[0])[1] === position)
        .sort(desc)
        .map((e) => playerRow(e)),
    );
  add(
    "Players",
    "benchings",
    "Worst benchings",
    "The most anyone scored from a bench.",
    entries
      .filter((e) => e.p[1] === "BN")
      .sort(desc)
      .map((e) => playerRow(e)),
  );
  add(
    "Players",
    "worst-starts",
    "Worst starts",
    "The least a starter gave his manager.",
    [...started].sort((a, b) => a.p[2] - b.p[2]).map((e) => playerRow(e)),
  );
  add(
    "Players",
    "beat-projection",
    "Beat the projection by the most",
    "Starters who did far better than Yahoo expected.",
    [...started].sort((a, b) => b.p[2] - b.p[3] - (a.p[2] - a.p[3])).map((e) => playerRow(e, signed(e.p[2] - e.p[3]))),
  );
  add(
    "Players",
    "missed-projection",
    "Missed the projection by the most",
    "Starters who did far worse than Yahoo expected.",
    [...started].sort((a, b) => a.p[2] - a.p[3] - (b.p[2] - b.p[3])).map((e) => playerRow(e, signed(e.p[2] - e.p[3]))),
  );

  // Team weeks and games
  const teamRow = (w: TeamWeek, text: string, detail = ""): RecordRow => ({
    key: `${w.year}-${w.week}-${w.manager}`,
    title: w.manager,
    detail: [when(w.year, w.week), detail].filter(Boolean).join(" · "),
    text,
  });
  const played = weeks.filter((w) => w.game);
  const versus = (w: TeamWeek) =>
    `${won(w) ? "beat" : lost(w) ? "lost to" : "tied"} ${w.game!.opponent}, ${pts(w.points)} to ${pts(w.game!.points)}`;
  const sorted = (rows: TeamWeek[], f: (w: TeamWeek) => number) => [...rows].sort((a, b) => f(b) - f(a));
  add(
    "Games",
    "high-scores",
    "Highest scores",
    "Every game, playoffs and Toilet Bowl included.",
    sorted(played, (w) => w.points).map((w) => teamRow(w, pts(w.points), versus(w))),
  );
  add(
    "Games",
    "low-scores",
    "Lowest scores",
    "Every game, playoffs and Toilet Bowl included.",
    sorted(played, (w) => -w.points).map((w) => teamRow(w, pts(w.points), versus(w))),
  );
  add(
    "Games",
    "blowouts",
    "Biggest blowouts",
    "By how much the winner won.",
    sorted(played.filter(won), (w) => w.points - w.game!.points).map((w) =>
      teamRow(w, pts(w.points - w.game!.points), versus(w)),
    ),
  );
  add(
    "Games",
    "closest",
    "Closest games",
    "By how much the winner won.",
    sorted(played.filter(won), (w) => w.game!.points - w.points).map((w) =>
      teamRow(w, pts(w.points - w.game!.points), versus(w)),
    ),
  );
  add(
    "Games",
    "best-losses",
    "Highest losing scores",
    "The best scores that weren't enough.",
    sorted(played.filter(lost), (w) => w.points).map((w) => teamRow(w, pts(w.points), versus(w))),
  );
  add(
    "Games",
    "worst-wins",
    "Lowest winning scores",
    "The worst scores that got away with it.",
    sorted(played.filter(won), (w) => -w.points).map((w) => teamRow(w, pts(w.points), versus(w))),
  );
  add(
    "Games",
    "lineup-losses",
    "Lost by the lineup",
    "Losses his best lineup would have won, by points left on the bench.",
    sorted(
      played.filter((w) => lost(w) && w.perfect > w.game!.points),
      (w) => w.perfect - w.points,
    ).map((w) => teamRow(w, pts(round2(w.perfect - w.points)), `${versus(w)}; his best lineup had ${pts(w.perfect)}`)),
  );
  add(
    "Games",
    "best-rosters",
    "Best possible lineups",
    "The most a roster could have scored in a week.",
    sorted(weeks, (w) => w.perfect).map((w) => teamRow(w, pts(w.perfect), `scored ${pts(w.points)}`)),
  );
  add(
    "Games",
    "best-benches",
    "Highest-scoring benches",
    "Everything a bench scored in a week.",
    sorted(weeks, (w) => w.bench).map((w) => teamRow(w, pts(w.bench), `starters scored ${pts(w.points)}`)),
  );

  // Player seasons, the draft and the wire
  const totals = new Map<string, { year: number; manager: string; id: string; points: number; starts: number }>();
  for (const { w, p } of started) {
    const key = `${w.year}|${w.manager}|${p[0]}`;
    const t = totals.get(key) ?? { year: w.year, manager: w.manager, id: p[0], points: 0, starts: 0 };
    t.points = round2(t.points + p[2]);
    t.starts += 1;
    totals.set(key, t);
  }
  const roster = new Map<string, number>();
  for (const { w, p } of entries) {
    const key = `${w.year}|${info(w.year, p[0])[0]}`;
    roster.set(key, round2((roster.get(key) ?? 0) + p[2]));
  }
  const seasonRow = (t: { year: number; manager: string; id: string; points: number; starts: number }): RecordRow => ({
    key: `${t.year}-${t.manager}-${t.id}`,
    title: info(t.year, t.id)[0],
    detail: `${t.manager}${many ? `, ${t.year}` : ""} · ${t.starts} ${t.starts === 1 ? "start" : "starts"}`,
    text: pts(t.points),
    player: { year: t.year, id: t.id },
  });
  const best = [...totals.values()].sort((a, b) => b.points - a.points);
  add("Seasons", "player-seasons", "Best player seasons", "Points as one manager's starter.", best.map(seasonRow));
  for (const position of POSITIONS)
    add(
      "Seasons",
      `seasons-${position.toLowerCase()}`,
      `Best ${position} seasons`,
      "Points as one manager's starter.",
      best.filter((t) => info(t.year, t.id)[1] === position).map(seasonRow),
    );
  const drafted = (t: { year: number; manager: string; id: string }) =>
    data.get(t.year)!.draft.some((d) => d[2] === info(t.year, t.id)[0] && d[3] === t.manager);
  const traded = (t: { year: number; manager: string; id: string }) =>
    data
      .get(t.year)!
      .trades.some((x) => x.sides.some((s) => s.manager === t.manager && s.players.includes(info(t.year, t.id)[0])));
  add(
    "Draft and moves",
    "best-pickups",
    "Best pickups",
    "Points as a starter for a manager who neither drafted nor traded for him.",
    best.filter((t) => !drafted(t) && !traded(t)).map(seasonRow),
  );
  add(
    "Draft and moves",
    "best-trades",
    "Best players traded for",
    "Points as a starter for the manager who got him in a trade.",
    best.filter((t) => traded(t) && !drafted(t)).map(seasonRow),
  );

  const picks = seasons.flatMap((s) =>
    s.draft.map(([round, pick, player, manager]) => ({
      year: s.year,
      round,
      pick,
      player,
      manager,
      id: Object.keys(s.players).find((id) => s.players[id][0] === player),
      points: roster.get(`${s.year}|${player}`) ?? 0,
    })),
  );
  const pickRow = (p: (typeof picks)[number]): RecordRow => ({
    key: `${p.year}-${p.round}-${p.pick}`,
    title: p.player,
    detail: `Round ${p.round}, pick ${p.pick} · ${p.manager}${many ? `, ${p.year}` : ""}`,
    text: pts(p.points),
    player: p.id ? { year: p.year, id: p.id } : undefined,
  });
  add(
    "Draft and moves",
    "late-picks",
    "Best late picks",
    "Drafted in round 8 or later, by points on anyone's roster.",
    picks
      .filter((p) => p.round >= 8)
      .sort((a, b) => b.points - a.points)
      .map(pickRow),
  );
  add(
    "Draft and moves",
    "early-busts",
    "Worst early picks",
    "Drafted in the first three rounds, by points on anyone's roster.",
    picks
      .filter((p) => p.round <= 3)
      .sort((a, b) => a.points - b.points)
      .map(pickRow),
  );
  add(
    "Draft and moves",
    "biggest-bids",
    "Biggest waiver bids",
    "FAAB started in 2025. Before that, claims went by waiver order.",
    seasons
      .flatMap((s) => s.log.filter((m) => typeof m[3] === "number").map((m, i) => ({ s, m, i })))
      .sort((a, b) => (b.m[3] as number) - (a.m[3] as number))
      .map(({ s, m, i }) => {
        const id = Object.keys(s.players).find((x) => s.players[x][0] === m[2]);
        const t = id ? totals.get(`${s.year}|${m[1]}|${id}`) : undefined;
        return {
          key: `${s.year}-${i}-${m[2]}`,
          title: m[2],
          detail: `${m[1]} · ${m[0]}, ${s.year} · ${t ? `${pts(t.points)} in ${t.starts} ${t.starts === 1 ? "start" : "starts"}` : "never started him"}`,
          text: `$${m[3]}`,
          player: id ? { year: s.year, id } : undefined,
        };
      }),
  );
  return lists;
}

/** Each player's season: every week he was on a roster. */
export interface PlayerLog {
  key: string;
  year: number;
  id: string;
  name: string;
  position: string;
  /** On anyone's roster, bench included. */
  points: number;
  started: number;
  weeks: { week: number; manager: string; player: SeasonPlayer }[];
}

export function playerLogs(seasons: SeasonData[]): PlayerLog[] {
  return seasons
    .flatMap((s) => {
      const logs = new Map<string, PlayerLog>();
      for (const w of s.weeks)
        for (const t of w.teams)
          for (const p of t.players) {
            const [name, position] = s.players[p[0]];
            const log = logs.get(p[0]) ?? {
              key: `${s.year}-${p[0]}`,
              year: s.year,
              id: p[0],
              name,
              position,
              points: 0,
              started: 0,
              weeks: [],
            };
            log.points = round2(log.points + p[2]);
            if (isStarter(p)) log.started = round2(log.started + p[2]);
            log.weeks.push({ week: w.week, manager: t.manager, player: p });
            logs.set(p[0], log);
          }
      return [...logs.values()];
    })
    .sort((a, b) => b.points - a.points);
}
