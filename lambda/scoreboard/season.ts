import { GetObjectCommand, PutObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { judge } from "../../src/lib/live/keep";
import {
  checkDue,
  correctionsCheckAt,
  emptySeason,
  linesKey,
  POST_GAME_MS,
  SEASON_VERSION,
  type SeasonGame,
  type SeasonLines,
  type SeasonPoints,
  type StatCorrection,
} from "../../src/lib/live/season";
import type { GameResult } from "../../src/lib/live/scoring";
import { nameKey, yahooTeam, type LiveEntry, type LivePoints } from "../../src/lib/live/types";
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
/** Games scored before stat lines were kept get theirs a few at a time, and only with no game on. */
const BACKFILL_PER_RUN = 8;
import { NFL_REGULAR_SEASON_WEEKS } from "../../src/lib/season/config";
/** The fewest games a week can have, with six teams on bye. Fewer is only part of a scoreboard. */
const FEWEST_GAMES = 13;
/** How long a check waits for a full reading before taking one that's only a little short of the last. */
const SHORT_WAIT_MS = 2 * 60 * 60 * 1000;

async function load<T = SeasonPoints>(s3: S3Client, bucket: string, key: string): Promise<T | null> {
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return JSON.parse((await res.Body?.transformToString()) ?? "null") as T | null;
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

/** One game's stat lines, kept with what an earlier reading had for anyone this one is missing. */
function gameLines(
  week: number,
  players: Pick<LiveEntry, "name" | "line" | "box">[],
  defenses: Pick<LiveEntry, "team" | "line">[],
  before?: SeasonLines["games"][string],
): SeasonLines["games"][string] {
  return {
    week,
    players: {
      ...before?.players,
      ...Object.fromEntries(
        players.map((p) => [nameKey(p.name), p.box ? { line: p.line, box: p.box } : { line: p.line }]),
      ),
    },
    defenses: { ...before?.defenses, ...Object.fromEntries(defenses.map((d) => [d.team, d.line])) },
  };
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

  // The stat lines file, read only once a game is being scored. If it can't be read, lines wait for a later run.
  const lKey = linesKey(key);
  let lines: SeasonLines | null | undefined;
  let linesBroken = false;
  let linesChanged = false;
  /** Games marked `lined` this run: unmarked again if the lines file can't be written. */
  const linedNow = new Set<string>();
  const getLines = async (): Promise<SeasonLines | null> => {
    if (linesBroken) return null;
    if (lines === undefined) {
      try {
        const found = await load<SeasonLines>(s3, bucket, lKey);
        lines = found && found.season === season && found.games ? found : { season, games: {} };
      } catch (err) {
        console.error("Couldn't read the stat lines file:", err);
        linesBroken = true;
        return null;
      }
    }
    return lines;
  };
  const putLines = async (id: string, g: SeasonLines["games"][string], lined: boolean) => {
    const l = await getLines();
    if (!l) return false;
    l.games[id] = g;
    linesChanged = true;
    if (lined) linedNow.add(id);
    return lined;
  };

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
        const l = await getLines();
        const lined = await putLines(e.id, gameLines(week, scored.players, scored.defenses, l?.games[e.id]), true);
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
          ...(lined ? { lined: true } : {}),
        };
        changed = true;
      } catch (err) {
        console.error(`Couldn't score game ${e.id}:`, err);
        const standIn = before ? null : fromLive(e, week, live);
        if (standIn) {
          sp.games[e.id] = standIn;
          changed = true;
          // Its last live lines too, until it's scored in full.
          const teams = Object.keys(standIn.defenses);
          await putLines(
            e.id,
            gameLines(
              week,
              Object.values(live!.players).filter((p) => teams.includes(p.team)),
              teams.map((t) => live!.defenses[t]),
            ),
            false,
          );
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

  // Games scored before stat lines were kept: read them again for their lines alone. Their points stay as
  // they are (a difference now isn't a stat correction to tell anyone about). Not while a game is on, when
  // the run's time goes to live points.
  if (!board.events.some((e) => e.status.type.state === "in")) {
    const unlined = Object.entries(sp.games)
      .filter(([, g]) => !g.lined && (g.checks ?? 0) >= 0)
      .sort((a, b) => a[1].week - b[1].week)
      .slice(0, BACKFILL_PER_RUN);
    for (const [id, g] of unlined) {
      if (linesBroken) break;
      try {
        const scored = await scoreEvent(id);
        if (judge(scored.shape, true, g.shape) === "broken")
          throw new Error(`broken answer ${JSON.stringify(scored.shape)}`);
        const l = await getLines();
        if (await putLines(id, gameLines(g.week, scored.players, scored.defenses, l?.games[id]), true)) {
          g.lined = true;
          changed = true;
        }
      } catch (err) {
        console.error(`Couldn't read game ${id}'s stat lines:`, err);
      }
    }
  }

  if (linesChanged && lines) {
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: lKey,
          Body: JSON.stringify(lines),
          ContentType: "application/json",
          CacheControl: "public, max-age=60",
        }),
      );
      console.log(`Stat lines: ${Object.keys(lines.games).length} games`);
    } catch (err) {
      console.error("Couldn't write the stat lines file:", err);
      for (const id of linedNow) if (sp.games[id]) delete sp.games[id].lined;
    }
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
