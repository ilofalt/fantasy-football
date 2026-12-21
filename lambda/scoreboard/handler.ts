import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { buildLivePoints, getScoreboard, type ScoreboardEvent } from "./espn";
import { updateSeasonPoints } from "./season";
import { POST_GAME_MS } from "../../src/lib/live/season";
import type { LivePoints } from "../../src/lib/live/types";

// Runs every minute on a schedule: scores every NFL player in this week's
// games from ESPN's live stats, with the league's rules (rules/scoring.json),
// and writes data/live-points.json into the site bucket. The Matchups tab
// lays those points over the week's lineups. No credentials needed.
//
// To keep it cheap, most runs only read ESPN's scoreboard and stop. It does
// the full scoring only while a game is on or finished in the last few hours
// (to catch late stat changes), once a day, after Tuesday's stat corrections,
// or when invoked with {"force": true} or {"week": N} (to rebuild a given week).
// Finished games are also re-scored in data/season-points.json after the
// post-game window and after Tuesday's corrections (see season.ts).

const BUCKET = process.env.BUCKET!;
const OBJECT_KEY = process.env.OBJECT_KEY!; // data/live-points.json
const SEASON_KEY = process.env.SEASON_KEY!; // data/season-points.json

const RECENT_MS = POST_GAME_MS; // kickoff to a few hours after the final whistle

const s3 = new S3Client({});

/** The public copy of the live file, for when this instance has none in memory (it can't read S3's). */
const PUBLIC_LIVE_URL = "https://ff.isaiahofalt.com/data/live-points.json";
/** The last file this instance wrote. Lambdas stay warm between minutes, so this is usually there. */
let lastWritten: LivePoints | null = null;

async function previousFile(): Promise<LivePoints | null> {
  if (lastWritten) return lastWritten;
  try {
    const res = await fetch(PUBLIC_LIVE_URL, { signal: AbortSignal.timeout(5_000) });
    return res.ok ? ((await res.json()) as LivePoints) : null;
  } catch {
    return null;
  }
}

function isActive(e: ScoreboardEvent, now: number): boolean {
  const state = e.status.type.state;
  return state === "in" || (state === "post" && now - Date.parse(e.date) < RECENT_MS);
}

export async function handler(event: { force?: boolean; week?: number } = {}) {
  const now = new Date();
  const board = await getScoreboard(event.week);

  // Finished games are scored, checked twice more, and kept for game logs and season totals.
  if (SEASON_KEY && !event.week) {
    try {
      await updateSeasonPoints(s3, BUCKET, SEASON_KEY, board, now.getTime());
    } catch (err) {
      console.error("Season points failed:", err);
    }
  }

  // Once a day, and at 6 pm Eastern on Tuesday for the NFL's stat corrections.
  const dailyRefresh =
    now.getUTCMinutes() === 0 && (now.getUTCHours() === 12 || (now.getUTCDay() === 2 && now.getUTCHours() === 23));
  const active = board.events.some((e) => isActive(e, now.getTime()));
  if (!active && !dailyRefresh && !event.force && !event.week) {
    console.log(`Week ${board.week.number}: no games on, nothing to do`);
    return;
  }

  // A backfill of a past week starts fresh; the current week keeps the last points for a game ESPN skips.
  const live = await buildLivePoints(board, now, event.week ? null : await previousFile());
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

  if (!event.week) lastWritten = live;
  console.log(
    `Wrote week ${live.week}: ${Object.keys(live.players).length} players, ${Object.keys(live.defenses).length} defenses`,
  );
}
