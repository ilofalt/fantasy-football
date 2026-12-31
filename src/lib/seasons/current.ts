import type { Trade } from "@/lib/trades/types";
import type { WeekData } from "@/lib/weekly/types";
import type { SeasonData, SeasonMove, SeasonPlayer } from "./types";

/** This season's draft and moves (public/seasons/<year>-moves.json): the rest is already in the app. */
export interface CurrentMoves {
  year: number;
  /** "Aug 23" */
  draftDay: string;
  log: SeasonMove[];
  draft: SeasonData["draft"];
}

/** The season being played, through its last final week, in the same shape as a finished one. */
export function currentSeason(
  weeks: WeekData[],
  trades: (Pick<Trade, "date" | "sides"> & Partial<Pick<Trade, "weeksCounted">>)[],
  { year, log, draft }: CurrentMoves,
): SeasonData {
  const players: SeasonData["players"] = {};
  const moves: Record<string, number> = {};
  for (const m of log) if (m[2]) moves[m[1]] = (moves[m[1]] ?? 0) + 1;
  return {
    year,
    moves,
    players,
    weeks: [...weeks]
      .sort((a, b) => a.week - b.week)
      .map((w) => ({
        week: w.week,
        teams: w.teams.map((t) => ({
          manager: t.manager,
          points: t.points,
          players: t.players.map((p): SeasonPlayer => {
            const id = `${p.name}|${p.position}`;
            players[id] = [p.name, p.position, p.imageUrl ?? ""];
            return [id, p.slot, p.points, p.projected, p.nflTeam, p.line];
          }),
        })),
      })),
    log,
    draft,
    trades: trades.map((t) => ({
      date: t.date,
      through: t.weeksCounted?.at(-1),
      sides: t.sides.map((s) => ({ manager: s.manager, players: s.received.map((p) => p.name) })),
    })),
  };
}
