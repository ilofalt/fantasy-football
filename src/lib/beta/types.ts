// Types for the Yahoo-replacement beta (/beta.html). Everything here is
// separate from the live league pages, which keep showing Yahoo's lineups.
// The beta's league state lives in its own DynamoDB item and never touches Yahoo.

export type Pos = "QB" | "RB" | "WR" | "TE" | "K" | "DEF";
export const POSITIONS: readonly Pos[] = ["QB", "RB", "WR", "TE", "K", "DEF"];

export interface BetaPlayer {
  /** playerKey(name, team), e.g. "joe burrow|CIN". */
  id: string;
  name: string;
  pos: Pos;
  /** Yahoo-style team abbreviation. */
  team: string;
}

/** A player on a team, with the lineup slot he sits in. */
export interface RosterEntry extends BetaPlayer {
  /** QB, RB, WR, TE, W/R/T, K, DEF, BN or IR. */
  slot: string;
}

/** "fun": a postseason game between two teams that already have their places; it counts for nothing. */
export type Bracket = "playoffs" | "toiletbowl" | "fun";
/** Two managers, the postseason bracket, and for a placement game the place the winner takes. */
export type Game = [string, string, Bracket?, number?];

export interface BetaTeam {
  manager: string;
  /** FAAB dollars left. */
  faab: number;
  roster: RosterEntry[];
  /** Draft picks owned, e.g. "2027 R3 (Daniel)". */
  picks: string[];
  /** Record carried over from Yahoo when the beta started. */
  base: { w: number; l: number; t: number };
}

/** A waiver claim. Bids stay hidden from everyone but the bidder until it processes. */
export interface Claim {
  id: string;
  manager: string;
  player: BetaPlayer;
  bid: number;
  /** Who to drop if the roster is full when the claim wins. */
  dropId: string | null;
  toIr: boolean;
  createdAt: number;
  /** Where this sits in the manager's own list of claims (0 is first). Earlier claims are settled first. */
  priority?: number;
}

export interface TradeAssets {
  players: string[];
  picks: string[];
  faab: number;
}

/** One direction of a trade: what `from` sends to `to`. */
export interface TradeLeg extends TradeAssets {
  from: string;
  to: string;
}

export type TradeStatus = "proposed" | "review" | "completed" | "rejected" | "cancelled" | "vetoed" | "failed";

export interface BetaTrade {
  id: string;
  from: string;
  to: string;
  /** What `from` sends. */
  give: TradeAssets;
  /** What `to` sends. */
  get: TradeAssets;
  /** Players each side drops to make room. */
  fromDrops: string[];
  toDrops: string[];
  note: string;
  status: TradeStatus;
  createdAt: number;
  /** When the commissioner's veto window ends and the trade goes through. */
  reviewUntil?: number;
  resolvedAt?: number;
  reason?: string;
  /** Player names, kept so history still reads after the players move. */
  names: Record<string, string>;
  // Three-way trades (Dec 2026) added the fields below. Every trade made since has them; older trades
  // don't, so read a trade through partiesOf, legsOf and dropsOf in engine.ts, never these directly.
  // On newer trades `from` is still the proposer, `to` the first other team, and give/get the
  // proposer's whole outgoing and incoming side.
  /** Everyone in the trade (two or three teams), the proposer first. */
  parties?: string[];
  /** Who sends what to whom. */
  legs?: TradeLeg[];
  /** The teams (besides the proposer) that have accepted so far. */
  accepted?: string[];
  /** Players each team drops to make room. */
  drops?: Record<string, string[]>;
  /** The offer this one counters (that offer was turned down when this was sent). */
  counterOf?: string;
  /**
   * The review is over, but a team doesn't have room for everyone coming in (it added a player after saying yes):
   * the trade waits for those teams to drop someone until `until`, then falls through.
   */
  room?: { until: number; managers: string[] };
  /**
   * The trade's private thread, oldest first: only its teams see it. The offer's note starts it, a
   * counter carries it on with the counter's comment, and a "no" can say why. Older trades have only `note`
   * (read a thread through threadOf in engine.ts).
   */
  messages?: TradeMessage[];
}

export interface TradeMessage {
  at: number;
  manager: string;
  text: string;
  /** The offer was countered or turned down at this point (the text is the comment that went with it). */
  kind?: "counter" | "reject";
}

export interface LogEntry {
  at: number;
  kind: "add" | "drop" | "claim" | "waiver" | "trade" | "lineup" | "commish" | "score";
  text: string;
  /** What the move changed, so the commissioner can undo it (adds, drops, waiver wins, trades, roster edits). */
  undo?: MoveUndo;
  /** The commissioner undid this move. */
  undone?: true;
  /** A waiver win: the managers whose claims on the same player lost to it (for their inboxes). */
  losers?: string[];
  /** A waiver win: every claim on the player, the winner's first and the rest highest first; `why` for one that failed. */
  bids?: { manager: string; bid: number; why?: string }[];
}

