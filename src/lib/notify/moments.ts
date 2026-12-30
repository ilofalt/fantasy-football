import { POST_GAME_MS } from "@/lib/live/season";
import { type LiveGame, type LivePoints } from "@/lib/live/types";
import { scorerKey } from "@/lib/permalink";
import type { Touchdowns, ScoringTeam, TouchdownAlert } from "./alerts";
import { momentRoast } from "./moment-roasts";
import { touchdownRoast } from "./roasts";
import { roomAfter, scoreLine } from "./fit";

// The live notifications besides touchdowns and mistakes (alerts.ts): a long touchdown or pick-six, a 50+ yard
// field goal, and a game decided before its last game is over. The other team's touchdowns, and the long
// ones folded into the touchdown's own note, are in touchdownAlerts.

/** A link to a manager's matchup, or his team on a bye. (Its animation is asked for in the query: withFx.) */
export const momentHash = (game: [string, string] | null) =>
  game ? `#matchups/${game.join("-vs-").toLowerCase()}` : "#team";

/** Whether a game is on, or just over: a scoring change days later isn't news. */
export const recentGame = (game: LiveGame | undefined, now: number) =>
  !!game &&
  game.state !== "pre" &&
  !(game.state === "post" && (!game.start || now - Date.parse(game.start) >= POST_GAME_MS));

const starter = (p: { slot: string }) => p.slot !== "BN" && p.slot !== "IR";

// --- Long ones --------------------------------------------------------------------

/** Each player's long touchdowns, long field goals and pick-sixes so far ([td, fg, pick6]), by scorerKey. */
export type Longs = Record<string, number[]>;

/** Everyone's long ones now (LiveEntry.long). Someone missing from the live file keeps what he had. */
export function longsIn(live: LivePoints, before: Longs = {}): Longs {
  const out = { ...before };
  const add = (key: string, n: number[]) => {
    if (n.some(Boolean)) out[key] = n;
    else delete out[key];
  };
  for (const [key, e] of Object.entries(live.players)) add(key, [e.long?.td?.length ?? 0, e.long?.fg?.length ?? 0, 0]);
  for (const [team, e] of Object.entries(live.defenses)) add(`DEF|${team}`, [0, 0, e.long?.pick6 ?? 0]);
  return out;
}

/** His newest long touchdown's yards and new pick-sixes, since `before`: what touchdownAlerts calls out. */
export function newLong(key: string, before: Longs, after: Longs, live: LivePoints, isDefense: boolean) {
  const was = before[key] ?? [0, 0, 0];
  const now = after[key] ?? [0, 0, 0];
  if (isDefense) return now[2] > was[2] ? { pick6: true as const } : null;
  if (now[0] <= was[0]) return null;
  return { yards: live.players[key]?.long?.td?.at(-1) ?? 50 };
}


/**
 * A long field goal by one of `team`'s starters, and a long touchdown whose distance came in after its own
 * touchdown note had gone (ESPN's play-by-play runs behind its box score): one note each, to his manager,
 * with the roast of whoever's behind, as for a touchdown.
 */
