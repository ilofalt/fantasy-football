/**
 * Week 17's games just for fun: the four teams that already had their places are matched up, so they get a
 * game (and its notifications and animations), but it counts for nothing except its points.
 */
import { currentMatchups } from "@/content/matchups";
import { standings } from "@/lib/beta/engine";
import { gameLabel } from "@/lib/beta/brackets";
import { playoffBracket, toiletBowlBracket } from "@/content/postseason";
import { seasonSchedule } from "@/lib/beta/schedule";
import { leagueState } from "@/lib/league/state";
import { teamsOf } from "@/lib/season/auto";

const fun = currentMatchups.matchups.filter((m) => m.bracket === "fun");

describe("games just for fun", () => {
  it("Week 17 has two, between the four teams with their places already, and nobody on a bye", () => {
    expect(currentMatchups.week).toBe(17);
    expect(fun.flatMap((m) => m.teams.map((t) => t.manager)).sort()).toEqual(
      ["Isaiah", "Jonathan", "Raymond", "lanny"].sort(),
    );
    expect(currentMatchups.byes ?? []).toEqual([]);
    expect(teamsOf(currentMatchups)).toHaveLength(12);
  });

  it("are called just for fun", () => {
    expect(gameLabel("fun")).toBe("Just for fun");
  });

  it("don't change anyone's record, but their points count", () => {
    const final = {
      ...currentMatchups,
      status: "final" as const,
      matchups: currentMatchups.matchups.map((m) => ({
        ...m,
        teams: m.teams.map((t, i) => ({ ...t, points: i === 0 ? 150 : 50 })) as typeof m.teams,
      })),
    };
    const state = leagueState(final, {}, []);
    for (const row of standings(state)) {
      const base = state.teams[row.manager].base;
      expect([row.manager, row.w, row.l, row.t]).toEqual([row.manager, base.w, base.l, base.t]);
    }
    expect(state.scores["17"][fun[0].teams[0].manager]).toBe(150);
  });

  it("show in the week's games, labeled, and not as byes", () => {
    const state = leagueState(currentMatchups, {}, []);
    const week = seasonSchedule(state, [], { playoffs: playoffBracket, toiletbowl: toiletBowlBracket }).find(
      (w) => w.week === 17,
    )!;
    expect(week.byes).toEqual([]);
    expect(week.games.filter((g) => g.bracket === "fun")).toHaveLength(2);
  });
});
