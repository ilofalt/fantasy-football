import {
  ACTIVE_SIZE,
  ELIGIBLE,
  FAAB_BUDGET,
  LAST_WEEK,
  POSITIONS,
  SLOT_LIMITS,
  SLOT_ORDER,
  STARTER_SLOTS,
  type BetaPlayer,
  type BetaState,
  type Pos,
  type RosterEntry,
} from "./types";
import type { LivePoints } from "../live/types";

// What differs between the leagues the app can run. The beta (and the league site) use the league's own
// settings. Second Season (/ss.html, `state.ss`) is the same app and the same engine over the real NFL
// playoffs: a 12-man guillotine bracket (lose and your whole team goes to waivers, though the Wild Card
// round's best losers go through) with 7 spots (one of each position and a FLEX), one IR spot for a player
// listed as Out, and a bench only for players on a bye. Pages and the engine ask rulesOf(state) instead of
// reading the constants, so a change to one shows up in both.

export interface Rules {
  /** The most players a team can have, IR aside. */
  activeSize: number;
  /** Bench spots to show. */
  bench: number;
  slotLimits: Record<string, number>;
  slotOrder: readonly string[];
  eligible: Record<string, readonly Pos[]>;
  /** One entry per starting spot, in display order. */
  starterSlots: readonly string[];
  positions: readonly Pos[];
}

const LEAGUE: Rules = {
  activeSize: ACTIVE_SIZE,
  bench: 5,
  slotLimits: SLOT_LIMITS,
  slotOrder: SLOT_ORDER,
  eligible: ELIGIBLE,
  starterSlots: STARTER_SLOTS,
  positions: POSITIONS,
};

// --- Second Season -------------------------------------------------------------

/** Starting spots after teams are cut down. */
export const SS_SPOTS = 7;
/** Bench spots, for players on a bye only. */
export const SS_BENCH = 2;
/**
 * IR spots: one, for a player listed as Out or on injured reserve, as in the beta. He doesn't count against
 * the 7, doesn't score there, and a player on it at the deadline is kept along with the 7.
 */
export const SS_IR = 1;

const SS_STARTERS = ["QB", "RB", "WR", "TE", "W/R/T", "K", "DEF"] as const;

const SS_BASE: Rules = {
  activeSize: SS_SPOTS,
  bench: 0,
  // Each round has as many NFL teams playing as managers left (12, 8, 4, 2), so with one of each there's a
  // starting QB, TE, K and DEF for everyone.
  slotLimits: { QB: 1, RB: 1, WR: 1, TE: 1, "W/R/T": 1, K: 1, DEF: 1, BN: 0, IR: SS_IR },
  slotOrder: [...SS_STARTERS, "IR"],
  eligible: ELIGIBLE,
  starterSlots: SS_STARTERS,
  positions: POSITIONS,
};
/** While everyone picks who to keep: the whole Yahoo roster is there, and the starting spots are the picks. */
const SS_KEEP: Rules = {
  ...SS_BASE,
  activeSize: 15,
  bench: 15 - SS_SPOTS,
  slotLimits: { ...SS_BASE.slotLimits, BN: 15 },
  slotOrder: [...SS_STARTERS, "BN", "IR"],
};
/** The Wild Card round: up to two players on a bye can sit on the bench. */
const SS_BYES: Rules = {
  ...SS_KEEP,
  activeSize: SS_SPOTS + SS_BENCH,
  bench: SS_BENCH,
  slotLimits: { ...SS_BASE.slotLimits, BN: SS_BENCH },
};
/** After it, for a team still carrying someone on the bench until the next kickoff. */
const SS_LEFTOVER: Rules = { ...SS_BYES, activeSize: SS_SPOTS };

/** The rounds, as the week numbers the app runs on. ESPN counts its own; its week 4 is the Pro Bowl. */
export const ROUNDS = [
  { week: 19, espn: 1, name: "Wild Card", short: "WC" },
  { week: 20, espn: 2, name: "Divisional", short: "DIV" },
  { week: 21, espn: 3, name: "Conference Championships", short: "CONF" },
  { week: 22, espn: 5, name: "Super Bowl", short: "SB" },
] as const;
export const FIRST_ROUND = ROUNDS[0].week;
export const LAST_ROUND = ROUNDS[ROUNDS.length - 1].week;

type Ss = Pick<BetaState, "ss" | "week">;

const byesOpen = (state: Ss) => !!state.ss?.cut && state.week === FIRST_ROUND && !!state.ss.field?.final;

