import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { broadcast, fits, type SocketStore } from "../auth/beta-push";
import { socketStore } from "../auth/sockets";
import {
  buildLivePoints,
  forgetOtherGames,
  getScoreboard,
  quickScorer,
  trustedBoard,
  type EspnScoreboard,
} from "./espn";
import { updateSeasonPoints } from "./season";
import { hasChanges, liveDiff, matters } from "../../src/lib/live/diff";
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
// {"ping": true} only checks it can reach the open pages (see the handler).
// Finished games are also re-scored in data/season-points.json after the
// post-game window and after Tuesday's corrections (see season.ts).
//
// While a game is on, a run doesn't stop after scoring: it checks ESPN again
// every few seconds until the next minute's run starts, and each time points
// change it writes the file and sends open pages what changed over their
// WebSocket (lambda/auth/beta-push.ts), so a play shows up seconds after ESPN
// has it. Lambda bills the time, but it stays inside the free monthly allowance.

const BUCKET = process.env.BUCKET!;
const OBJECT_KEY = process.env.OBJECT_KEY!; // data/live-points.json
const SEASON_KEY = process.env.SEASON_KEY!; // data/season-points.json
/** The auth table, where the open pages are listed. Without it, nothing is sent (pages load the file). */
const TABLE = process.env.TABLE;

const RECENT_MS = POST_GAME_MS; // kickoff to a few hours after the final whistle

/** How often the quick checks look at ESPN, and how far into a run the last one may start. */
const CHECK_MS = 5_000;
const LAST_CHECK_MS = 42_000;
/** How long a quick check waits for ESPN (the minute's run waits longer). */
const CHECK_WAIT_MS = 4_000;
/** A change that's only a game clock moving waits this long after the last one sent. */
const CLOCK_MS = 20_000;

const s3 = new S3Client({});
let sockets: SocketStore | null | undefined;
const openPages = () =>
  (sockets ??= TABLE ? socketStore(TABLE, DynamoDBDocumentClient.from(new DynamoDBClient({}))) : null);

/** The public copy of the live file, for when this instance has none in memory (it can't read S3's). */
const PUBLIC_LIVE_URL = "https://ff.isaiahofalt.com/data/live-points.json";
/** The last file this instance wrote or read. Lambdas stay warm between minutes, so this is usually there. */
let last: { at: number; live: LivePoints } | null = null;
/** Older than this, another instance may have written since, so the public copy is read again. */
const FRESH_MS = 150_000;

/** The last file written: null if there has never been one, undefined if it can't be read right now. */
async function previousFile(now: number): Promise<LivePoints | null | undefined> {
  if (last && now - last.at < FRESH_MS) return last.live;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(PUBLIC_LIVE_URL, { signal: AbortSignal.timeout(5_000) });
      if (res.status === 403 || res.status === 404) return last?.live ?? null;
      if (!res.ok) throw new Error(String(res.status));
      const live = (await res.json()) as LivePoints;
      if (!last || Date.parse(live.updatedAt) >= Date.parse(last.live.updatedAt)) last = { at: now, live };
      return last.live;
    } catch (err) {
      console.error("Couldn't read the last live file:", err);
    }
  }
  return last?.live;
}

function isActive(e: EspnScoreboard["events"][number], now: number): boolean {
  const state = e.status.type.state;
  return state === "in" || (state === "post" && now - Date.parse(e.date) < RECENT_MS);
}

const gameOn = (board: EspnScoreboard) => board.events.some((e) => e.status.type.state === "in");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function write(live: LivePoints) {
  return s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: OBJECT_KEY,
      Body: JSON.stringify(live),
      ContentType: "application/json",
      // Pages get changes as they happen and load the file only to start or catch up, so CloudFront
      // mustn't hand them one much older than the changes they'll be sent next.
      CacheControl: "public, max-age=5",
    }),
  );
}

/**
 * Writes the file, then tells every open page what changed since the last one: the file goes first, so a
 * page that finds it missed a change and loads the file gets at least this one.
 */
