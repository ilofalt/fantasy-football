// Writes public/beta/nfl-schedule.json: every NFL team's opponent, home or away, and kickoff for
// each regular-season week, from ESPN's public scoreboard. My Team shows it as "@ KC · Sun 1:00 PM".
// ESPN refuses these requests from browsers, so the page reads this file instead; on game days the
// live-points file (from the scoreboard Lambda) supplies the current status and any moved kickoff.
//
//   npm run beta:nfl            # this season (the beta's season, from public/beta/seed.json)
//   npm run beta:nfl -- 2027    # another season
//
// Rerun it if the NFL moves games around (flexed kickoffs show up from the live file anyway).

import { readFileSync, writeFileSync } from "node:fs";

const season = Number(process.argv[2]) || JSON.parse(readFileSync("public/beta/seed.json", "utf8")).season;
const FIX = { WSH: "WAS" };
const team = (abbr) => FIX[abbr] ?? abbr;

const weeks = {};
for (let week = 1; week <= 18; week++) {
  const res = await fetch(
    `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`,
  );
  if (!res.ok) throw new Error(`ESPN answered ${res.status} for Week ${week}.`);
  const data = await res.json();
  const games = {};
  for (const ev of data.events ?? []) {
    const comp = ev.competitions?.[0];
    const teams = (comp?.competitors ?? []).filter((c) => c.team?.abbreviation);
    if (teams.length !== 2) continue;
    teams.forEach((c, i) => {
      games[team(c.team.abbreviation)] = {
        opp: team(teams[1 - i].team.abbreviation),
        home: c.homeAway === "home",
        start: comp.date ?? ev.date,
      };
    });
  }
  weeks[week] = games;
}

writeFileSync("public/beta/nfl-schedule.json", JSON.stringify({ season, weeks }));
console.log(
  `Wrote public/beta/nfl-schedule.json: ${season}, ${Object.values(weeks).reduce((n, w) => n + Object.keys(w).length / 2, 0)} games.`,
);