export function rulesOf(state: Pick<BetaState, "ss" | "week" | "teams"> | null | undefined): Rules {
  if (!state?.ss) return LEAGUE;
  if (!state.ss.cut) return SS_KEEP;
  if (byesOpen(state)) return SS_BYES;
  return Object.values(state.teams).some((t) => t.roster.some((r) => r.slot === "BN")) ? SS_LEFTOVER : SS_BASE;
}

/** Second Season: the commissioner always has 48 hours to veto an accepted trade, as in the beta. */
export const SS_TRADE_REVIEW_HOURS = 48;

/** How long the commissioner has to veto an accepted trade (0: it goes through right away). */
export const reviewHours = (state: Pick<BetaState, "ss" | "settings">): number =>
  state.ss ? SS_TRADE_REVIEW_HOURS : state.settings.tradeReviewHours;

/** Thanksgiving's day in November: the fourth Thursday. */
const thanksgiving = (year: number) => 22 + ((11 - new Date(Date.UTC(year, 10, 1)).getUTCDay()) % 7);

/**
 * When trades close for the season: 11:59 PM Mountain on the commissioner's day, or by default on Yahoo's, the
 * Saturday after Thanksgiving (Nov 28 in 2026). Null when there's none: Second Season, or a commissioner's "none".
 * Offers still open then are closed; a trade already accepted still goes through after its review.
 */
export function tradeDeadline(state: Pick<BetaState, "ss" | "season" | "settings">): number | null {
  if (state.ss || state.settings.tradeDeadline === "none") return null;
  const set = /^(\d{4})-(\d{2})-(\d{2})$/.exec(state.settings.tradeDeadline ?? "");
  const [year, month, day] = set
    ? [Number(set[1]), Number(set[2]) - 1, Number(set[3])]
    : [state.season, 10, thanksgiving(state.season) + 2];
  // 11:59 PM Mountain Standard Time is 6:59 AM UTC the next day.
  return Date.UTC(year, month, day + 1, 6, 59);
}

/** "Sat, Nov 28" */
export const deadlineDay = (at: number) =>
  new Date(at).toLocaleDateString("en-US", {
    timeZone: "America/Denver",
    weekday: "short",
    month: "short",
    day: "numeric",
  });

/** Why a trade can't be made after the deadline. */
export const deadlineText = (at: number) => `The trade deadline was ${deadlineDay(at)}. Trades open again next season.`;

/** Second Season: his NFL team is in the playoffs but has this round off. */
export const onBye = (state: Ss, p: { team: string }) => byesOpen(state) && state.ss!.field!.byes.includes(p.team);

/**
 * Second Season: his NFL team can't make the playoffs, missed them, or has been knocked out of them. Until the
 * field is set, only teams already ruled out count.
 */
export const eliminated = (state: Ss, p: { team: string }) => {
  if (!state.ss) return false;
  const { field, out } = state.ss;
  const missed = field?.final ? !field.teams.includes(p.team) : !!field?.out?.includes(p.team);
  return missed || !!out?.includes(p.team);
};

/** "WR · KC", and in Second Season "WR · KC · Eliminated" once his team is out. */
export const posTeam = (state: Ss, p: { pos: string; team: string }) =>
  `${p.pos} · ${p.team}${eliminated(state, p) ? " · Eliminated" : ""}`;

/** Whether he can be moved to the bench. In Second Season only a player on a bye can. */
export const canBench = (state: Ss, p: { team: string }) => !state.ss?.cut || onBye(state, p);

/**
 * Why nobody can be added right now (by this manager), or null. In Second Season claims are open from the
 * start: before the cut every NFL player is on waivers (second.ts), so they're all claims.
 */
export function addsClosed(state: Ss, manager?: string | null): string | null {
  if (!state.ss) return null;
  if (state.ss.done) return "Second Season is over.";
  if (manager && knockedOut(state, manager)) return KNOCKED_OUT;
  return null;
}

/**
 * Second Season before the cut: the players a team is keeping (its starting spots, and anyone in its IR spot),
 * who a claim can drop.
 */
export const keeping = <T extends { slot: string }>(state: Ss, roster: readonly T[]): T[] =>
  state.ss && !state.ss.cut ? roster.filter((r) => r.slot !== "BN") : [...roster];

/**
 * Second Season: every player in a spot he can play, moving as few as possible, or null if they can't all
 * fit. There's no bench to park anyone on, so adds, claims and trades are arranged here. Players on a bye
 * can take a bench spot. A player already in the IR spot stays there, outside the 7.
 */
