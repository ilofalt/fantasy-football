/** One manager's picks: award id → the manager they voted for. */
export type Picks = Record<string, string>;

/** Award id → manager → votes. */
export type Tallies = Record<string, Record<string, number>>;

export interface SuperlativesState {
  /** The logged-in manager's own picks. */
  myPicks: Picks;
  /** Managers who have voted on at least one award (not what they picked). */
  voted: string[];
  /** Whether the commissioner has revealed the results to everyone. */
  revealed: boolean;
  /** Present once revealed, or always for the commissioner. */
  tallies?: Tallies;
}
