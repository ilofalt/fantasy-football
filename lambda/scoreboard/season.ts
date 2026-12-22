import { GetObjectCommand, PutObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { judge } from "../../src/lib/live/keep";
import {
  checkDue,
  correctionsCheckAt,
  emptySeason,
  POST_GAME_MS,
  SEASON_VERSION,
  type SeasonGame,
  type SeasonPoints,
  type StatCorrection,
} from "../../src/lib/live/season";
import type { GameResult } from "../../src/lib/live/scoring";
import { nameKey, yahooTeam, type LivePoints } from "../../src/lib/live/types";
import { getScoreboard, scoreEvent, seasonStarted, type EspnScoreboard, type ScoreboardEvent } from "./espn";

// Keeps data/season-points.json: every finished game of the regular season, scored with the league's
// rules three times: at the final whistle, again when the post-game window is over (late stat changes),
// and again after Tuesday's stat corrections (see checkDue). Each run scores a few games that are due
// (so the first run after a deploy works through the season over several minutes), then stops.
//
// Points already in the file never come out because of a bad answer from ESPN: a game is only replaced by
// a full reading of it, a player missing from that reading keeps his points, and a finished game ESPN
// can't give in full yet goes in with its last live points until it can.

const MAX_GAMES_PER_RUN = 16;
import { NFL_REGULAR_SEASON_WEEKS } from "../../src/lib/season/config";
/** The fewest games a week can have, with six teams on bye. Fewer is only part of a scoreboard. */
const FEWEST_GAMES = 13;
/** How long a check waits for a full reading before taking one that's only a little short of the last. */
const SHORT_WAIT_MS = 2 * 60 * 60 * 1000;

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
    if (Math.abs(before - p.points) >= 0.005)
      found.push({ key, name: p.name, before, after: p.points, line: p.line, check });
  }
  for (const d of scored.defenses) {
    const before = game.defenses[d.team] ?? 0;
    if (Math.abs(before - d.points) >= 0.005)
      found.push({ key: d.team, name: `${d.team} DEF`, before, after: d.points, line: d.line, check });
  }
  return found;
}

/** A finished game's last live points, to stand in until ESPN gives the whole game. Null if there aren't any. */
function fromLive(e: ScoreboardEvent, week: number, live: LivePoints | null): SeasonGame | null {
  if (!live || live.seasonType !== 2 || live.week !== week) return null;
  const teams = (e.competitions[0]?.competitors ?? []).map((c) => yahooTeam(c.team.abbreviation));
  if (!teams.length || !teams.every((t) => live.defenses[t])) return null;
  return {
    week,
    checks: -1,
    players: Object.fromEntries(
      Object.values(live.players)
        .filter((p) => teams.includes(p.team))
        .map((p) => [nameKey(p.name), p.points]),
    ),
    defenses: Object.fromEntries(teams.map((t) => [t, live.defenses[t].points])),
  };
}

/** `live` is the last live file, for games ESPN can't give in full. */
export async function updateSeasonPoints(
  s3: S3Client,
  bucket: string,
  key: string,
  board: EspnScoreboard,
  live: LivePoints | null = null,
  now = Date.now(),
): Promise<void> {
  const season = board.season.year;
  let sp = await load(s3, bucket, key);
  // A new season starts the file over, so be sure it is one: ESPN naming the wrong year mustn't empty it.
  if (sp && sp.season !== season && (season < sp.season || !seasonStarted(season, now))) {
    console.error(`ESPN says it's the ${season} season; keeping ${sp.season}'s points`);
    return;
  }
  if (!sp || sp.season !== season) sp = emptySeason(season);
  let changed = false;
  if (sp.version !== SEASON_VERSION) {
    // Scored with older rules: keep the points, and check every game again.
    sp = { ...sp, weeksDone: [], version: SEASON_VERSION };
    changed = true;
  }
  const current = board.season.type === 2 ? board.week.number : NFL_REGULAR_SEASON_WEEKS;
  let budget = MAX_GAMES_PER_RUN;

  for (let week = 1; week <= Math.min(current, NFL_REGULAR_SEASON_WEEKS); week++) {
    if (sp.weeksDone.includes(week)) continue;
    let wb = board;
    if (week !== board.week.number || board.season.type !== 2) {
      try {
        wb = await getScoreboard(week);
      } catch (err) {
        console.error(`Couldn't get week ${week}:`, err);
        continue;
      }
      if (wb.week.number !== week || wb.season.type !== 2 || wb.season.year !== season) {
        console.error(`Asked ESPN for week ${week} and got week ${wb.week.number}`);
        continue;
      }
    }
    const due = (e: (typeof wb.events)[number]) => checkDue(Date.parse(e.date), now);
    const todo = wb.events.filter(
      (e) => e.status.type.state === "post" && (!sp.games[e.id] || (sp.games[e.id].checks ?? 0) < due(e)),
    );
    for (const e of todo.slice(0, budget)) {
      const before = sp.games[e.id];
      const check = due(e);
      try {
        const scored = await scoreEvent(e.id);
        const verdict = judge(
          scored.shape,
          true,
          before?.shape ?? (live?.week === week && live.season === season ? live.readings?.[e.id] : null),
        );
        const dueAt = check === 2 ? correctionsCheckAt(Date.parse(e.date)) : Date.parse(e.date) + POST_GAME_MS;
        if (verdict === "broken" || (verdict === "short" && now - dueAt < SHORT_WAIT_MS))
          throw new Error(`${verdict} answer ${JSON.stringify(scored.shape)}`);
        // A game first scored by older rules (no checks recorded) changes by today's rules, not by a
        // stat correction.
        const found = before && (before.checks ?? -1) >= 0 ? corrections(before, scored, check) : [];
        if (found.length) {
          console.log(
            `Re-check ${check} of game ${e.id} (week ${week}) changed: ${found.map((c) => `${c.name} ${c.before} -> ${c.after}`).join("; ")}`,
          );
        }
        const kept = [...(before?.corrections ?? []), ...found];
        sp.games[e.id] = {
          week,
          checks: check,
          players: {
            ...before?.players,
            ...Object.fromEntries(scored.players.map((p) => [nameKey(p.name), p.points])),
          },
          defenses: { ...before?.defenses, ...Object.fromEntries(scored.defenses.map((d) => [d.team, d.points])) },
          shape: scored.shape,
          ...(kept.length ? { corrections: kept } : {}),
        };
        changed = true;
      } catch (err) {
        console.error(`Couldn't score game ${e.id}:`, err);
        const standIn = before ? null : fromLive(e, week, live);
        if (standIn) {
          sp.games[e.id] = standIn;
          changed = true;
        }
      }
      budget--;
    }
    if (
      wb.events.length >= FEWEST_GAMES &&
      wb.events.every((e) => e.status.type.state === "post" && (sp.games[e.id]?.checks ?? 0) >= 2)
    ) {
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
