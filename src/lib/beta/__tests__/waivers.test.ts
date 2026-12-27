import { gameTimeWaivers, leagueDay, weeklyClearTime } from "../engine";
import { kickoffs } from "@/content/nflSchedule";

// Weekly waivers clear Tuesday at 11:59 PM Mountain (the midnight before Wednesday), in the beta and in Second
// Season after its first waivers.
const at = (ms: number) => {
  const d = leagueDay(ms);
  return `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.dow]} ${d.m}/${d.d} ${d.h}h`;
};

test.each([
  ["Thursday night game", Date.UTC(2026, 11, 18, 1, 15), "Tue 12/22 23h"],
  ["Saturday (a Wild Card game)", Date.UTC(2027, 0, 16, 21, 30), "Tue 1/19 23h"],
  ["Sunday night", Date.UTC(2026, 11, 28, 1, 20), "Tue 12/29 23h"],
  ["Monday night", Date.UTC(2027, 0, 19, 1, 15), "Tue 1/19 23h"],
  ["a Tuesday game: the next night", Date.UTC(2026, 11, 23, 1, 0), "Wed 12/23 23h"],
])("a week whose last kickoff is %s clears Tuesday at 11:59 PM", (_, kickoff, want) => {
  expect(at(weeklyClearTime(kickoff))).toBe(want);
  expect(new Date(weeklyClearTime(kickoff)).getUTCMinutes()).toBe(59);
});

describe("the league site's game-time waivers, from the schedule (Yahoo's game time to Tuesday)", () => {
  // Week 16 of 2026: Christmas games, Saturday's CIN @ IND, Sunday, then Monday night.
  const week = {
    PHI: Date.UTC(2026, 11, 25, 1, 15),
    HOU: Date.UTC(2026, 11, 25, 1, 15),
    IND: Date.UTC(2026, 11, 26, 21, 30),
    CIN: Date.UTC(2026, 11, 26, 21, 30),
    MIA: Date.UTC(2026, 11, 27, 18),
    LAC: Date.UTC(2026, 11, 27, 18),
    DET: Date.UTC(2026, 11, 29, 1, 15),
    NYG: Date.UTC(2026, 11, 29, 1, 15),
  };
  const weeks = { "15": { DET: Date.UTC(2026, 11, 22, 1, 15) }, "16": week };

  test("a player whose team has played is on waivers until Tuesday night; one whose team hasn't is still free", () => {
    // Saturday night: the Colts have played (Anthony Richardson), the Dolphins play Sunday.
    const w = gameTimeWaivers(weeks, Date.UTC(2026, 11, 27, 3));
    expect(w?.teams).toEqual(["CIN", "HOU", "IND", "PHI"]);
    expect(at(w!.until)).toBe("Tue 12/29 23h");
  });

  test("a team goes on waivers the moment it kicks off", () => {
    expect(gameTimeWaivers(weeks, week.MIA - 1)?.teams).not.toContain("MIA");
    expect(gameTimeWaivers(weeks, week.MIA)?.teams).toContain("MIA");
  });

  test("everyone stays on waivers through Tuesday night, then they're all free until the next week's first game", () => {
    const until = weeklyClearTime(week.DET);
    expect(gameTimeWaivers(weeks, until - 1)?.teams).toHaveLength(8);
    expect(gameTimeWaivers(weeks, until)).toBeNull();
  });

  test("the real schedule has times for every game this season", () => {
    expect(Object.keys(kickoffs["16"] ?? {})).toHaveLength(32);
    expect(gameTimeWaivers(kickoffs, Date.UTC(2026, 11, 27, 3))?.teams).toContain("IND");
  });
});
