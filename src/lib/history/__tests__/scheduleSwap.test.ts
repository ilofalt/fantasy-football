import { history } from "@/content/history";
import type { HistoryGame } from "../types";
import { recordText, swapRecord, swapSeason } from "../scheduleSwap";

const g = (week: number, a: string, aScore: number, b: string, bScore: number): HistoryGame => ({
  year: 2026,
  week,
  a,
  aScore,
  b,
  bScore,
  type: "regular",
});

// Four teams, two weeks. A scores 100 both weeks.
const games: HistoryGame[] = [
  g(1, "A", 100, "B", 120),
  g(1, "C", 90, "D", 80),
  g(2, "A", 100, "C", 110),
  g(2, "B", 95, "D", 100),
  // Not regular season, another year, or past the last week: left out.
  { ...g(3, "A", 1, "B", 2) },
  { ...g(1, "A", 1, "B", 2), year: 2025 },
  { ...g(1, "A", 1, "B", 2), type: "playoff" },
];

describe("swapRecord", () => {
  const season = swapSeason(games, 2026, 2);

  it("gives a manager his real record with his own schedule", () => {
    const r = swapRecord(season, "A", "A");
    expect(recordText(r)).toBe("0-2");
    expect(r.weeks.map((w) => w.opponent)).toEqual(["B", "C"]);
  });

  it("plays the other manager's opponents with his own score", () => {
    // D's opponents: C (90) and B (95).
    const r = swapRecord(season, "A", "D");
    expect(recordText(r)).toBe("2-0");
    expect(r.weeks).toEqual([
      { week: 1, opponent: "C", pf: 100, pa: 90, result: "W", actual: "L" },
      { week: 2, opponent: "B", pf: 100, pa: 95, result: "W", actual: "L" },
    ]);
  });

  it("plays the other manager in the week they played each other", () => {
    // B played A in Week 1, so A plays B there (a loss); then D in Week 2 (100 to 100, a tie).
    const r = swapRecord(season, "A", "B");
    expect(r.weeks.map((w) => w.opponent)).toEqual(["B", "D"]);
    expect(recordText(r)).toBe("0-1-1");
  });

  it("counts a tie", () => {
    const tied = swapSeason([g(1, "A", 100, "B", 100), g(1, "C", 90, "D", 80)], 2026, 1);
    expect(recordText(swapRecord(tied, "A", "A"))).toBe("0-0-1");
  });

  it("matches the real 2026 records with their own schedules", () => {
    const real = swapSeason(history.games, 2026, 14);
    expect(real.managers).toHaveLength(12);
    expect(recordText(swapRecord(real, "Raymond", "Raymond"))).toBe("5-9");
    expect(recordText(swapRecord(real, "Raymond", "Nicholas"))).toBe("8-6");
    expect(recordText(swapRecord(real, "Matthew", "Ethan"))).toBe("9-5");
  });
});
