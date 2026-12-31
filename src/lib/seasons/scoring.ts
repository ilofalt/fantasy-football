import type { StatRow } from "@/lib/live/breakdown";

// What each stat was worth in a past season, for the popup on a player's points in an old matchup. The league
// has changed its scoring most years, so rules/scoring.json (this season's) doesn't price them.

/** [catch, first down] */
const CATCHES: Record<number, [number, number]> = {
  2022: [0.5, 0],
  2023: [0.25, 0.25],
  2024: [0.25, 0.25],
  2025: [0.25, 0.25],
};

const PLAYER: Record<string, [label: string, points: number]> = {
  "Pass Yds": ["Passing yards", 0.04],
  "Pass TD": ["Passing TDs", 4],
  Int: ["Interceptions thrown", -1],
  "Rush Yds": ["Rushing yards", 0.1],
  "Rush TD": ["Rushing TDs", 6],
  "Rec Yds": ["Receiving yards", 0.1],
  "Rec TD": ["Receiving TDs", 6],
  "Ret TD": ["Return TDs", 6],
  "2-PT": ["2-point conversions", 2],
  "Fum Lost": ["Fumbles lost", -2],
  "Fum Ret TD": ["Fumble return TDs", 6],
  "FG Yds": ["Field goal yards", 0.1],
  "FG 0-19": ["Field goals, 0-19 yds", 3],
  "FG 20-29": ["Field goals, 20-29 yds", 3],
  "FG 30-39": ["Field goals, 30-39 yds", 3],
  "FG 40-49": ["Field goals, 40-49 yds", 4],
  "FG 50+": ["Field goals, 50+ yds", 5],
  "PAT Made": ["Extra points made", 1],
};

/** Defenses until 2024, then 2025's, when stops, tackles for loss and yards allowed started counting. */
const DEFENSE: Record<string, [label: string, until2024: number, in2025: number]> = {
  Sack: ["Sacks", 1, 1],
  Int: ["Interceptions", 2, 3],
  "Fum Rec": ["Fumble recoveries", 2, 2],
  TD: ["Touchdowns", 6, 6],
  Safe: ["Safeties", 2, 4],
  "Blk Kick": ["Blocked kicks", 2, 3],
  "Ret TD": ["Return TDs", 6, 8],
  "XP Ret": ["Extra points returned", 2, 2],
  "4 Dwn Stops": ["4th-down stops", 0, 2],
  TFL: ["Tackles for loss", 0, 0.5],
  "3 and Outs": ["3-and-outs", 0, 0.5],
};
const ALLOWED: Record<string, [until2024: number, in2025: number]> = {
  "Pts Allow 0": [10, 0],
  "Pts Allow 1-6": [7, 0],
  "Pts Allow 7-13": [4, -1],
  "Pts Allow 14-20": [1, -2],
  "Pts Allow 21-27": [0, -3],
  "Pts Allow 28-34": [-1, -4],
  "Pts Allow 35+": [-4, -5],
  "Yds Allow 300-399": [0, -2],
  "Yds Allow 400-499": [0, -3],
  "Yds Allow 500+": [0, -5],
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** A past season's stat line, one stat per row with the points it earned that year. */
export function pastBreakdown(line: string, defense: boolean, year: number): StatRow[] {
  const [perCatch, firstDown] = CATCHES[year] ?? [0, 0];
  const at = year >= 2025 ? 1 : 0;
  return line
    .split(/,\s*/)
    .filter(Boolean)
    .map((part): StatRow => {
      const allowed = defense ? ALLOWED[part] : undefined;
      if (allowed)
        return {
          label: part.startsWith("Pts") ? "Points allowed" : "Yards allowed",
          value: part.slice("Pts Allow ".length),
          points: allowed[at],
        };
      const [, value, name] = /^(-?[\d.]+) (.+)$/.exec(part) ?? [];
      const priced = (label: string, points: number): StatRow => ({
        label,
        value,
        points: round2(Number(value) * points),
      });
      if (defense) {
        const d = DEFENSE[name];
        return d ? priced(d[0], at ? d[2] : d[1]) : bare(part);
      }
      if (name === "Rec") return priced("Catches", perCatch);
      if (name === "Rush 1st Downs") return priced("Rushing first downs", firstDown);
      if (name === "Rec 1st Downs") return priced("Receiving first downs", firstDown);
      return PLAYER[name] ? priced(...PLAYER[name]) : bare(part);
    });
}

const bare = (label: string): StatRow => ({ label, value: "", points: null });
