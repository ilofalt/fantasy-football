import type { WeekData, WeeklyPlayer } from "./types";

// Looking players up in the weekly files (src/content/weekly), which have every rostered player's final
// Yahoo points for each finished week. The trade tracker and the waiver wire count their points from
// these, so the weekly update doesn't have to add each week's points by hand.

/** "WR · BUF" or "D/ST · WAS" as its position and NFL team. */
export function splitPosition(position: string): { pos: string; team: string } {
  const [pos, team] = position.split("·").map((s) => s.trim());
  return { pos: pos === "D/ST" ? "DEF" : pos, team: team ?? "" };
}

const isDefense = (pos: string) => pos === "DEF" || pos === "D/ST";

/**
 * A player's line in one week's file, on any team (or only `manager`'s). A defense is matched by its
 * NFL team, since its name can be written more than one way.
 */
export function findInWeek(
  week: WeekData | undefined,
  name: string,
  position: string,
  manager?: string,
): WeeklyPlayer | null {
  if (!week) return null;
  const { pos, team } = splitPosition(position);
  for (const t of week.teams) {
    if (manager && t.manager !== manager) continue;
    const p = t.players.find((x) => (isDefense(pos) ? isDefense(x.position) && x.nflTeam === team : x.name === name));
    if (p) return p;
  }
  return null;
}

/** The weeks with a file, oldest first. */
export const weeksOnFile = (weeks: readonly WeekData[]): number[] => weeks.map((w) => w.week).sort((a, b) => a - b);
