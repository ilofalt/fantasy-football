import { GetObjectCommand, PutObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { emptySeason, type SeasonPoints } from "../../src/lib/live/season";
import { nameKey } from "../../src/lib/live/types";
import { getScoreboard, scoreEvent, type EspnScoreboard } from "./espn";

// Keeps data/season-points.json: every finished game of the regular season, scored once with the
// league's rules. Each run scores a few unscored finished games (so the first run after deploy
// backfills the season over several minutes), then stops when nothing is left.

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

export async function updateSeasonPoints(s3: S3Client, bucket: string, key: string, board: EspnScoreboard): Promise<void> {
  const season = board.season.year;
  let sp = await load(s3, bucket, key);
  if (!sp || sp.season !== season) sp = emptySeason(season);
  const current = board.season.type === 2 ? board.week.number : REGULAR_SEASON_WEEKS;
  let budget = MAX_GAMES_PER_RUN;
  let changed = false;

  for (let week = 1; week <= Math.min(current, REGULAR_SEASON_WEEKS); week++) {
    if (sp.weeksDone.includes(week)) continue;
    const wb = week === board.week.number && board.season.type === 2 ? board : await getScoreboard(week);
    const todo = wb.events.filter((e) => e.status.type.state === "post" && !sp.games[e.id]);
    for (const e of todo.slice(0, budget)) {
      try {
        const { players, defenses } = await scoreEvent(e.id);
        sp.games[e.id] = {
          week,
          players: Object.fromEntries(players.map((p) => [nameKey(p.name), p.points])),
          defenses: Object.fromEntries(defenses.map((d) => [d.team, d.points])),
        };
        changed = true;
      } catch (err) {
        console.error(`Couldn't score game ${e.id}:`, err);
      }
      budget--;
    }
    if (wb.events.length && wb.events.every((e) => e.status.type.state === "post" && sp.games[e.id])) {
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