export function longAlerts(
  team: ScoringTeam,
  opponent: ScoringTeam | null,
  before: Longs,
  after: Longs,
  /** The touchdowns as of the last look and now: one told about just now has its distance in its own note. */
  tdBefore: Touchdowns,
  tdAfter: Touchdowns,
  live: LivePoints,
  now: number,
): TouchdownAlert[] {
  const game = opponent && ([team.manager, opponent.manager] as [string, string]);
  return team.players.flatMap((p, i) => {
    if (!starter(p) || !recentGame(live.games[p.nflTeam], now)) return [];
    const key = scorerKey({ name: p.name, team: p.nflTeam, pos: p.position });
    const was = before[key] ?? [0, 0, 0];
    const is = after[key] ?? [0, 0, 0];
    const entry = live.players[key];
    const out: TouchdownAlert[] = [];
    const roastFor = (seed: number, room: number) => {
      if (!opponent) return "";
      const [mine, theirs] = [team.points ?? 0, opponent.points ?? 0];
      if (mine === theirs) return "";
      const won = mine > theirs;
      return touchdownRoast(
        won ? opponent.manager : team.manager,
        won ? "them" : "you",
        Math.abs(mine - theirs),
        seed,
        won ? team.manager : opponent.manager,
        room,
      );
    };
    /** What happened, then the score and a roast that fit (fit.ts). The title has the player's name. */
    const say = (what: string, seed: number) => {
      if (!opponent) return what;
      const lead = `${what} ${scoreLine(team.points ?? 0, opponent.points ?? 0, opponent.manager)}`;
      return `${lead} ${roastFor(seed, roomAfter(lead))}`.trimEnd();
    };
    if (is[1] > was[1]) {
      const yards = entry?.long?.fg?.at(-1) ?? 50;
      out.push({
        hash: momentHash(game),
        to: team.manager,
        title: `${yards}-yard field goal! ${p.name}`,
        body: say(`Drilled it from ${yards}.`, is[1] + i),
        sound: "longFg",
      });
    }
    const toldTd = (tdAfter[key] ?? []).some((n, k) => n > (tdBefore[key]?.[k] ?? 0));
    if (is[0] > was[0] && !toldTd) {
      const yards = entry?.long?.td?.at(-1) ?? 50;
      out.push({
        hash: momentHash(game),
        to: team.manager,
        title: `That TD went ${yards} yards! ${p.name}`,
        body: say(`A ${yards}-yard touchdown.`, is[0] + i + 7),
        sound: "bigTd",
      });
    }
    return out;
  });
}

// --- A game decided early -----------------------------------------------------------

/** The most a player still to play could still lose: a defense's points-allowed tiers, a kicker's misses, a turnover. */
const ROOM: Record<string, number> = { DEF: 10, K: 3 };
const roomOf = (pos: string) => ROOM[pos] ?? 4;

/** A team's starters whose games aren't over yet. */
const stillToPlay = (t: ScoringTeam, live: LivePoints) =>
  t.players.filter((p) => starter(p) && live.games[p.nflTeam] && live.games[p.nflTeam].state !== "post");

/**
 * One matchup, once it's settled before every game is over: the team behind has nobody left to play, and the
 * team ahead is up by more than its own players still to play could lose. Its winner hears he's clinched it
 * and its loser that it's over. Null until then, and for a game within a point when everyone's done (the
 * final numbers decide that one), and days later. `key` is the same for both teams, to remember it's been told.
 */
export function decidedAlerts(
  a: ScoringTeam,
  b: ScoringTeam,
  live: LivePoints,
  now: number,
): { key: string; alerts: TouchdownAlert[] } | null {
  const [pa, pb] = [a.points ?? 0, b.points ?? 0];
  if (pa === pb) return null;
  // Only while one of their games is on or just over: a game that ended days ago isn't news.
  if (![...a.players, ...b.players].some((p) => starter(p) && recentGame(live.games[p.nflTeam], now))) return null;
  const [lead, trail] = pa > pb ? [a, b] : [b, a];
  const margin = Math.round(Math.abs(pa - pb) * 100) / 100;
  if (stillToPlay(trail, live).length) return null;
  const left = stillToPlay(lead, live);
  if (left.length ? margin <= left.reduce((n, p) => n + roomOf(p.position), 0) : margin < 1) return null;
  const key = `${live.week}|${[a.manager, b.manager].sort().join("|")}`;
  const by = margin.toFixed(2);
  const pending = left.length
    ? `${trail.manager} has nobody left to play, and you're up ${by}.`
    : `Everyone's done, and you're up ${by}.`;
  const over = `${left.length ? "You have nobody left to play" : "Everyone's done"}, and ${lead.manager} is up ${by}.`;
  return {
    key,
    alerts: [
      {
        hash: momentHash([lead.manager, trail.manager]),
        to: lead.manager,
        title: `You've clinched it vs. ${trail.manager} 🔒`,
        body: `${pending} ${momentRoast("clinched", trail.manager, key, roomAfter(pending))}`,
        sound: "clinched",
      },
      {
        hash: momentHash([trail.manager, lead.manager]),
        to: trail.manager,
        title: `It's over against ${lead.manager}`,
        body: `${over} ${momentRoast("dead", trail.manager, key, roomAfter(over))}`,
        sound: "dead",
      },
    ],
  };
}