export function fitLineup(
  state: Pick<BetaState, "ss" | "week" | "teams">,
  players: readonly (BetaPlayer & { slot?: string })[],
): RosterEntry[] | null {
  const { eligible, slotLimits } = SS_BASE;
  const ir = players.filter((p) => p.slot === "IR");
  const active = players.filter((p) => p.slot !== "IR");
  if (ir.length > SS_IR) return null;
  const open: Record<string, number> = { ...slotLimits, BN: byesOpen(state) ? SS_BENCH : 0 };
  const choices = active.map((p) => {
    const spots = [p.pos as string, "W/R/T"].filter((s) => eligible[s]?.includes(p.pos));
    const all = onBye(state, p) ? ["BN", ...spots] : spots;
    return p.slot && all.includes(p.slot) ? [p.slot, ...all.filter((s) => s !== p.slot)] : all;
  });
  const picked: string[] = [];
  const place = (i: number): boolean => {
    if (i === active.length) return true;
    for (const s of choices[i]) {
      if (!open[s]) continue;
      open[s]--;
      picked[i] = s;
      if (place(i + 1)) return true;
      open[s]++;
    }
    return false;
  };
  if (active.length > SS_SPOTS + SS_BENCH || !place(0)) return null;
  const slotOf = new Map(active.map((p, i) => [p, picked[i]]));
  return players.map((p) => ({ id: p.id, name: p.name, pos: p.pos, team: p.team, slot: slotOf.get(p) ?? "IR" }));
}

/** How many players have to go before this group fits on one team (0 when it does). */
export function overBy(
  state: Pick<BetaState, "ss" | "week" | "teams">,
  players: readonly (BetaPlayer & { slot?: string })[],
): number {
  const active = players.filter((p) => p.slot !== "IR");
  if (!state.ss?.cut) return Math.max(0, active.length - rulesOf(state).activeSize);
  if (fitLineup(state, players)) return 0;
  const byes = Math.min(SS_BENCH, active.filter((p) => onBye(state, p)).length);
  return Math.max(1, active.length - SS_SPOTS - byes);
}

// --- Weeks ---------------------------------------------------------------------

export const roundOf = (week: number) => ROUNDS.find((r) => r.week === week);
/** "Week 15", or in Second Season the round: "Divisional". */
export const weekName = (state: Pick<BetaState, "ss"> | null | undefined, week: number) =>
  (state?.ss && roundOf(week)?.name) || `Week ${week}`;
/** For a narrow column: "15" or "DIV". */
export const weekShort = (state: Pick<BetaState, "ss"> | null | undefined, week: number) =>
  (state?.ss && roundOf(week)?.short) || String(week);
export const lastWeekOf = (state: Pick<BetaState, "ss">) => (state.ss ? LAST_ROUND : LAST_WEEK);

/** Whether the live file is on the week the league is playing. */
export const liveNow = (
  state: Pick<BetaState, "ss" | "week"> | null | undefined,
  live: LivePoints | null | undefined,
): boolean =>
  !!state &&
  !!live &&
  (state.ss
    ? live.seasonType === 3 && roundOf(state.week)?.espn === live.week
    : live.seasonType === 2 && live.week === state.week);

// --- The bracket ---------------------------------------------------------------

// Everyone plays in the Wild Card round, paired from the random draw: 1 vs 12, 2 vs 11 and so on. Its
// winners go through, and so do the losers who scored the most, enough to make 8 (with 12 managers, the
// best 2 of the 6). The rest are out. The 8 are seeded by that round, every winner ahead of every loser,
// and play a fixed bracket from there: 1 vs 8, 4 vs 5, 2 vs 7, 3 vs 6. The best losers trade places if one
// would otherwise meet the manager who just beat them (second.ts, reseed).

/** Managers left after the Wild Card round: one per spot in the bracket for the rounds after it. */
export const SS_FIELD = 2 ** (ROUNDS.length - 1);

/** Where each seed sits in that bracket of 8. */
const SPOTS = [1, 8, 4, 5, 2, 7, 3, 6];

export const KNOCKED_OUT = "You've been knocked out of Second Season, so your team is on waivers.";

/** Second Season: he lost his matchup in some round. */
export const knockedOut = (state: Pick<BetaState, "ss">, manager: string) => state.ss?.gone?.[manager] !== undefined;

/** His number in the draw (1 is best), which breaks ties in the Wild Card round. */
export const drawOf = (state: Pick<BetaState, "ss">, manager: string) => (state.ss?.draw?.indexOf(manager) ?? -1) + 1;

