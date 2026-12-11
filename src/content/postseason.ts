// The postseason brackets, hand-updated as games finish. This file is the
// source of truth for both brackets (Yahoo's Toilet Bowl bracket is wrong).
//
// A slot is either a seed (resolved to a manager from the standings) or a
// placeholder label for a team that isn't known yet. After a round is final,
// add each game's `scores` (same order as the slots) and replace the next
// round's placeholders with the seeds that moved on.
//
// Playoffs: seeds 1-6. 1 and 2 have a bye in Week 15; the bracket reseeds, so
// in Week 16 the 1 seed plays the lowest remaining seed. Ties go to the higher seed.
//
// Toilet Bowl: seeds 7-12, and the LOSER moves on. 7 vs 10 and 8 vs 9 in
// Week 15, 11 and 12 have a bye. Week 15 losers play 11 and 12 in Week 16
// (12 gets the higher remaining seed). The two Week 16 losers meet in Week 17
// and the loser of that game loses the Toilet Bowl.

export type Slot = { seed: number } | { label: string };

export interface BracketGame {
  slots: [Slot, Slot];
  /** Final scores in slot order, once the game is over. */
  scores?: [number, number];
}

export interface BracketRound {
  week: number;
  name: string;
  games: BracketGame[];
  /** Seeds sitting this round out. */
  byes?: number[];
}

export interface PostseasonBracket {
  /** Which result moves a team on: the winner, or (Toilet Bowl) the loser. */
  advances: "winner" | "loser";
  rounds: BracketRound[];
}

export const playoffBracket: PostseasonBracket = {
  advances: "winner",
  rounds: [
    {
      week: 15,
      name: "Round 1",
      games: [{ slots: [{ seed: 3 }, { seed: 6 }] }, { slots: [{ seed: 4 }, { seed: 5 }] }],
      byes: [1, 2],
    },
    {
      week: 16,
      name: "Semifinals",
      games: [
        { slots: [{ seed: 1 }, { label: "Lowest remaining seed" }] },
        { slots: [{ seed: 2 }, { label: "Other Round 1 winner" }] },
      ],
    },
    {
      week: 17,
      name: "Championship",
      games: [{ slots: [{ label: "Semifinal winner" }, { label: "Semifinal winner" }] }],
    },
  ],
};

export const toiletBowlBracket: PostseasonBracket = {
  advances: "loser",
  rounds: [
    {
      week: 15,
      name: "Round 1",
      games: [{ slots: [{ seed: 7 }, { seed: 10 }] }, { slots: [{ seed: 8 }, { seed: 9 }] }],
      byes: [11, 12],
    },
    {
      week: 16,
      name: "Round 2",
      games: [
        { slots: [{ seed: 12 }, { label: "Higher-seeded Round 1 loser" }] },
        { slots: [{ seed: 11 }, { label: "Other Round 1 loser" }] },
      ],
    },
    {
      week: 17,
      name: "The Toilet Bowl",
      games: [{ slots: [{ label: "Round 2 loser" }, { label: "Round 2 loser" }] }],
    },
  ],
};
