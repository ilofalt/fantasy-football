import { ordinal, type PostseasonBracket } from "@/content/postseason";
import { playerKey, type LivePoints } from "@/lib/live/types";
import { BLUNDERS, blunderCounts, newTouchdownPoints, touchdownCounts, type Blunder } from "@/lib/live/play";
import { POST_GAME_MS } from "@/lib/live/season";
import type { RosterPlayer, RosterTeam } from "@/lib/matchups/types";
import type { SeededTeam } from "@/lib/playoffs/seed";
import { blunderHash, scorerKey, touchdownHash } from "@/lib/permalink";
import { hashOf, roast, touchdownRoast } from "./roasts";
import { blunderRoast } from "./blunder-roasts";
import { blunderSound, type Sound } from "./sound";
import { momentRoast } from "./moment-roasts";
import { newLong, type Longs } from "./moments";

// What the league site's notifications say. Every manager hears about his own players' touchdowns, in any
// game that week (or none), and how his game came out once the recap is up; the bracket only changes the words.

export interface Alert {
  to: string;
  title: string;
  body: string;
  /** Played if it comes in while the site is open (sound.ts). */
  sound?: Sound;
}

// --- How a game came out ----------------------------------------------------------

const CLOSE = 10;
const BLOWOUT = 20;

/**
 * What else a result was, which changes its title, roast and sound: winning the title game (champ), losing
 * the Toilet Bowl (toilet), or the week's top or lowest score (high, low).
 */
export type ResultMoment = "champ" | "toilet" | "high" | "low";

/** `safe`: a playoff or placement game, so losing it doesn't lead to the Toilet Bowl. */
export function resultAlert(
  me: { manager: string; points: number },
  them: { manager: string; points: number },
  week: number,
  safe = false,
  moment?: ResultMoment,
): Alert {
  const margin = Math.round(Math.abs(me.points - them.points) * 100) / 100;
  const by = margin.toFixed(2);
  const score = `${me.points.toFixed(2)} to ${them.points.toFixed(2)}`;
  const name = them.manager;
  const won = me.points > them.points;
  if (moment === "champ" || moment === "toilet")
    return {
      to: me.manager,
      title: moment === "champ" ? `🏆 You're the champion! ${score}` : `🚽 You lost the Toilet Bowl, ${score}`,
      body: `${moment === "champ" ? `You beat ${name} by ${by} for the title.` : `${name} beat you by ${by}. Last place is yours.`} ${momentRoast(moment, me.manager, `${week}|${score}`)}`,
      sound: moment,
    };
  const body =
    margin === 0
      ? `You tied ${name}.`
      : won
        ? margin < CLOSE
          ? `Phew! Close one! You beat ${name} by ${by}`
          : margin >= BLOWOUT
            ? `Damn! Somebody better call Zach cause you beat ${name}'s ass! ${score}`
            : `You beat ${name} by ${by}`
        : margin < CLOSE
          ? `Uh Oh, time to work on that 40 time, ${safe ? "" : "the toilet bowl awaits, "}you lost to ${name} by ${by}`
          : margin >= BLOWOUT
            ? `You pulled an Abiy! Get training for the combine! You lost to ${name} by ${by}`
            : `You lost to ${name} by ${by}`;
  // The week's best or worst score says so, with its own roast and sound.
  const line = moment
    ? `${moment === "high" ? "Top score of the week." : "Lowest score of the week."} ${momentRoast(moment, me.manager, `${week}|${score}`)}`
    : margin === 0
      ? ""
      : roast(won ? name : me.manager, won ? "them" : "you", `${week}|final|${score}`);
  return {
    to: me.manager,
    title: `Week ${week} final: ${score}`,
    body: line ? `${body.replace(/\.$/, "")}. ${line}` : body,
    sound: moment ?? (margin === 0 ? undefined : won ? "win" : "loss"),
  };
}