/** How one of a manager's claims went when waivers settled. */
export interface ClaimResult {
  player: BetaPlayer;
  bid: number;
  outcome: "won" | "lost" | "failed";
  /** Lost: who got him and for how much. Failed: why. */
  why?: string;
  /** Won: who he dropped for him. */
  dropped?: string;
}

/** One manager's claims from one waiver run, in the order he ranked them. Private to him. */
export interface WaiverRun {
  at: number;
  results: ClaimResult[];
}

export interface MoveUndo {
  /** Each player who changed hands: where he was (null = nobody's), the slot he had, and where he went. */
  players: { player: BetaPlayer; slot: string; from: string | null; to: string | null }[];
  /** FAAB each manager gained (or lost, negative). */
  faab: Record<string, number>;
  picks: { pick: string; from: string; to: string }[];
}

/**
 * Weekly waivers: once an NFL team's game kicks off, every player on it who isn't on a roster goes on
 * waivers until Tuesday night.
 */
export interface WeeklyWaivers {
  week: number;
  /** Tuesday night after the week's last game (epoch ms). */
  until: number;
  /** NFL teams that have kicked off. */
  teams: string[];
  /** Second Season, after the cut to 7: every NFL player is on waivers until `until`, whatever his team. */
  all?: true;
}

/** Keeper picks for next season. The commissioner opens them and sets how many each team can keep. */
export interface KeeperState {
  open: boolean;
  limit: number;
  /** Player ids by manager. */
  picks: Record<string, string[]>;
}

/** A finished season, kept when the next one starts. */
export interface SeasonArchive {
  season: number;
  standings: { manager: string; w: number; l: number; t: number; pf: number }[];
  scores: Record<string, Record<string, number>>;
  matchups: Record<string, Game[]>;
  keepers: Record<string, string[]>;
}

export interface Notice {
  id: string;
  at: number;
  title: string;
  /** One line each, e.g. "Bhayshul Tuten (Isaiah): 14.40 → 14.50 (Rec Yds 45 → 46)". */
  items: string[];
}

export interface Adjustment {
  week: number;
  manager: string;
  delta: number;
  note: string;
  at: number;
}

export interface BetaSettings {
  /** Commissioner's veto window on accepted trades, in hours. 0 skips review. */
  tradeReviewHours: number;
  /**
   * The last day trades can be made (11:59 PM Mountain): "2026-11-21", "none" for no deadline, or null for the
   * usual one, Yahoo's: the Saturday after Thanksgiving (tradeDeadline in rules.ts). Second Season has none.
   */
  tradeDeadline: string | null;
  /** True while games are on: nobody can change lineups. */
  lineupsLocked: boolean;
}

/** Second Season: the league's game over the real NFL playoffs (see rules.ts and second.ts). */
/** A playoff round's NFL games, team by team: the opponent, home or away, and the kickoff (ISO). */
export type RoundGames = Record<string, { opp: string; home: boolean; start: string }>;

export interface SecondSeason {
  /** Its rosters are everyone's final Yahoo ones. Until Week 17 is final they're the ones it started with (see rollOver). */
  rolled?: true;
  /** Its teams have their Yahoo kickers and defenses. Missing on a league started before those counted. */
  kickers?: true;
  /** When teams are cut to their 7 starters (epoch ms), and whether that has happened. */
  keepUntil: number;
  cut: boolean;
  /**
   * The NFL's 14 playoff teams and the two with a first-round bye. Not `final` until its regular season ends:
   * until then `out` has the teams that can't make it anymore, as ESPN marks them.
   */
  field?: { teams: string[]; byes: string[]; final: boolean; out?: string[] };
  /** NFL teams knocked out in the playoffs so far. */
  out?: string[];
  /**
   * Each round's NFL games (by its week, then team) as ESPN lists them once the matchups are set, so
   * every player shows when and where he plays before the live-scores file moves on to the round.
   */
  games?: Record<string, RoundGames>;
  /** The bracket: managers in the order they were drawn. The Wild Card round pairs them 1 vs 12, 2 vs 11 and so on. */
  draw?: string[];
  /**
   * Everyone ranked by the Wild Card round once it's over: its winners, then its losers, each by points. The
   * first 8 (the winners and the best losers) play on, seeded in this order. The best losers trade places if
   * one would otherwise meet the manager who just beat them.
   */
  seeds?: string[];
  /** Managers who have lost, and the round (its week) they lost in. Their players went to waivers. */
  gone?: Record<string, number>;
  /** The FAAB bonuses each manager has been paid (BONUSES). */
  earned: Record<string, string[]>;
  /** The last round managers were told about their eliminated players. */
  nudged?: number;
  /** Notes sent about the waivers after the cut: 1 when they opened, 2 for the reminder on the night they clear. */
  waiverNotes?: number;
  /** The Super Bowl is scored. */
  done?: true;
}

