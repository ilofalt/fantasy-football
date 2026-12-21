import { GetObjectCommand, PutObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { checkDue, emptySeason, SEASON_VERSION, type SeasonGame, type SeasonPoints, type StatCorrection } from "../../src/lib/live/season";
import type { GameResult } from "../../src/lib/live/scoring";
import { nameKey } from "../../src/lib/live/types";
import { getScoreboard, scoreEvent, type EspnScoreboard } from "./espn";

// Keeps data/season-points.json: every finished game of the regular season, scored with the league's
// rules three times: at the final whistle, again when the post-game window is over (late stat changes),
// and again after Tuesday's stat corrections (see checkDue). Each run scores a few games that are due
// (so the first run after a deploy works through the season over several minutes), then stops.

const MAX_GAMES_PER_RUN = 16;
const REGULAR_SEASON_WEEKS = 18;

async function load(s3: S3Client, bucket: string, key: string): Promise<SeasonPoints | null> {
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return JSON.parse((await res.Body?.transformToString()) ?? "null") as SeasonPoints | null;
  } catch (err) {
    const name = (err as { name?: string }).name;
    if (name === "NoSuchKey" || name === "NotFound") return null;
    throw err;
  }
}

/** What a re-check changed: logged for CloudWatch, and kept with the game for the beta's alerts. */
function corrections(game: SeasonGame, scored: GameResult, check: number): StatCorrection[] {
  const found: StatCorrection[] = [];
  for (const p of scored.players) {
    const key = nameKey(p.name);
    const before = game.players[key] ?? 0;
    if (Math.abs(before - p.points) >= 0.005) found.push({ key, name: p.name, before, after: p.points, line: p.line, check });
  }
  for (const d of scored.defenses) {
    const before = game.defenses[d.team] ?? 0;
    if (Math.abs(before - d.points) >= 0.005) found.push({ key: d.team, name: `${d.team} DEF`, before, after: d.points, line: d.line, check });
  }
  return found;
}

export async function updateSeasonPoints(s3: S3Client, bucket: string, key: string, board: EspnScoreboard, now = Date.now()): Promise<void> {
  const season = board.season.year;
  let sp = await load(s3, bucket, key);
  if (!sp || sp.season !== season) sp = emptySeason(season);
  let changed = false;
  if (sp.version !== SEASON_VERSION) {
    // Scored with older rules: keep the points, and check every game again.
    sp = { ...sp, weeksDone: [], version: SEASON_VERSION };
    changed = true;
  }
  const current = board.season.type === 2 ? board.week.number : REGULAR_SEASON_WEEKS;
  let budget = MAX_GAMES_PER_RUN;

  for (let week = 1; week <= Math.min(current, REGULAR_SEASON_WEEKS); week++) {
    if (sp.weeksDone.includes(week)) continue;
    const wb = week === board.week.number && board.season.type === 2 ? board : await getScoreboard(week);
    const due = (e: (typeof wb.events)[number]) => checkDue(Date.parse(e.date), now);
    const todo = wb.events.filter((e) => e.status.type.state === "post" && (!sp.games[e.id] || (sp.games[e.id].checks ?? 0) < due(e)));
    for (const e of todo.slice(0, budget)) {
      try {
        const scored = await scoreEvent(e.id);
        const before = sp.games[e.id];
        const check = due(e);
        // A game first scored by older rules (no checks recorded) changes by today's rules, not by a
        // stat correction.
        const found = before && before.checks !== undefined ? corrections(before, scored, check) : [];
        if (found.length) {
          console.log(`Re-check ${check} of game ${e.id} (week ${week}) changed: ${found.map((c) => `${c.name} ${c.before} -> ${c.after}`).join("; ")}`);
        }
        const kept = [...(before?.corrections ?? []), ...found];
        sp.games[e.id] = {
          week,
          checks: check,
          players: Object.fromEntries(scored.players.map((p) => [nameKey(p.name), p.points])),
          defenses: Object.fromEntries(scored.defenses.map((d) => [d.team, d.points])),
          ...(kept.length ? { corrections: kept } : {}),
        };
        changed = true;
      } catch (err) {
        console.error(`Couldn't score game ${e.id}:`, err);
      }
      budget--;
    }
    if (wb.events.length && wb.events.every((e) => e.status.type.state === "post" && (sp.games[e.id]?.checks ?? 0) >= 2)) {
      sp.weeksDone.push(week);
      changed = true;
    }
    if (budget <= 0) break;
  }

  if (!changed) return;
  sp.updatedAt = new Date().toISOString();
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: JSON.stringify(sp),
      ContentType: "application/json",
      CacheControl: "public, max-age=60",
    }),
  );
  console.log(`Season points: ${Object.keys(sp.games).length} games, weeks done: ${sp.weeksDone.join(",") || "none"}`);
}