/** The same for a team on a bye: no result, but its lineup still scored. */
export function byeAlert(manager: string, points: number, rank: number, teams: number, week: number): Alert {
  const line = rank <= 3 ? " And nobody to beat with it." : rank > teams - 3 ? " Good week to have off." : "";
  return {
    to: manager,
    title: `Week ${week}: you scored ${points.toFixed(2)}`,
    body: `You had a bye, and that was the ${rank === 1 ? "best" : `${ordinal(rank)}-best`} score of the week.${line} Your recap is up. ${momentRoast("bye", manager, `${week}|${points}`)}`,
    // No soundbite for a bye itself (Isaiah's pick), but the week's best or worst score still gets one.
    ...(rank === 1 ? { sound: "high" as const } : rank === teams ? { sound: "low" as const } : {}),
  };
}

/** The Toilet Bowl's games in a week, by manager. A game still waiting on an earlier result isn't listed. */
export function gamesIn(bracket: PostseasonBracket, seeded: SeededTeam[], week: number) {
  const name = (seed: number) => seeded.find((t) => t.seed === seed)?.manager;
  return bracket.rounds
    .filter((r) => r.week === week)
    .flatMap((r) => r.games)
    .flatMap((g) => {
      const [a, b] = g.slots.map((s) => ("seed" in s ? name(s.seed) : undefined));
      return a && b ? [{ teams: [a, b] as [string, string], scores: g.scores }] : [];
    });
}

// --- Touchdowns -------------------------------------------------------------------

/** In TD_KINDS order. */
const WORDS = ["touchdown pass", "rushing touchdown", "touchdown catch", "return touchdown", "defensive touchdown"];

/** Touchdowns so far, in TD_KINDS order, by playerKey (or "DEF|team"). Only those with one. */
export type Touchdowns = Record<string, number[]>;

/** Everyone's touchdowns now. Someone missing from the live file keeps what he had. */
export function touchdownsIn(live: LivePoints, before: Touchdowns = {}): Touchdowns {
  const out = { ...before };
  const add = (key: string, line: string) => {
    const n = touchdownCounts(line);
    if (n.some(Boolean)) out[key] = n;
    else delete out[key]; // taken back on review
  };
  for (const e of Object.values(live.players)) add(playerKey(e.name, e.team), e.line);
  for (const [team, e] of Object.entries(live.defenses)) add(`DEF|${team}`, e.line);
  return out;
}

const listOf = (counts: number[]) =>
  counts
    .flatMap((n, i) =>
      n > 0
        ? [
            n === 1
              ? WORDS[i]
              : `${n} ${WORDS[i].replace(/touchdown( pass| catch)?$/, (_, x) => (x ? `touchdown${x}es` : "touchdowns"))}`,
          ]
        : [],
    )
    .join(" and ");

/** What a touchdown note needs of a team: a league site team, or a Second Season one (second.ts). */
export type ScoringTeam = Pick<RosterTeam, "manager" | "points"> & {
  players: Pick<RosterPlayer, "name" | "nflTeam" | "position" | "slot">[];
};

/** `hash` opens the scorer's matchup and plays his touchdown there. */
export type TouchdownAlert = Alert & { hash: string };

/**
 * One alert for each of a team's players who has scored since the last look, with the score of the matchup
 * and a roast of whoever's behind (when there's a matchup), harsher the further behind they are (roasts.ts).
 * Bench players count too. Both teams carry their live points. With `longs`, a touchdown of 50+ yards or a
 * pick-six says so, with its own sound.
 */
