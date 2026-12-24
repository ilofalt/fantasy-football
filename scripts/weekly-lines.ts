// Every player's complete stat line for a finished week, for the popup on his points: each stat that
// earned or cost him points, adding up to Yahoo's points for him.
//
//   npm run weekly:lines -- 16
//
// It scores the week from ESPN's box scores with the live scorer (lambda/scoreboard/espn.ts; nothing is
// written to S3) and puts each player's line in src/content/weekly/week-N.json as "line", and in
// src/content/matchups/week-N.json once that's final. ESPN's line matches Yahoo's points for about 96%
// of players. For the rest (ESPN and Yahoo count a first down or a defense's points allowed differently,
// or Yahoo made a stat correction), it lists them: type each one's line from his row on Yahoo's team page
// for the week (/f1/55635/<team id>?week=N), in the same form ("64 Rush Yds, 2 Rush TD, 1 Fum Lost";
// a defense's points allowed as Yahoo shows them, "Pts Allow 21-27"). A line already in the file that adds
// up is kept, so run it again after typing them in; `npm test` fails until every line adds up.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { buildLivePoints, getScoreboard } from "../lambda/scoreboard/espn";
import { breakdown } from "../src/lib/live/breakdown";
import { playerKey } from "../src/lib/live/types";

const week = Number(process.argv[2]);
if (!Number.isInteger(week) || week < 1) {
  console.error("Usage: npm run weekly:lines -- <week>");
  process.exit(1);
}

// Yahoo's team ids, for the page to read a player's stats from.
const TEAM_ID: Record<string, number> = {
  Isaiah: 1,
  Nicholas: 2,
  Andrew: 3,
  Noah: 4,
  lanny: 5,
  Daniel: 6,
  Ethan: 7,
  Chris: 8,
  Jonathan: 9,
  Raymond: 10,
  Zachary: 11,
  Matthew: 12,
};

interface Player {
  name: string;
  position: string;
  nflTeam: string;
  slot: string;
  points: number;
  statLine?: string;
  line?: string;
  [key: string]: unknown;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const adds = (line: string, defense: boolean) =>
  round2(breakdown(line, defense).reduce((s, r) => s + (r.points ?? 0), 0));

/** Reads a JSON file, keeping its line endings to write it back the same way. */
function read<T>(file: string): { json: T; crlf: boolean } {
  const raw = readFileSync(file, "utf8");
  return { json: JSON.parse(raw) as T, crlf: raw.includes("\r\n") };
}
function write(file: string, json: unknown, crlf: boolean) {
  const text = JSON.stringify(json, null, 2) + "\n";
  writeFileSync(file, crlf ? text.replace(/\n/g, "\r\n") : text);
}
/** Puts "line" right after "statLine", where it reads best in the file. */
function withLine(p: Player, line: string): Player {
  const out: Player = {} as Player;
  for (const [k, v] of Object.entries(p)) {
    if (k === "line") continue;
    out[k] = v;
    if (k === "statLine") out.line = line;
  }
  if (out.line === undefined) out.line = line;
  return out;
}

async function main() {
  const weeklyFile = `src/content/weekly/week-${week}.json`;
  if (!existsSync(weeklyFile)) throw new Error(`${weeklyFile} doesn't exist yet: add the week's file first.`);
  const weekly = read<{ teams: { manager: string; players: Player[] }[] }>(weeklyFile);

  console.log(`Scoring Week ${week} from ESPN…`);
  const live = await buildLivePoints(await getScoreboard(week));

  const lines = new Map<string, string>(); // manager|name -> line
  const todo: string[] = [];
  let fromEspn = 0;
  let kept = 0;
  for (const t of weekly.json.teams) {
    t.players = t.players.map((p) => {
      const defense = p.position === "DEF";
      const e = defense ? live.defenses[p.nflTeam] : live.players[playerKey(p.name, p.nflTeam)];
      let line: string | null = null;
      if (e && adds(e.line, defense) === p.points) {
        line = e.line;
        fromEspn++;
      } else if (!e && p.points === 0) line = "";
      else if (p.line !== undefined && adds(p.line, defense) === p.points) {
        line = p.line;
        kept++;
      }
      if (line === null) {
        todo.push(
          `  ${t.manager} (team ${TEAM_ID[t.manager] ?? "?"}): ${p.name}, ${p.points} on Yahoo` +
            (e ? `; ESPN's line "${e.line}" adds to ${adds(e.line, defense)}` : "; ESPN has no line for him") +
            (p.statLine ? `; Yahoo's top three: ${p.statLine}` : ""),
        );
        return p;
      }
      lines.set(`${t.manager}|${p.name}`, line);
      return withLine(p, line);
    });
  }
  write(weeklyFile, weekly.json, weekly.crlf);

  // The week's matchups file, once it's final: the league site shows its points (Yahoo's) for that week.
  const matchupsFile = `src/content/matchups/week-${week}.json`;
  let inMatchups = 0;
  if (existsSync(matchupsFile)) {
    const m = read<{
      status: string;
      matchups: { teams: { manager: string; players: Player[] }[] }[];
      byes?: { team: { manager: string; players: Player[] } }[];
    }>(matchupsFile);
    if (m.json.status === "final") {
      const teams = [...m.json.matchups.flatMap((x) => x.teams), ...(m.json.byes ?? []).map((b) => b.team)];
      for (const t of teams)
        t.players = t.players.map((p) => {
          const line = lines.get(`${t.manager}|${p.name}`);
          if (line === undefined || p.points === undefined || adds(line, p.position === "DEF") !== p.points) return p;
          inMatchups++;
          return withLine(p, line);
        });
      write(matchupsFile, m.json, m.crlf);
    } else console.log(`${matchupsFile} isn't final yet: run this again once it is.`);
  }

  console.log(
    `Week ${week}: ${fromEspn} lines from ESPN, ${kept} kept from the file, ${inMatchups} copied to the matchups file.`,
  );
  if (todo.length) {
    console.log(`\nThese ${todo.length} need Yahoo's numbers (their row on the team's page for Week ${week}):`);
    console.log(todo.join("\n"));
    process.exitCode = 1;
  } else console.log("Every line adds up to Yahoo's points.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
