import type { LeagueRecords } from "@/lib/seasons/records";

// The scoring records from every finished season (2022 on), for the record alerts and Record watch. A test checks
// them against public/seasons: when a season is added there, it fails with the new ones to put here.
export const pastRecords: LeagueRecords = {
  week: {
    QB: { name: "Josh Allen", manager: "Raymond", year: 2024, points: 53.38 },
    RB: { name: "Joe Mixon", manager: "Raymond", year: 2022, points: 53.1 },
    WR: { name: "Ja'Marr Chase", manager: "Daniel", year: 2024, points: 49.9 },
    TE: { name: "Kyle Pitts Sr.", manager: "Jonathan", year: 2025, points: 39.35 },
    K: { name: "Jason Myers", manager: "Jonathan", year: 2025, points: 26.3 },
    DEF: { name: "Cowboys", manager: "Varron", year: 2023, points: 37 },
  },
  season: {
    QB: { name: "Lamar Jackson", manager: "Varron", year: 2024, points: 422.4 },
    RB: { name: "Christian McCaffrey", manager: "Andrew", year: 2023, points: 369.55 },
    WR: { name: "Ja'Marr Chase", manager: "Daniel", year: 2024, points: 307.9 },
    TE: { name: "Travis Kelce", manager: "lanny", year: 2022, points: 254.5 },
    K: { name: "Brandon Aubrey", manager: "Andrew", year: 2025, points: 191.05 },
    DEF: { name: "Seahawks", manager: "Daniel", year: 2025, points: 211 },
  },
  teamWeek: { name: "Matthew", manager: "Matthew", year: 2022, points: 178.92 },
  teamSeason: { name: "Isaiah", manager: "Isaiah", year: 2024, points: 2094.91 },
};