export function touchdownAlerts(
  team: ScoringTeam,
  /** Null for a team with no game this week: no score in the note. */
  opponent: ScoringTeam | null,
  before: Touchdowns,
  after: Touchdowns,
  live: LivePoints,
  now: number,
  longs?: { before: Longs; after: Longs },
): TouchdownAlert[] {
  const keyOf = (p: ScoringTeam["players"][number]) => scorerKey({ name: p.name, team: p.nflTeam, pos: p.position });
  const sum = (ns: number[] = []) => ns.reduce((a, n) => a + Math.max(0, n), 0);
  // How many touchdowns this manager has heard about this week, from a starting point that changes each
  // week: the roasts are taken in turn by it, so nobody sees the same one twice until the list runs out.
  let heard = hashOf(`${live.week}|${team.manager}`) + team.players.reduce((n, p) => n + sum(before[keyOf(p)]), 0);
  return team.players.flatMap((p) => {
    const key = keyOf(p);
    const fresh = (after[key] ?? []).map((n, i) => n - (before[key]?.[i] ?? 0));
    if (!fresh.some((n) => n > 0)) return [];
    const nth = heard;
    heard += sum(fresh);
    const game = live.games[p.nflTeam];
    // Only while his game is on or just over: a scoring change days later isn't news.
    if (
      !game ||
      game.state === "pre" ||
      (game.state === "post" && (!game.start || now - Date.parse(game.start) >= POST_GAME_MS))
    )
      return [];
    const entry = p.position === "DEF" ? live.defenses[p.nflTeam] : live.players[key];
    const what = `${listOf(fresh)}${p.slot === "BN" || p.slot === "IR" ? " (on your bench)" : ""}${entry ? `, ${entry.points.toFixed(2)} points` : ""}`;
    const hash = touchdownHash(
      key,
      sum(after[key]),
      newTouchdownPoints(before[key] ?? [], after[key], p.position === "DEF"),
      opponent && [team.manager, opponent.manager],
    );
    const isStarter = p.slot !== "BN" && p.slot !== "IR";
    const long = longs && newLong(key, longs.before, longs.after, live, p.position === "DEF");
    const title = !long
      ? `Touchdown! ${p.name}`
      : "pick6" in long
        ? `Pick-six! ${p.name}`
        : `${long.yards}-yard touchdown! ${p.name}`;
    // The clip is for starters. A bench player's gets the plain sound.
    const sound = isStarter ? { sound: long ? ("bigTd" as const) : ("touchdown" as const) } : {};
    if (!opponent)
      return [
        {
          hash,
          to: team.manager,
          title,
          body: `${what[0].toUpperCase()}${what.slice(1)}.`,
          ...sound,
        },
      ];
    const [mine, theirs] = [team.points ?? 0, opponent.points ?? 0];
    const [won, name] = [mine > theirs, opponent.manager];
    const score =
      mine === theirs
        ? `You and ${name} are tied at ${mine.toFixed(2)}.`
        : `You're ${won ? "beating" : "losing to"} ${name} ${mine.toFixed(2)} to ${theirs.toFixed(2)}.`;
    const line =
      mine === theirs
        ? ""
        : touchdownRoast(
            won ? name : team.manager,
            won ? "them" : "you",
            Math.abs(mine - theirs),
            nth,
            won ? team.manager : name,
          );
    const toYou: TouchdownAlert = {
      hash,
      to: team.manager,
      title,
      body: `${what[0].toUpperCase()}${what.slice(1)}. ${score} ${line}`.trim(),
      ...sound,
    };
    // The other team doesn't get a note when someone scores on them (Isaiah's call): only for his mistakes
    // (blunderAlerts). On the page, watching the matchup, it still gets its dark banner (MomentBanners.tsx).
    return [toYou];
  });
}

// --- Mistakes ---------------------------------------------------------------------
// A starter's lost fumble, interception, or missed field goal or extra point: his manager hears about it
// (a roast about himself), and so does the other team's (a roast about him). A bench player's don't cost
// anything, so they're not news.

/** Mistakes so far, in BLUNDERS order, by playerKey. Only those with one. */
export type Blunders = Record<string, number[]>;

