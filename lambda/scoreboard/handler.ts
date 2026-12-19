import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { buildLivePoints, getScoreboard, type ScoreboardEvent } from "./espn";
import { updateSeasonPoints } from "./season";

// Runs every minute on a schedule: scores every NFL player in this week's
// games from ESPN's live stats, with the league's rules (rules/scoring.json),
// and writes data/live-points.json into the site bucket. The Matchups tab
// lays those points over the week's lineups. No credentials needed.
//
// To keep it cheap, most runs only read ESPN's scoreboard and stop. It does
// the full scoring only while a game is on or finished in the last few hours
// (to catch late stat changes), once a day, or when invoked with
// {"force": true} or {"week": N} (to rebuild a given week).

const BUCKET = process.env.BUCKET!;
const OBJECT_KEY = process.env.OBJECT_KEY!; // data/live-points.json
const SEASON_KEY = process.env.SEASON_KEY!; // data/season-points.json

const RECENT_MS = 8 * 60 * 60 * 1000; // kickoff to a few hours after the final whistle

const s3 = new S3Client({});

function isActive(e: ScoreboardEvent, now: number): boolean {
  const state = e.status.type.state;
  return state === "in" || (state === "post" && now - Date.parse(e.date) < RECENT_MS);
}

export async function handler(event: { force?: boolean; week?: number } = {}) {
  const now = new Date();
  const board = await getScoreboard(event.week);

  // Finished games get scored once and kept for game logs and season totals.
  if (SEASON_KEY && !event.week) {
    try {
      await updateSeasonPoints(s3, BUCKET, SEASON_KEY, board);
    } catch (err) {
      console.error("Season points failed:", err);
    }
  }

  const dailyRefresh = now.getUTCHours() === 12 && now.getUTCMinutes() === 0;
  const active = board.events.some((e) => isActive(e, now.getTime()));
  if (!active && !dailyRefresh && !event.force && !event.week) {
    console.log(`Week ${board.week.number}: no games on, nothing to do`);
    return;
  }

  const live = await buildLivePoints(board, now);
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: OBJECT_KEY,
      Body: JSON.stringify(live),
      ContentType: "application/json",
      // The page re-polls every minute; keep CloudFront from holding it longer.
      CacheControl: "public, max-age=30",
    }),
  );

  console.log(
    `Wrote week ${live.week}: ${Object.keys(live.players).length} players, ${Object.keys(live.defenses).length} defenses`,
  );
}