export interface BetaState {
  /** Set only in Second Season's own league, never in the beta's. */
  ss?: SecondSeason;
  season: number;
  week: number;
  settings: BetaSettings;
  teams: Record<string, BetaTeam>;
  /** Each manager's last few waiver runs, newest first: what he won, lost and why claims failed. Private. */
  waiverRuns?: Record<string, WaiverRun[]>;
  /** Dropped players, claimable by waiver until `until` (epoch ms). */
  onWaivers: Record<string, { player: BetaPlayer; until: number }>;
  /** Everyone who has played this week and isn't on a team, on waivers until Tuesday night. */
  weekly?: WeeklyWaivers;
  keepers?: KeeperState;
  /** Finished seasons, oldest first. */
  archive?: SeasonArchive[];
  /** The picks each team held for this season's draft (in person), kept when the season starts. */
  draft?: { year: number; picks: Record<string, string[]> };
  claims: Claim[];
  /** Continual rolling list: first has priority on tied bids. */
  waiverPriority: string[];
  trades: BetaTrade[];
  /** Pairings per week, as [manager, manager] (a week not listed has no games). */
  matchups: Record<string, Game[]>;
  /** Final scores for finished weeks, before commissioner adjustments. */
  scores: Record<string, Record<string, number>>;
  /** Players each manager has put on the trade block: manager, then player ids. */
  block?: Record<string, string[]>;
  /**
   * Points locked in for the current week as each NFL game ends: week, then manager, then player id.
   * They follow ESPN's re-checks until the week goes final.
   */
  frozen?: Record<string, Record<string, Record<string, number>>>;
  /** Weeks the beta scored itself that still take the NFL's stat corrections (see applyCorrections). */
  correcting?: Record<string, true>;
  /** League-wide alerts every manager sees until they dismiss them (stat corrections), newest last. */
  notices?: Notice[];
  /** Each team's lineup and player points for a finished week, saved when the week goes final: week, then manager. */
  boxes?: Record<string, Record<string, BoxEntry[]>>;
  adjustments: Adjustment[];
  log: LogEntry[];
}

/** The shape of public/beta/seed.json, used to start the beta from the site's own roster data. */
export interface BetaSeed {
  season: number;
  week: number;
  teams: Record<string, { faab: number; record: { w: number; l: number; t: number }; roster: RosterEntry[] }>;
  matchups: Record<string, Game[]>;
}

/** A player in a finished week's box score, where he sat and what he scored (null when it wasn't recorded). */
export interface BoxEntry extends RosterEntry {
  points: number | null;
  /** Short stat line, e.g. "212 Pass Yds, 2 Pass TD". */
  line?: string;
}

/** Weeks 1-14 are the regular season; 15-17 the playoffs and Toilet Bowl (src/lib/season/config.ts). */
export { LAST_WEEK, REGULAR_SEASON_WEEKS } from "@/lib/season/config";

/** The most players a team can have: 14 active (9 starters and 5 bench) plus one on IR. */
export const ROSTER_SIZE = 15;
export const ACTIVE_SIZE = 14;
export const FAAB_BUDGET = 100;
export const WAIVER_PERIOD_MS = 2 * 24 * 60 * 60 * 1000;
export const TRADE_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;
/** How long a team has to make room for a trade once its review is over. */
export const TRADE_ROOM_MS = 24 * 60 * 60 * 1000;
/** How long an offer that didn't go through (turned down, withdrawn, expired, vetoed, fell through) stays listed. */
export const TRADE_KEEP_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_LOG = 300;

/** Starting lineup slots, in display order. */
export const STARTER_SLOTS = ["QB", "RB", "RB", "WR", "WR", "TE", "W/R/T", "K", "DEF"] as const;
export const SLOT_LIMITS: Record<string, number> = {
  QB: 1,
  RB: 2,
  WR: 2,
  TE: 1,
  "W/R/T": 1,
  K: 1,
  DEF: 1,
  // The bench takes anyone who isn't starting, so a starter can always be benched (leaving his
  // spot empty). The 14-player active limit is what keeps it from growing.
  BN: 15,
  IR: 1,
};
export const SLOT_ORDER = ["QB", "RB", "WR", "TE", "W/R/T", "K", "DEF", "BN", "IR"] as const;

export const ELIGIBLE: Record<string, readonly Pos[]> = {
  QB: ["QB"],
  RB: ["RB"],
  WR: ["WR"],
  TE: ["TE"],
  "W/R/T": ["RB", "WR", "TE"],
  K: ["K"],
  DEF: ["DEF"],
  BN: POSITIONS,
  IR: POSITIONS,
};

/** What the client gets back for the beta's state: everything, minus other managers' waiver bids. */
export interface BetaView {
  me: string;
  commissioner: boolean;
  /** Goes up by one with every saved change, so the page can tell a newer state from an older one. */
  version: number;
  state: BetaState | null;
}
