import { mkdirSync, writeFileSync } from "node:fs";
import { FAAB_BALANCES } from "../src/content/faab";
import { currentMatchups } from "../src/content/matchups";
import { playerKey } from "../src/lib/live/types";
import type { BetaSeed, Game, Pos, RosterEntry } from "../src/lib/beta/types";
import type { RosterTeam } from "../src/lib/matchups/types";

// Builds public/beta/seed.json: the starting point for the Yahoo-replacement
// beta, copied from the lineups and FAAB the league site already has. It only
// reads the site's own files. Yahoo isn't contacted and nothing there changes.
//
//   npm run beta:seed

const week = currentMatchups;
const teams: RosterTeam[] = [...week.matchups.flatMap((m) => m.teams), ...(week.byes ?? []).map((b) => b.team)];

const seed: BetaSeed = { season: 2026, week: week.week, teams: {}, matchups: {} };

for (const t of teams) {
  const [w = 0, l = 0, tie = 0] = t.record.split("-").map(Number);
  const roster: RosterEntry[] = t.players.map((p) => ({
    id: playerKey(p.name, p.nflTeam),
    name: p.name,
    pos: p.position as Pos,
    team: p.nflTeam,
    slot: p.slot,
  }));
  seed.teams[t.manager] = { faab: FAAB_BALANCES[t.manager] ?? 0, record: { w, l, t: tie }, roster };
}

seed.matchups[String(week.week)] = week.matchups.map((m): Game => [m.teams[0].manager, m.teams[1].manager, m.bracket]);

mkdirSync("public/beta", { recursive: true });
writeFileSync("public/beta/seed.json", JSON.stringify(seed, null, 1));
console.log(`Wrote public/beta/seed.json: ${Object.keys(seed.teams).length} teams, Week ${week.week}.`);