/**
 * His place once the Wild Card round is over (everyone ranked by it, 1 is best), or until then his number in
 * the draw. It's the number the bracket shows, and it breaks ties.
 */
export const seedOf = (state: Pick<BetaState, "ss">, manager: string) =>
  state.ss?.seeds ? state.ss.seeds.indexOf(manager) + 1 : drawOf(state, manager);

/** How many of the Wild Card round's losers go through: 2 with 12 managers. */
export const losersThrough = (state: Pick<BetaState, "ss">) =>
  Math.max(0, Math.min(SS_FIELD, state.ss?.draw?.length ?? 0) - Math.ceil((state.ss?.draw?.length ?? 0) / 2));

/**
 * A round's spots, top to bottom. Each side lists who can still land there: one manager once it's settled,
 * more while earlier rounds are being played, and none for a bye.
 */
export function bracketPairs(state: Pick<BetaState, "ss">, week: number): [string[], string[]][] {
  const { draw, seeds, gone = {} } = state.ss ?? {};
  const round = ROUNDS.findIndex((r) => r.week === week);
  if (!draw || round < 0) return [];
  // The Wild Card round, from the draw. With an odd number of managers, the one in the middle sits it out.
  if (round === 0) {
    const n = draw.length;
    return Array.from({ length: Math.ceil(n / 2) }, (_, i) => [[draw[i]], n - 1 - i > i ? [draw[n - 1 - i]] : []]);
  }
  const alive = (m: string | undefined): m is string => m !== undefined && (gone[m] ?? Infinity) >= week;
  // Until the Wild Card round is over, anyone still in could land in any spot that will be filled.
  const anyone = draw.filter(alive);
  const filled = Math.min(SS_FIELD, draw.length);
  const half = 2 ** (round - 1);
  const side = (from: number) => {
    const spots = SPOTS.slice(from, from + half);
    if (!seeds) return spots.some((n) => n <= filled) ? anyone : [];
    return spots.map((n) => seeds[n - 1]).filter(alive);
  };
  return Array.from({ length: SPOTS.length / (2 * half) }, (_, i) => [side(2 * half * i), side(2 * half * i + half)]);
}

/** The games of a round that have both managers. */
export const bracketGames = (state: Pick<BetaState, "ss">, week: number): [string, string][] =>
  bracketPairs(state, week).flatMap(([a, b]) =>
    a.length === 1 && b.length === 1 ? [[a[0], b[0]] as [string, string]] : [],
  );

/** Managers who sit a round out and move on. */
export const bracketByes = (state: Pick<BetaState, "ss">, week: number): string[] =>
  bracketPairs(state, week).flatMap(([a, b]) =>
    a.length === 1 && !b.length ? a : b.length === 1 && !a.length ? b : [],
  );

// --- Earning FAAB --------------------------------------------------------------

/**
 * Second Season pays FAAB the first time a manager does each of these, so everyone learns the app. Everyone
 * starts with SS_FAAB_START, and the required ones bring it to SS_FAAB_FULL; the extra one (a trade) is the
 * only way past it.
 */
export const BONUSES = [
  { id: "notify", label: "Turn on notifications", faab: 5, tab: null, extra: false },
  { id: "chat", label: "Post in the chat", faab: 5, tab: "chat", extra: false },
  { id: "block", label: "Put a player on the trade block", faab: 5, tab: "trades", extra: false },
  { id: "claim", label: "Have a waiver claim settle, won or lost", faab: 10, tab: "players", extra: false },
  { id: "offer", label: "Send a trade offer", faab: 10, tab: "trades", extra: false },
  { id: "suggest", label: "Send a bug or idea to the Suggestion Box", faab: 10, tab: "suggestions", extra: false },
  { id: "trade", label: "Complete a trade", faab: 15, tab: "trades", extra: true },
] as const;
export type BonusId = (typeof BONUSES)[number]["id"];

/** The FAAB everyone has once every required bonus is paid: the beta's budget. */
export const SS_FAAB_FULL = FAAB_BUDGET;
/** Second Season's starting FAAB: the full budget less the required bonuses ($55). */
export const SS_FAAB_START = SS_FAAB_FULL - BONUSES.reduce((n, b) => n + (b.extra ? 0 : b.faab), 0);
/** The most a manager can earn to: every bonus paid ($115). */
export const SS_FAAB_MOST = SS_FAAB_START + BONUSES.reduce((n, b) => n + b.faab, 0);
