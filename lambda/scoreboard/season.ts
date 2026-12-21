import { GetObjectCommand, PutObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { checkDue, emptySeason, SEASON_VERSION, type SeasonPoints } from "../../src/lib/live/season";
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

/** Logs who a re-check changed, so CloudWatch shows each stat correction. */
function logChanges(game: string, before: SeasonPoints["games"][string], after: SeasonPoints["games"][string]) {
  const diffs: string[] = [];
  for (const [kind, a, b] of [["", before.players, after.players], ["DEF ", before.defenses, after.defenses]] as const) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (Math.abs((a[k] ?? 0) - (b[k] ?? 0)) >= 0.005) diffs.push(`${kind}${k} ${a[k] ?? 0} -> ${b[k] ?? 0}`);
    }
  }
  if (diffs.length) console.log(`Re-check of ${game} (check ${after.checks}) changed: ${diffs.join("; ")}`);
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
        const { players, defenses } = await scoreEvent(e.id);
        const before = sp.games[e.id];
        const game = {
          week,
          checks: due(e),
          players: Object.fromEntries(players.map((p) => [nameKey(p.name), p.points])),
          defenses: Object.fromEntries(defenses.map((d) => [d.team, d.points])),
        };
        if (before) logChanges(`${e.id} (week ${week})`, before, game);
        sp.games[e.id] = game;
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
