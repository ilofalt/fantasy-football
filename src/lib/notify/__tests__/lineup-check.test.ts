import seed from "../../../../public/beta/seed.json";
import { newState } from "@/lib/beta/engine";
import type { BetaSeed, BetaState } from "@/lib/beta/types";
import { checkedManagers, dueCheck, issueText, kickoffTime, lineupIssues, type WeekGames } from "../lineup-check";
import { withFx } from "../sound";

const managers = Object.keys(seed.teams);
const base = () =>
  newState(seed as unknown as BetaSeed, managers, 2027, Date.parse("2026-12-20T12:00:00Z")) as BetaState;

// A weekend: Saturday 2:30 PM, Sunday 11:00 AM and 2:25 PM, Monday 6:15 PM (Mountain).
const SAT = "2027-01-02T21:30:00Z";
const SUN = "2027-01-03T18:00:00Z";
const SUN_LATE = "2027-01-03T21:25:00Z";
const MON = "2027-01-05T01:15:00Z";
const HOUR = 60 * 60 * 1000;

describe("when the lineup check goes out", () => {
  const games: WeekGames = { JAX: { start: SAT }, LAC: { start: SUN }, SF: { start: SUN_LATE }, GB: { start: MON } };

  it("is 2 hours before each game day's first kickoff, until it kicks off", () => {
    expect(dueCheck(games, Date.parse(SAT) - 2 * HOUR)).toEqual({ day: "2027-01-02", first: Date.parse(SAT) });
    expect(dueCheck(games, Date.parse(SAT) - 2 * HOUR - 1)).toBeNull();
    expect(dueCheck(games, Date.parse(SUN) - 30 * 60 * 1000)).toEqual({ day: "2027-01-03", first: Date.parse(SUN) });
    expect(dueCheck(games, Date.parse(SUN))).toBeNull();
    // Not again before the day's later game.
    expect(dueCheck(games, Date.parse(SUN_LATE) - HOUR)).toBeNull();
    // Monday night's game is Monday in Mountain time, though it's Tuesday in UTC.
    expect(dueCheck(games, Date.parse(MON) - HOUR)).toEqual({ day: "2027-01-04", first: Date.parse(MON) });
    expect(kickoffTime(Date.parse(MON))).toBe("6:15 PM");
    // Its link plays the siren on My Team's rows as it opens.
    expect(withFx("/beta.html#team", "lineupCheck")).toBe("/beta.html?fx=lineupCheck#team");
  });
});

describe("what's wrong with a lineup", () => {
  it("lists empty spots, then starters on a bye or ruled Out, but not anyone whose game has started", () => {
    const s = base();
    const roster = s.teams.Isaiah.roster;
    // The flex goes to the bench: an empty spot.
    roster.find((r) => r.slot === "W/R/T")!.slot = "BN";
    const games: WeekGames = {
      // Trevor Lawrence and Bhayshul Tuten's JAX already played Saturday; LAC and SF are Sunday.
      JAX: { start: SAT },
      LAC: { start: SUN },
      SF: { start: SUN },
      GB: { start: SUN },
      LAR: { start: SUN },
      // CAR isn't playing: Tetairoa McMillan is on a bye.
    };
    const status: Record<string, string> = {
      "George Kittle": "Out",
      "Trevor Lawrence": "Out",
      "Matthew Golden": "Questionable",
    };
    const issues = lineupIssues(s, "Isaiah", games, (name) => status[name], Date.parse(SUN) - HOUR);
    expect(issues).toEqual([
      { kind: "empty", slot: "W/R/T" },
      { kind: "bye", slot: "WR", name: "Tetairoa McMillan" },
      { kind: "out", slot: "TE", name: "George Kittle" },
    ]);
    expect(issues.map(issueText)).toEqual(["Empty FLEX", "McMillan on a bye", "Kittle is Out"]);
    // A lineup that's fine has nothing.
    const all: WeekGames = Object.fromEntries(s.teams.Chris.roster.map((r) => [r.team, { start: SUN }] as const));
    expect(lineupIssues(s, "Chris", all, () => undefined, Date.parse(SUN) - HOUR)).toEqual([]);
  });

  it("in Second Season, counts a starter whose team is out of the playoffs, and skips managers who are out", () => {
    const s = base();
    const teams = [...new Set(Object.values(s.teams).flatMap((t) => t.roster.map((r) => r.team)))].filter(
      (t) => t !== "SF",
    );
    const ss = { cut: true, field: { teams, byes: [], final: true }, gone: { Chris: 1 } } as unknown as BetaState["ss"];
    const state = { ...s, week: 19, ss };
    const games: WeekGames = Object.fromEntries(teams.map((t) => [t, { start: SUN }]));
    const issues = lineupIssues(state, "Isaiah", games, () => undefined, Date.parse(SUN) - HOUR);
    expect(issues).toContainEqual({ kind: "gone", slot: "TE", name: "George Kittle" });
    expect(issueText({ kind: "gone", slot: "TE", name: "George Kittle" })).toBe("Kittle's team is out of the playoffs");
    expect(checkedManagers(state)).not.toContain("Chris");
    expect(checkedManagers(state)).toContain("Isaiah");
    // Before the 7 are picked, and once it's over, nobody's checked.
    expect(checkedManagers({ ...state, ss: { ...ss!, cut: false } })).toEqual([]);
    expect(checkedManagers({ ...state, ss: { ...ss!, done: true } })).toEqual([]);
  });
});
