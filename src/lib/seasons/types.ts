// A finished season's lineups, draft and trades (public/seasons/<year>.json), taken from that year's Yahoo
// league. Its size is why it's fetched when Previous Seasons is opened instead of being part of the app.
// Points are Yahoo's, under the scoring the league had that year.

/** [player id, lineup slot, points, projected, his NFL team that week, his stat line] */
export type SeasonPlayer = [id: string, slot: string, points: number, projected: number, nflTeam: string, line: string];

export interface SeasonTeam {
  manager: string;
  /** His starters' total, on a week without a game too. */
  points: number;
  players: SeasonPlayer[];
}

/**
 * One pickup, drop, or both. Newest first.
 * how: what he bid, "W" for a waiver claim without bids, "FA" for a free agent ("" when he only dropped someone).
 */
export type SeasonMove = [date: string, manager: string, added: string, how: number | "W" | "FA" | "", dropped: string];

/** An NFL game's final score: [away, its points, home, its points]. */
export type NflScore = [away: string, awayPoints: number, home: string, homePoints: number];

export interface SeasonData {
  year: number;
  /** Pickups each manager made. */
  moves: Record<string, number>;
  /** By Yahoo's player id: name, position, picture ("" if there's none). */
  players: Record<string, [name: string, position: string, image: string]>;
  /** nfl: every NFL game that week (not there for the season being played). */
  weeks: { week: number; nfl?: NflScore[]; teams: SeasonTeam[] }[];
  log: SeasonMove[];
  draft: [round: number, pick: number, player: string, manager: string][];
  /** What each side got. */
  trades: {
    date: string;
    /** The last week it counts, when it isn't the season's last. */
    through?: number;
    sides: { manager: string; players: string[] }[];
  }[];
}
