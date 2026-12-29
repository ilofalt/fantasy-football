// The postseason brackets, hand-updated as games finish. This file is the
// source of truth for both brackets (Yahoo's Toilet Bowl bracket is wrong).
//
// A slot is either a seed (resolved to a manager from the standings) or a
// placeholder for a team that isn't known yet. `from` says which earlier result
// fills it, and the site fills it in by itself as soon as only one team can land
// there. To use Yahoo's exact numbers, add each game's `scores` (same order as
// the slots) after a round is final.
//
// Playoffs: seeds 1-6. 1 and 2 have a bye in Week 15; the bracket reseeds, so
// in Week 16 the 1 seed plays the lowest remaining seed. Ties go to the higher seed.
//
// Toilet Bowl: seeds 7-12, and the LOSER moves on. 7 vs 10 and 8 vs 9 in
// Week 15, 11 and 12 have a bye. Week 15 losers play 11 and 12 in Week 16
// (12 gets the higher remaining seed). The two Week 16 losers meet in Week 17
// and the loser of that game loses the Toilet Bowl.
//
// Placement games: teams out of a bracket play for their final place. 5th (Round 1
// losers) and 7th (Toilet Bowl Round 1 winners) in Week 16; 3rd (semifinal losers)
// and 9th (Toilet Bowl Round 2 winners) in Week 17. The Toilet Bowl itself settles 11th and 12th.

/** The earlier result that decides who fills a slot. */
export interface SlotSource {
  week: number;
  take: "winner" | "loser";
  /** One game of that week's round (0 is the first), or the highest or lowest seed among them all. */
  of: number | "highest" | "lowest";
}

export type Slot = { seed: number } | { label: string; from?: SlotSource };

export interface BracketGame {
  slots: [Slot, Slot];
  /** Final scores in slot order, once the game is over. */
  scores?: [number, number];
  /** Second Season: the slot that lost and went through anyway, as one of the Wild Card round's best losers. */
  saved?: 0 | 1;
}

export interface BracketRound {
  week: number;
  name: string;
  games: BracketGame[];
  /** Seeds sitting this round out. */
  byes?: number[];
}

/** A game for a final place between two teams that are out of the bracket. */
export interface PlacementGame extends BracketGame {
  week: number;
  /** The place the winner takes; the loser takes the next one down. */
  place: number;
}

export const ordinal = (n: number) =>
  `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
export const placeLabel = (place: number) => `${ordinal(place)} place game`;

export interface PostseasonBracket {
  /** Which result moves a team on: the winner, or (Toilet Bowl) the loser. */
  advances: "winner" | "loser";
  rounds: BracketRound[];
  placement?: PlacementGame[];
}

const from = (label: string, week: number, take: SlotSource["take"], of: SlotSource["of"]): Slot => ({
  label,
  from: { week, take, of },
});

export const playoffBracket: PostseasonBracket = {
  advances: "winner",
  rounds: [
    {
      week: 15,
      name: "Round 1",
      games: [
        { slots: [{ seed: 3 }, { seed: 6 }], scores: [105.68, 117.88] },
        { slots: [{ seed: 4 }, { seed: 5 }], scores: [121.98, 114.7] },
      ],
      byes: [1, 2],
    },
    {
      week: 16,
      name: "Semifinals",
      games: [
        { slots: [{ seed: 1 }, from("Lowest remaining seed", 15, "winner", "lowest")], scores: [100.56, 88.04] },
        { slots: [{ seed: 2 }, from("Other Round 1 winner", 15, "winner", "highest")], scores: [111.86, 100.54] },
      ],
    },
    {
      week: 17,
      name: "Championship",
      games: [{ slots: [from("Semifinal winner", 16, "winner", 0), from("Semifinal winner", 16, "winner", 1)] }],
    },
  ],
  placement: [
    { place: 3, week: 17, slots: [from("Semifinal loser", 16, "loser", 0), from("Semifinal loser", 16, "loser", 1)] },
    {
      place: 5,
      week: 16,
      slots: [from("Round 1 loser", 15, "loser", 0), from("Round 1 loser", 15, "loser", 1)],
      scores: [103.18, 126.2],
    },
  ],
};

export const toiletBowlBracket: PostseasonBracket = {
  advances: "loser",
  rounds: [
    {
      week: 15,
      name: "Round 1",
      games: [
        { slots: [{ seed: 7 }, { seed: 10 }], scores: [117.54, 113.74] },
        { slots: [{ seed: 8 }, { seed: 9 }], scores: [116.34, 125.94] },
      ],
      byes: [11, 12],
    },
    {
      week: 16,
      name: "Round 2",
      games: [
        { slots: [{ seed: 12 }, from("Higher-seeded Round 1 loser", 15, "loser", "highest")], scores: [92.14, 92] },
        { slots: [{ seed: 11 }, from("Other Round 1 loser", 15, "loser", "lowest")], scores: [101.26, 108.38] },
      ],
    },
    {
      week: 17,
      name: "The Toilet Bowl",
      games: [{ slots: [from("Round 2 loser", 16, "loser", 0), from("Round 2 loser", 16, "loser", 1)] }],
    },
  ],
  placement: [
    {
      place: 7,
      week: 16,
      slots: [from("Round 1 winner", 15, "winner", 0), from("Round 1 winner", 15, "winner", 1)],
      scores: [98.14, 113.34],
    },
    { place: 9, week: 17, slots: [from("Round 2 winner", 16, "winner", 0), from("Round 2 winner", 16, "winner", 1)] },
  ],
};