/** Everyone's mistakes now. Someone missing from the live file keeps what he had. */
export function blundersIn(live: LivePoints, before: Blunders = {}): Blunders {
  const out = { ...before };
  for (const e of Object.values(live.players)) {
    const key = playerKey(e.name, e.team);
    const n = blunderCounts(e.line);
    if (n.some(Boolean)) out[key] = n;
    else delete out[key];
  }
  return out;
}

const TITLE: Record<Blunder, string> = {
  fumble: "Fumble!",
  int: "Interception!",
  fg: "Missed field goal!",
  xp: "Missed extra point!",
};
const did = (what: Blunder, n: number) =>
  ({
    fumble: n === 1 ? "lost a fumble" : `lost ${n} fumbles`,
    int: n === 1 ? "threw an interception" : `threw ${n} interceptions`,
    fg: n === 1 ? "missed a field goal" : `missed ${n} field goals`,
    xp: n === 1 ? "missed an extra point" : `missed ${n} extra points`,
  })[what];

/** One alert to each side for each of `team`'s starters with a new mistake. `opponent` is null on a bye. */
export function blunderAlerts(
  team: ScoringTeam,
  opponent: ScoringTeam | null,
  before: Blunders,
  after: Blunders,
  live: LivePoints,
  now: number,
): TouchdownAlert[] {
  return team.players.flatMap((p) => {
    if (p.position === "DEF" || p.slot === "BN" || p.slot === "IR") return [];
    const key = playerKey(p.name, p.nflTeam);
    const i = (after[key] ?? []).findIndex((n, k) => n > (before[key]?.[k] ?? 0));
    if (i < 0) return [];
    const game = live.games[p.nflTeam];
    if (
      !game ||
      game.state === "pre" ||
      (game.state === "post" && (!game.start || now - Date.parse(game.start) >= POST_GAME_MS))
    )
      return [];
    const { what, points } = BLUNDERS[i];
    const count = after[key][i];
    const fresh = count - (before[key]?.[i] ?? 0);
    const cost = `${(points * fresh).toFixed(0).replace("-", "\u2212")} ${Math.abs(points * fresh) === 1 ? "point" : "points"}`;
    const sound = blunderSound(what);
    const seed = `${live.week}|${key}|${what}|${count}`;
    const [mine, theirs] = [team.points ?? 0, opponent?.points ?? 0];
    // How far behind the manager whose player it was is (below 0: ahead).
    const behind = theirs - mine;
    const youLine = blunderRoast(team.manager, "you", opponent?.manager ?? null, behind, seed);
    const toYou: TouchdownAlert = {
      hash: blunderHash(key, what, count, opponent && [team.manager, opponent.manager]),
      to: team.manager,
      title: `${TITLE[what]} ${p.name}`,
      body: `${p.name} ${did(what, fresh)}, ${cost}.${
        opponent
          ? ` ${
              mine === theirs
                ? `You and ${opponent.manager} are tied at ${mine.toFixed(2)}.`
                : `You're ${mine > theirs ? "beating" : "losing to"} ${opponent.manager} ${mine.toFixed(2)} to ${theirs.toFixed(2)}.`
            }`
          : ""
      } ${youLine}`.trim(),
      sound,
    };
    if (!opponent) return [toYou];
    const themLine = blunderRoast(team.manager, "them", opponent.manager, behind, seed);
    const toThem: TouchdownAlert = {
      hash: blunderHash(key, what, count, [opponent.manager, team.manager]),
      to: opponent.manager,
      title: `${TITLE[what]} ${team.manager}'s ${p.name}`,
      body: `${p.name} ${did(what, fresh)}, ${cost} for ${team.manager}. ${
        mine === theirs
          ? `You and ${team.manager} are tied at ${mine.toFixed(2)}.`
          : `You're ${theirs > mine ? "beating" : "losing to"} ${team.manager} ${theirs.toFixed(2)} to ${mine.toFixed(2)}.`
      } ${themLine}`.trim(),
      sound,
    };
    return [toYou, toThem];
  });
}
