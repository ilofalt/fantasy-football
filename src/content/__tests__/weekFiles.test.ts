import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { MANAGERS_BY_TEAM } from "../managers";
import { currentMatchups } from "../matchups";
import { weeklyData } from "../weekly";
import { isBye } from "../nflSchedule";
import { tradeSources } from "../trades";
import { missingWeeks } from "@/lib/trades/points";
import pool from "../../../public/beta/players.json";
import { playerKey, yahooTeam } from "@/lib/live/types";
import type { WeekMatchups, RosterTeam } from "@/lib/matchups/types";
import type { WeekData } from "@/lib/weekly/types";

// Checks on the files the weekly update writes by hand (WEEKLY_UPDATE.md), so a typo in a name, a
// missing team or a score that doesn't add up fails the tests (and the deploy) instead of the site.

const MANAGERS = Object.values(MANAGERS_BY_TEAM).sort();
const STARTER_SLOTS: Record<string, number> = { QB: 1, RB: 2, WR: 2, TE: 1, "W/R/T": 1, K: 1, DEF: 1 };
const isStarter = (slot: string) => slot !== "BN" && slot !== "IR";
const starterTotal = (players: { slot: string; points?: number }[]) =>
  players.filter((p) => isStarter(p.slot)).reduce((s, p) => s + (p.points ?? 0), 0);

function readWeeks<T>(dir: string): { file: string; n: number; data: T }[] {
  const full = path.join(process.cwd(), "src/content", dir);
  return readdirSync(full)
    .filter((f) => /^week-\d+\.json$/.test(f))
    .map((file) => ({
      file: `${dir}/${file}`,
      n: Number(/\d+/.exec(file)![0]),
      data: JSON.parse(readFileSync(path.join(full, file), "utf8")) as T,
    }));
}

const matchupFiles = readWeeks<WeekMatchups>("matchups");
const weeklyFiles = readWeeks<WeekData>("weekly");

/** Every starting slot filled no more times than the lineup has it. */
function slotProblems(team: { manager: string; players: { slot: string }[] }): string[] {
  const counts: Record<string, number> = {};
  for (const p of team.players) counts[p.slot] = (counts[p.slot] ?? 0) + 1;
  const bad = Object.entries(counts).filter(
    ([slot, n]) => isStarter(slot) && !(slot in STARTER_SLOTS ? n <= STARTER_SLOTS[slot] : false),
  );
  return bad.map(([slot, n]) => `${team.manager} has ${n} in ${slot}`);
}

describe.each(matchupFiles)("$file", ({ n, data }) => {
  const teams: RosterTeam[] = [...data.matchups.flatMap((m) => m.teams), ...(data.byes ?? []).map((b) => b.team)];

  it("is the week its name says", () => {
    expect(data.week).toBe(n);
  });

  it("has all 12 managers once each, by their real names", () => {
    expect(teams.map((t) => t.manager).sort()).toEqual(MANAGERS);
  });

  it("puts no more players in a starting slot than the lineup has", () => {
    expect(teams.flatMap(slotProblems)).toEqual([]);
  });

  if (data.status === "final") {
    it("has each team's score equal to its starters' points", () => {
      const off = teams
        .filter((t) => Math.abs((t.points ?? 0) - starterTotal(t.players)) > 0.02)
        .map((t) => `${t.manager}: ${t.points} vs ${starterTotal(t.players).toFixed(2)}`);
      expect(off).toEqual([]);
    });
  }
});

describe.each(weeklyFiles)("$file", ({ n, data }) => {
  it("is the week its name says", () => {
    expect(data.week).toBe(n);
  });

  it("has all 12 managers once each, byes included", () => {
    expect(data.teams.map((t) => t.manager).sort()).toEqual(MANAGERS);
  });

  it("pairs only managers who are in it, once each", () => {
    const paired = data.matchups.flat();
    expect(new Set(paired).size).toBe(paired.length);
    expect(paired.filter((m) => !MANAGERS.includes(m))).toEqual([]);
  });

  it("puts no more players in a starting slot than the lineup has", () => {
    expect(data.teams.flatMap(slotProblems)).toEqual([]);
  });

  it("has each team's score equal to its starters' points", () => {
    const off = data.teams
      .filter((t) => Math.abs(t.points - starterTotal(t.players)) > 0.02)
      .map((t) => `${t.manager}: ${t.points} vs ${starterTotal(t.players).toFixed(2)}`);
    expect(off).toEqual([]);
  });
});

describe("the weekly files list", () => {
  it("has every weekly file, newest first", () => {
    expect(weeklyData.map((w) => w.week)).toEqual(weeklyFiles.map((f) => f.n).sort((a, b) => b - a));
  });

  it("points the current week at the newest matchups file", () => {
    expect(currentMatchups.week).toBe(Math.max(...matchupFiles.map((f) => f.n)));
  });
});

// Live points are matched to players by name and NFL team. A player ESPN's list doesn't have (a nickname,
// a "Jr." Yahoo writes and ESPN doesn't, a team that changed) silently scores 0, so this catches it first.
describe("ESPN's player list (public/beta/players.json)", () => {
  const ids = new Set((pool as { id: string }[]).map((p) => p.id));
  const defenses = new Set(
    (pool as { pos: string; team: string }[]).filter((p) => p.pos === "DEF").map((p) => yahooTeam(p.team)),
  );
  const unmatched = (players: { name: string; position: string; nflTeam: string }[]) =>
    players
      .filter((p) =>
        p.position === "DEF" ? !defenses.has(yahooTeam(p.nflTeam)) : !ids.has(playerKey(p.name, p.nflTeam)),
      )
      .map((p) => `${p.name} (${p.position} · ${p.nflTeam})`);
  const help =
    "Not in ESPN's list under this name and team. Fix the name in the week file, or run `npm run beta:players` to refresh the list.";

  it("has everyone rostered in the current week", () => {
    const players = [
      ...currentMatchups.matchups.flatMap((m) => m.teams),
      ...(currentMatchups.byes ?? []).map((b) => b.team),
    ].flatMap((t) => t.players);
    expect({ help, unmatched: unmatched(players) }).toEqual({ help, unmatched: [] });
  });

  it("has everyone rostered in the newest weekly file", () => {
    expect({ help, unmatched: unmatched(weeklyData[0].teams.flatMap((t) => t.players)) }).toEqual({
      help,
      unmatched: [],
    });
  });
});

describe("trades", () => {
  it("stop before a Week 17 game just for fun, for both sides", () => {
    const fun = currentMatchups.matchups
      .filter((m) => m.bracket === "fun")
      .flatMap((m) => m.teams.map((t) => t.manager as string));
    for (const t of tradeSources)
      expect([t.id, t.toWeek]).toEqual([t.id, t.sides.some((s) => fun.includes(s.manager)) ? 16 : undefined]);
  });

  // Weeks the weekly files can't give (a week the player wasn't on anyone's roster)
  // need his points written in trades.ts.
  it("have a number for every week they count", () => {
    expect(tradeSources.flatMap((t) => missingWeeks(t, weeklyData, isBye).map((m) => `${t.id}: ${m}`))).toEqual([]);
  });
});