async function publish(live: LivePoints, now: number) {
  const diff = liveDiff(last?.live ?? null, live);
  await write(live);
  last = { at: now, live };
  const pages = openPages();
  // With no game on, a file that only has a new time is nothing to tell anyone (a page that then misses
  // the next change's starting point loads the file). With one on, it says the points are current.
  if (!pages || (diff && !hasChanges(diff) && !Object.values(live.games).some((g) => g.state === "in"))) return;
  await broadcast(pages, diff && fits(diff) ? diff : { type: "live" }, now);
}

export async function handler(event: { force?: boolean; week?: number; ping?: boolean } = {}) {
  // {"ping": true}, invoked by hand: tells every open page to load the file again (each loads it once), to
  // check before a game day that this function can still reach them. Its log says how many it reached.
  if (event.ping) {
    const pages = openPages();
    const open = pages ? (await pages.getSockets()).sockets.length : 0;
    if (pages) await broadcast(pages, { type: "live" });
    console.log(`Ping: ${open} open pages`);
    return { open };
  }
  const startedAt = Date.now();
  const now = new Date(startedAt);
  // A backfill of a past week starts fresh; the current week never loses what the last file had.
  const previous = event.week ? null : await previousFile(startedAt);
  const found = await getScoreboard(event.week);
  let board = event.week ? found : await trustedBoard(found, previous ?? null, startedAt);
  if (!event.week) forgetOtherGames(board);

  // Finished games are scored, checked twice more, and kept for game logs and season totals.
  if (SEASON_KEY && !event.week) {
    try {
      await updateSeasonPoints(s3, BUCKET, SEASON_KEY, board, previous ?? null, startedAt);
    } catch (err) {
      console.error("Season points failed:", err);
    }
  }

  // Once a day, and at 6 pm Eastern on Tuesday for the NFL's stat corrections.
  const dailyRefresh =
    now.getUTCMinutes() === 0 && (now.getUTCHours() === 12 || (now.getUTCDay() === 2 && now.getUTCHours() === 23));
  const active = board.events.some((e) => isActive(e, startedAt));
  if (!active && !dailyRefresh && !event.force && !event.week) {
    console.log(`Week ${board.week.number}: no games on, nothing to do`);
    return;
  }

  let live = await buildLivePoints(board, now, previous ?? null);
  // A game couldn't be read, and neither could the points it had: leave the file as it is and try again in a minute.
  if (previous === undefined && Object.values(live.games).some((g) => g.unscored)) {
    console.error("Not writing: a game has no points and the last file couldn't be read");
    return;
  }
  const players = Object.keys(live.players).length;
  const defenses = Object.keys(live.defenses).length;
  if (event.week) {
    await write(live);
    console.log(`Wrote week ${live.week}: ${players} players, ${defenses} defenses`);
    return;
  }
  await publish(live, startedAt);
  console.log(`Wrote week ${live.week}: ${players} players, ${defenses} defenses`);

  // While a game is on, look again every few seconds until the next minute's run takes over.
  let sentAt = startedAt;
  let checks = 0;
  let sent = 0;
  // A check stops being started once the run is LAST_CHECK_MS in, however far behind ESPN has made it, so
  // a slow last one still ends well inside the function's time limit (90 seconds, infra/lambda.tf).
  for (
    let at = startedAt + CHECK_MS;
    at - startedAt <= LAST_CHECK_MS && Date.now() - startedAt <= LAST_CHECK_MS && gameOn(board);
    at += CHECK_MS
  ) {
    const wait = at - Date.now();
    if (wait > 0) await sleep(wait);
    checks++;
    try {
      const t = Date.now();
      board = await trustedBoard(await getScoreboard(undefined, 2, CHECK_WAIT_MS), live, t);
      const next = await buildLivePoints(board, new Date(t), live, quickScorer(board, t, CHECK_WAIT_MS));
      live = next;
      const diff = liveDiff(last?.live ?? null, next);
      if (diff && !hasChanges(diff)) continue;
      // Points and scores go right away; a clock that only ticked on waits a little.
      if (!diff || matters(last!.live, diff) || t - sentAt >= CLOCK_MS) {
        await publish(next, t);
        sentAt = t;
        sent++;
      }
    } catch (err) {
      console.error("Quick check failed:", err);
    }
  }
  if (checks) console.log(`Quick checks: ${checks}, sent ${sent}`);
}
