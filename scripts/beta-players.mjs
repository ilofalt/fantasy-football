// Builds public/beta/players.json: every NFL player a manager might add (QB,
// RB, WR, TE, K) plus each team's defense, from ESPN's public NFL data. Run it
// on your own computer (ESPN is open to it) before deploying, and again
// whenever you want a fresher pool:
//
//   npm run beta:players
//
// Names and teams are shaped like the site's other data (Yahoo-style team
// abbreviations, WAS not WSH) so players match the rosters already on the site.
import { mkdirSync, writeFileSync } from "node:fs";

const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const POS = new Set(["QB", "RB", "WR", "TE", "K"]);
const FIX = { WSH: "WAS" };

const key = (name, team) =>
  `${name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’-]/g, "")
    .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, "")
    .replace(/\s+/g, " ")
    .trim()}|${team}`;

const get = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};

const { sports } = await get(`${SITE}/teams`);
const teams = sports[0].leagues[0].teams.map((t) => t.team);
const players = [];

for (const t of teams) {
  const abbr = FIX[t.abbreviation] ?? t.abbreviation;
  players.push({ id: key(t.shortDisplayName, abbr), name: t.shortDisplayName, pos: "DEF", team: abbr });
  const roster = await get(`${SITE}/teams/${t.id}/roster`);
  for (const group of roster.athletes ?? []) {
    for (const a of group.items ?? []) {
      // ESPN calls kickers "PK".
      const raw = a.position?.abbreviation;
      const pos = raw === "PK" ? "K" : raw;
      if (!POS.has(pos)) continue;
      players.push({
        id: key(a.fullName, abbr),
        name: a.fullName,
        pos,
        team: abbr,
        espn: a.id,
        status: a.injuries?.[0]?.status,
      });
    }
  }
  console.log(abbr, players.length);
}

mkdirSync("public/beta", { recursive: true });
writeFileSync("public/beta/players.json", JSON.stringify(players));
console.log(`Wrote public/beta/players.json (${players.length} players).`);
