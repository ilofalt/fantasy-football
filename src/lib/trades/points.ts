import { findInWeek, splitPosition } from "@/lib/weekly/players";
import type { WeekData } from "@/lib/weekly/types";
import type { Trade, TradedPlayer, TradeSide } from "./types";

// A trade's points since it happened, worked out from the weekly files (Yahoo's final points for every
// rostered player) and the NFL schedule (byes). Only weeks the files can't give are written by hand:
// weeks before the first file, and weeks a traded player wasn't on anyone's roster.

export interface TradedPlayerSource extends Omit<TradedPlayer, "weeklyPointsSinceTrade"> {
  /**
   * Points for weeks the weekly files can't give, by week: before the first file (Week 1), or a week he
   * wasn't on anyone's roster (dropped, on waivers). 0 if he didn't play. Every other week comes from the files.
   */
  points?: Record<number, number>;
}

export interface TradeSource extends Omit<Trade, "weeksCounted" | "sides"> {
  /** The first NFL week each player could score for his new team. Every week from here through the newest weekly file counts. */
  fromWeek: number;
  /** The last week that counts, when it isn't the newest: a trade with a side playing a Week 17 game just for fun ends in Week 16, for both sides. */
  toWeek?: number;
  sides: [{ manager: string; received: TradedPlayerSource[] }, { manager: string; received: TradedPlayerSource[] }];
}

/** Whether an NFL team had a bye that week. */
export type IsBye = (team: string, week: number) => boolean;

/** The weeks a trade counts: its first week through the newest weekly file, or its `toWeek` if that's sooner. */
export function weeksCounted(t: Pick<TradeSource, "fromWeek" | "toWeek">, weeks: readonly WeekData[]): number[] {
  const newest = weeks.reduce((m, w) => Math.max(m, w.week), 0);
  const last = Math.min(newest, t.toWeek ?? newest);
  return Array.from({ length: Math.max(0, last - t.fromWeek + 1) }, (_, i) => t.fromWeek + i);
}

/** One player's points in one counted week: null for a bye, undefined if nothing says (see missingWeeks). */
function weekPoints(
  p: TradedPlayerSource,
  week: number,
  weeks: readonly WeekData[],
  isBye: IsBye,
): number | null | undefined {
  if (p.points?.[week] !== undefined) return p.points[week];
  const found = findInWeek(
    weeks.find((w) => w.week === week),
    p.name,
    p.position,
  );
  // His NFL team that week: the file's, since a player can change teams after the trade.
  const team = found?.nflTeam ?? splitPosition(p.position).team;
  if (team && isBye(team, week)) return null;
  return found?.points;
}

/** The trade as the tracker shows it, with every counted week's points filled in. */
export function withPoints(t: TradeSource, weeks: readonly WeekData[], isBye: IsBye): Trade {
  const counted = weeksCounted(t, weeks);
  const side = (s: TradeSource["sides"][number]): TradeSide => ({
    manager: s.manager,
    received: s.received.map(({ points: _hand, ...p }) => ({
      ...p,
      // A week with no number at all counts as 0 here; the content test (missingWeeks) catches it.
      weeklyPointsSinceTrade: counted.map((wk) => {
        const v = weekPoints({ ...p, points: _hand }, wk, weeks, isBye);
        return v === undefined ? 0 : v;
      }),
    })),
  });
  const { sides, ...rest } = t;
  delete (rest as Partial<TradeSource>).fromWeek;
  delete (rest as Partial<TradeSource>).toWeek;
  return { ...rest, weeksCounted: counted, sides: [side(sides[0]), side(sides[1])] };
}

/** "DJ Moore, Week 13" for every counted week a traded player has no number for. The content test lists these. */
export function missingWeeks(t: TradeSource, weeks: readonly WeekData[], isBye: IsBye): string[] {
  return weeksCounted(t, weeks).flatMap((wk) =>
    t.sides.flatMap((s) =>
      s.received.filter((p) => weekPoints(p, wk, weeks, isBye) === undefined).map((p) => `${p.name}, Week ${wk}`),
    ),
  );
}
