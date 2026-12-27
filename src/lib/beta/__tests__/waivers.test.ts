import { leagueDay, weeklyClearTime } from "../engine";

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
