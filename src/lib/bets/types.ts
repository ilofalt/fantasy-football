// Side bets, paid in FAAB. A bet is one-on-one: the bettor picks a side and
// puts up an amount, and one other manager accepts it by taking the other side
// for the same amount, so FAAB only ever moves between the two of them. The
// kinds of bet are in kinds.ts: who wins a matchup, a spread, a team's score
// over or under a line, the week's top score, the title, the Toilet Bowl and
// the points race. Instead of accepting, that manager can counter with a
// different amount; from then on the bet is locked between the two of them,
// trading offers until one accepts. It settles itself from the final scores
// (lambda/auth/league.ts); the commissioner moves the FAAB in Yahoo by hand. A
// bet that lands exactly on its line is a push: settled with no winner, and no
// FAAB moves.

export const COMMISSIONER_TITLE = "Great and Powerful League Commissioner";
export const MAX_BET = 1000;

/**
 * open: waiting for someone to accept or counter.
 * countered: locked between the bettor and `taker`, who are trading offers.
 */
export type BetStatus = "open" | "countered" | "matched" | "settled" | "cancelled";

/** What a bet is on. Bets from before Dec 24, 2026 have no kind: they're all "winner". */
export type BetKind = "winner" | "spread" | "total" | "top" | "champion" | "toilet" | "season";

/** The bettor's side of a total or season bet (over or under the line), or of a yes-or-no bet. */
export type BetSide = "over" | "under" | "yes" | "no";

export interface Bet {
  id: string;
  week: number;
  /** Missing on the older bets: "winner". */
  kind?: BetKind;
  /** The matchup a winner, spread or total bet is about; "" for the others. */
  matchupId: string;
  /** The two managers in the matchup. A bet that isn't about a matchup has its manager twice. */
  teams: [string, string];
  /**
   * The team the bettor says will win (winner), the team the spread is for (spread), or the manager the
   * bet is about (everything else).
   */
  pick: string;
  /**
   * Spread: the points added to the pick's score, so -10.5 means he has to win by 11 or more and +3.5
   * means he can lose by up to 3. Total and season: the line to go over or under.
   */
  line?: number;
  /** Total and season: over or under. Top, champion and toilet: yes (it happens) or no. */
  side?: BetSide;
  /** The amount currently on the table. */
  amount: number;
  bettor: string;
  /** The second manager: whoever accepted, or first countered. Takes the team that wasn't picked. */
  taker: string | null;
  status: BetStatus;
  /** Who proposed the current amount. The other party is the one who can answer it. */
  offeredBy: string;
  /** The manager who won the bet, once settled. Null on a settled bet is a push: nobody won. */
  winner: string | null;
  /** Settled from the final score, not by the commissioner. */
  auto?: true;
  /** Epoch milliseconds. */
  createdAt: number;
  /** When it was last accepted, countered, withdrawn or settled (bets since Dec 2026), for the inbox. */
  changedAt?: number;
}

/** The team the taker is backing in a winner or spread bet: whichever one the bettor didn't pick. */
export const opposingTeam = (bet: Pick<Bet, "teams" | "pick">) =>
  bet.teams[0] === bet.pick ? bet.teams[1] : bet.teams[0];

export const kindOf = (bet: Pick<Bet, "kind">): BetKind => bet.kind ?? "winner";

/** A settled bet that landed exactly on its line: nobody won, nobody paid. */
export const isPush = (bet: Pick<Bet, "status" | "winner">) => bet.status === "settled" && bet.winner === null;

/** In a countered bet, the manager whose turn it is to accept, counter, or walk away. */
export const responderOf = (bet: Pick<Bet, "bettor" | "taker" | "offeredBy">) =>
  bet.offeredBy === bet.bettor ? bet.taker : bet.bettor;

/**
 * FAAB a manager has committed to a bet. An open bet counts for the bettor; a
 * countered one only for whoever made the offer on the table (the other side
 * hasn't agreed to anything yet); a matched one counts for both.
 */
export function exposure(bet: Bet, manager: string): number {
  if (bet.status === "open") return bet.bettor === manager ? bet.amount : 0;
  if (bet.status === "countered") return bet.offeredBy === manager ? bet.amount : 0;
  if (bet.status === "matched") return bet.bettor === manager || bet.taker === manager ? bet.amount : 0;
  return 0;
}

/** FAAB a manager has riding on bets that haven't been settled yet. */
export function faabOnTheLine(bets: Bet[], manager: string): number {
  return bets.reduce((sum, b) => sum + exposure(b, manager), 0);
}

/** Net FAAB a manager has won (positive) or lost (negative) on settled bets. A push counts for nothing. */
export function settledNet(bets: Bet[], manager: string): number {
  return bets
    .filter((b) => b.status === "settled" && b.winner !== null && (b.bettor === manager || b.taker === manager))
    .reduce((sum, b) => sum + (b.winner === manager ? b.amount : -b.amount), 0);
}

export interface LeaderRow {
  manager: string;
  /** Net FAAB won (positive) or lost (negative). */
  net: number;
  wins: number;
  losses: number;
  pushes: number;
  /** FAAB put behind settled bets, win or lose. */
  wagered: number;
}

/** Everyone who has a settled bet, best net first (then most wins, then most wagered). */
export function leaderboard(bets: Bet[]): LeaderRow[] {
  const rows = new Map<string, LeaderRow>();
  for (const b of bets) {
    if (b.status !== "settled" || !b.taker) continue;
    for (const m of [b.bettor, b.taker]) {
      const r = rows.get(m) ?? { manager: m, net: 0, wins: 0, losses: 0, pushes: 0, wagered: 0 };
      r.wagered += b.amount;
      if (b.winner === null) r.pushes++;
      else if (b.winner === m) {
        r.wins++;
        r.net += b.amount;
      } else {
        r.losses++;
        r.net -= b.amount;
      }
      rows.set(m, r);
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.net - a.net || b.wins - a.wins || b.wagered - a.wagered || a.manager.localeCompare(b.manager),
  );
}
