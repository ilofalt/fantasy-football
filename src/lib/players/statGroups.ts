// The season stat columns, grouped the way the beta's Players grid shows them (Fantasy, Passing,
// Rushing, Receiving, Misc, Kicking). Both the grid and the player comparison read them.

import type { Pos } from "@/lib/beta/types";

export interface Col {
  /** Sort key: a season stat name, or proj / wk / fptsPerGame. */
  id: string;
  label: string;
  title: string;
  digits?: number;
}

export interface Group {
  label: string;
  cols: Col[];
  /** Which position filters show this group. */
  for: (Pos | "ALL" | "FLEX")[];
  /** Positions these stats belong to. Anyone else shows a blank instead of a 0 (a receiver has no passing line). */
  pos: Pos[];
}

export const ALL_POS: (Pos | "ALL" | "FLEX")[] = ["ALL", "QB", "RB", "WR", "TE", "FLEX", "K", "DEF"];

export const GROUPS: Group[] = [
  {
    label: "Fantasy",
    for: ALL_POS,
    pos: ["QB", "RB", "WR", "TE", "K", "DEF"],
    cols: [
      { id: "proj", label: "Proj", title: "Projected points this week", digits: 2 },
      { id: "wk", label: "Wk", title: "Points so far this week", digits: 2 },
      { id: "fpts", label: "FPTS", title: "Fantasy points this season (league scoring)", digits: 2 },
      { id: "gamesPlayed", label: "GP", title: "Games played" },
    ],
  },
  {
    label: "Passing",
    for: ["ALL", "QB"],
    pos: ["QB"],
    cols: [
      { id: "completions", label: "Cmp", title: "Completions" },
      { id: "passingAttempts", label: "Att", title: "Pass attempts" },
      { id: "passingYards", label: "Yds", title: "Passing yards" },
      { id: "passingTouchdowns", label: "TD", title: "Passing touchdowns" },
      { id: "interceptions", label: "Int", title: "Interceptions thrown" },
    ],
  },
  {
    label: "Rushing",
    for: ["ALL", "QB", "RB", "WR", "TE", "FLEX"],
    pos: ["QB", "RB", "WR", "TE"],
    cols: [
      { id: "rushingAttempts", label: "Car", title: "Carries" },
      { id: "rushingYards", label: "Yds", title: "Rushing yards" },
      { id: "rushingTouchdowns", label: "TD", title: "Rushing touchdowns" },
      { id: "rushingFirstDowns", label: "1st", title: "Rushing first downs" },
    ],
  },
  {
    label: "Receiving",
    for: ["ALL", "RB", "WR", "TE", "FLEX"],
    pos: ["RB", "WR", "TE"],
    cols: [
      { id: "receivingTargets", label: "Tgt", title: "Targets" },
      { id: "receptions", label: "Rec", title: "Receptions" },
      { id: "receivingYards", label: "Yds", title: "Receiving yards" },
      { id: "receivingTouchdowns", label: "TD", title: "Receiving touchdowns" },
      { id: "receivingFirstDowns", label: "1st", title: "Receiving first downs" },
      { id: "receivingYardsAfterCatch", label: "YAC", title: "Yards after catch" },
    ],
  },
  {
    label: "Misc",
    for: ["QB", "RB", "WR", "TE"],
    pos: ["QB", "RB", "WR", "TE"],
    cols: [{ id: "fumblesLost", label: "FumL", title: "Fumbles lost" }],
  },
  {
    label: "Kicking",
    for: ["ALL", "K"],
    pos: ["K"],
    cols: [
      { id: "fieldGoalsMade", label: "FGM", title: "Field goals made" },
      { id: "fieldGoalAttempts", label: "FGA", title: "Field goal attempts" },
      { id: "fieldGoalsMade50", label: "50+", title: "Field goals made from 50+ yards" },
      { id: "longFieldGoalMade", label: "Lng", title: "Longest field goal" },
      { id: "extraPointsMade", label: "XPM", title: "Extra points made" },
      { id: "extraPointAttempts", label: "XPA", title: "Extra point attempts" },
    ],
  },
];

