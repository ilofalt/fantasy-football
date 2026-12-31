import { sidesOf, betHeading } from "@/lib/bets/kinds";
import type { Bet } from "@/lib/bets/types";
import { dropsOf, partiesOf, sentBy, sentTo } from "./engine";
import { BONUSES, eliminated, weekName } from "./rules";
import { SLOT_ORDER, type BetaPlayer, type BetaState, type BetaTrade, type Claim, type TradeAssets } from "./types";

// The action log: everything a manager does in the beta and Second Season that could matter in a dispute, and
// everything that happens to his team, with the time the server got it. It's worked out by comparing the league
// before and after each save, so no move can go around it, whoever or whatever made it. Final scores, moves that
// were refused and account activity (logins, password changes) are in it too. Chat, trade messages and button
// presses aren't. How it's kept: lambda/auth/actions.ts.

export type ActionKind = "lineup" | "roster" | "waivers" | "trades" | "faab" | "bets" | "scores" | "account" | "other";

export interface ActionEntry {
  id: string;
  /** When the server got it, epoch ms. */
  at: number;
  /** Whose log it's in. */
  manager: string;
  /** Who did it: a manager, or null when the app did it on its own (waivers clearing, a week closing). */
  by: string | null;
  kind: ActionKind;
  text: string;
  detail?: string;
  /** The app turned it down, and `detail` says why. */
  refused?: true;
  /** The commissioner changed something of his: it shows in his bell too. (His call on a trade shows there as a trade.) */
  commish?: true;
}
export type ActionDraft = Omit<ActionEntry, "id">;

const one = (p: Pick<BetaPlayer, "name" | "pos" | "team">) => `${p.name} (${p.pos}, ${p.team})`;
const list = (items: readonly string[]) => items.join(", ") || "nothing";
const and = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The whole roster by spot, so any moment's lineup can be read straight from the log. */
export function lineupText(state: BetaState, manager: string): string {
  const order = (slot: string) => (SLOT_ORDER as readonly string[]).indexOf(slot);
  return [...(state.teams[manager]?.roster ?? [])]
    .sort((a, b) => order(a.slot) - order(b.slot))
    .map((r) => `${r.slot} ${r.name}`)
    .join(" · ");
}

const assets = (t: BetaTrade, a: TradeAssets) =>
  list([...a.players.map((id) => t.names[id] ?? id), ...a.picks, ...(a.faab ? [`$${a.faab} FAAB`] : [])]);

/** A trade as one team sees it. */
function deal(t: BetaTrade, m: string): string {
  const drops = dropsOf(t, m);
  return `Sends ${assets(t, sentBy(t, m))}. Gets ${assets(t, sentTo(t, m))}.${
    drops.length ? ` Drops ${list(drops.map((id) => t.names[id] ?? id))}.` : ""
  }`;
}

const claimText = (state: BetaState, c: Claim) => {
  const drop = c.dropId ? state.teams[c.manager]?.roster.find((r) => r.id === c.dropId) : null;
  return `${one(c.player)} for $${c.bid}${c.dropId ? `, dropping ${drop?.name ?? c.dropId}` : ""}${c.toIr ? ", to IR" : ""}`;
};

const inOrder = (claims: readonly Claim[], m: string) =>
  claims
    .filter((c) => c.manager === m)
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0) || a.createdAt - b.createdAt);

/** Where every team stands, for the day the log starts (or the league does). */
export const startingPoint = (state: BetaState, at: number): ActionDraft[] =>
  Object.keys(state.teams).flatMap((manager) => {
    const claims = inOrder(state.claims, manager);
    const base = { at, manager, by: null };
    return [
      {
        ...base,
        kind: "other" as const,
        text: `Starting point: $${state.teams[manager].faab} FAAB, waiver priority ${state.waiverPriority.indexOf(manager) + 1}`,
        detail: lineupText(state, manager),
      },
      ...(claims.length
        ? [
            {
              ...base,
              kind: "waivers" as const,
              text: "Claims already in",
              detail: claims.map((c, i) => `${i + 1}. ${claimText(state, c)}`).join(" · "),
            },
          ]
        : []),
    ];
  });

/** A commissioner's changes that touch the whole league: they go in everyone's log. */
const LEAGUE_WIDE = new Set([
  "reset-rosters",
  "keeper-rules",
  "next-season",
  "finalize-week",
  "set-matchups",
  "generate-schedule",
  "settings",
]);

/** What changed in the league's settings, in words. */
function settingsText(a: BetaState, b: BetaState): string[] {
  const hours = (h: number) => (h ? `${h} hours` : "no review");
  return [
    ...(a.settings.tradeReviewHours !== b.settings.tradeReviewHours
      ? [`Trade review went from ${hours(a.settings.tradeReviewHours)} to ${hours(b.settings.tradeReviewHours)}.`]
      : []),
    ...(a.settings.lineupsLocked !== b.settings.lineupsLocked
      ? [`Lineups were ${b.settings.lineupsLocked ? "locked" : "unlocked"}.`]
      : []),
    ...(a.settings.tradeDeadline !== b.settings.tradeDeadline
      ? [
          `The trade deadline is now ${b.settings.tradeDeadline === "none" ? "off" : (b.settings.tradeDeadline ?? "the Saturday after Thanksgiving")}.`,
        ]
      : []),
    ...(a.week !== b.week ? [`The league went from Week ${a.week} to Week ${b.week}.`] : []),
  ];
}

const pts = (n: number | null | undefined) => (n === null || n === undefined ? "no points" : n.toFixed(2));

/** A manager's opponents by week. */
const opponents = (s: BetaState, m: string) =>
  Object.fromEntries(
    Object.entries(s.matchups).flatMap(([wk, games]) => {
      const g = games.find(([a, b]) => a === m || b === m);
      return g ? [[wk, g[0] === m ? g[1] : g[0]]] : [];
    }),
  );

/** Final scores, with every starter's points, whatever changed in them later, and who he plays. */
function scoreActions(
  before: BetaState,
  after: BetaState,
  m: string,
  add: (manager: string, kind: ActionKind, text: string, detail?: string) => void,
) {
  if (before.season !== after.season) return;
  const [oppWas, opp] = [opponents(before, m), opponents(after, m)];
  const set = Object.keys(opp).filter((wk) => opp[wk] !== oppWas[wk]);
  if (set.length)
    add(
      m,
      "scores",
      set.length === 1
        ? `${weekName(after, Number(set[0]))} matchup set: against ${opp[set[0]]}`
        : `Matchups set for ${set.length} weeks`,
      set.length === 1
        ? oppWas[set[0]] && `It was ${oppWas[set[0]]}`
        : set.map((wk) => `${weekName(after, Number(wk))} ${opp[wk]}`).join(" · "),
    );
  // Weeks played before the league started here come over from Yahoo all at once: one entry for the lot.
  const fresh = Object.keys(after.scores).filter((wk) => !before.scores[wk] && after.scores[wk][m] !== undefined);
  if (fresh.length > 1)
    add(
      m,
      "scores",
      `Final scores added for ${fresh.length} earlier weeks`,
      fresh.map((wk) => `${weekName(after, Number(wk))} ${pts(after.scores[wk][m])}`).join(" · "),
    );
  for (const [wk, scores] of Object.entries(after.scores)) {
    if (fresh.length > 1 && fresh.includes(wk)) continue;
    const [was, now] = [before.scores[wk]?.[m], scores[m]];
    const box = after.boxes?.[wk]?.[m];
    if (now === undefined) continue;
    if (was === undefined) {
      const them = opp[wk] ? scores[opp[wk]] : undefined;
      const result =
        them === undefined
          ? ""
          : `, ${now > them ? "beat" : now < them ? "lost to" : "tied"} ${opp[wk]} (${pts(them)})`;
      const starters = box?.filter((e) => e.slot !== "BN" && e.slot !== "IR");
      add(
        m,
        "scores",
        `${weekName(after, Number(wk))} final: ${pts(now)}${result}`,
        starters?.map((e) => `${e.slot} ${e.name} ${pts(e.points)}`).join(" · "),
      );
      continue;
    }
    const boxWas = before.boxes?.[wk]?.[m];
    const players = (box ?? []).flatMap((e) => {
      const old = boxWas?.find((x) => x.id === e.id);
      if (!old || old.points === e.points) return [];
      const bench = e.slot === "BN" || e.slot === "IR" ? ", bench" : "";
      return [`${e.name} (${e.slot}${bench}) ${pts(old.points)} → ${pts(e.points)}`];
    });
    if (was !== now || players.length)
      add(
        m,
        "scores",
        was !== now
          ? `${weekName(after, Number(wk))} score corrected from ${pts(was)} to ${pts(now)}`
          : `${weekName(after, Number(wk))} player points corrected, your score is still ${pts(now)}`,
        players.join(" · "),
      );
  }
}

/** What a commissioner's tool is called in the log. */
const COMMISH: Record<string, string> = {
  init: "Started the league",
  "trade-review": "Reviewed a trade",
  "reset-rosters": "Reset every roster to Yahoo's",
  "edit-roster": "Edited a roster",
  undo: "Undid a move",
  "keeper-rules": "Changed the keeper rules",
  "next-season": "Started the next season",
  "finalize-week": "Finalized a week",
  "set-matchups": "Set matchups",
  "generate-schedule": "Generated the schedule",
  "adjust-points": "Adjusted a team's points",
  settings: "Changed the settings",
  "set-faab": "Set a team's FAAB",
};

/**
 * Everything that changed between two saves, for each team it touched. `by` is who asked for it (null: it came
 * due on its own), `action` what he asked for, and `about` the rest of a commissioner's request. `gameOf` says
 * where an NFL team's game stood, for the players who moved.
 */
export function actionsBetween(
  before: BetaState | null,
  after: BetaState,
  at: number,
  by: string | null,
  action = "",
  about = "",
  gameOf?: (team: string) => string,
): ActionDraft[] {
  if (before === after) return [];
  const out: ActionDraft[] = [];
  const commish = !!by && action in COMMISH;
  const add = (manager: string, kind: ActionKind, text: string, detail?: string) =>
    out.push({
      at,
      manager,
      by,
      kind,
      text,
      ...(detail ? { detail } : {}),
      ...(commish && action !== "trade-review" && manager !== by ? { commish: true as const } : {}),
    });
  const games = (players: readonly BetaPlayer[]) =>
    gameOf && players.length ? ` Games: ${players.map((p) => `${p.name} ${gameOf(p.team)}`).join("; ")}.` : "";

  if (!before) {
    out.push(...startingPoint(after, at));
  } else {
    const wasTrade = new Map(before.trades.map((t) => [t.id, t]));
    const done = after.trades.filter((t) => t.status === "completed" && wasTrade.get(t.id)?.status !== "completed");
    for (const t of after.trades) tradeActions(wasTrade.get(t.id), t, by, add);

    for (const m of Object.keys(after.teams)) {
      const [a, b] = [before.teams[m], after.teams[m]];
      if (!a) continue;

      // Waivers: claims put in, changed, ranked and taken back, then how a run went.
      const runs = (after.waiverRuns?.[m] ?? []).filter((r) => !before.waiverRuns?.[m]?.some((x) => x.at === r.at));
      const settled = runs.flatMap((r) => r.results);
      const [claimsWere, claims] = [inOrder(before.claims, m), inOrder(after.claims, m)];
      const were = new Map(claimsWere.map((c) => [c.id, c]));
      for (const c of claims) {
        const was = were.get(c.id);
        if (!was) add(m, "waivers", `Put in a waiver claim on ${claimText(after, c)}`);
        else if (was.bid !== c.bid || was.dropId !== c.dropId || was.toIr !== c.toIr)
          add(m, "waivers", `Changed a waiver claim to ${claimText(after, c)}`, `It was ${claimText(before, was)}`);
      }
      for (const c of claimsWere)
        if (!claims.some((x) => x.id === c.id) && !settled.some((r) => r.player.id === c.player.id))
          add(
            m,
            "waivers",
            `${by === m ? "Cancelled the" : "Removed the"} waiver claim on ${claimText(before, c)}`,
            goneBecause(before, after, m, c, commish),
          );
      const ids = (cs: Claim[], others: Claim[]) => cs.map((c) => c.id).filter((id) => others.some((x) => x.id === id));
      if (!same(ids(claimsWere, claims), ids(claims, claimsWere)))
        add(m, "waivers", "Ranked waiver claims", claims.map((c, i) => `${i + 1}. ${claimText(after, c)}`).join(" · "));
      for (const r of settled)
        add(
          m,
          "waivers",
          `Waiver claim ${r.outcome}: ${one(r.player)} for $${r.bid}${r.dropped ? `, dropped ${r.dropped}` : ""}`,
          r.why,
        );
      const spot = (s: BetaState) => s.waiverPriority.indexOf(m) + 1;
      if (spot(before) !== spot(after))
        add(m, "waivers", `Waiver priority went from ${spot(before)} to ${spot(after)}`);

      // Players in and out, and why.
      const joined = b.roster.filter((r) => !a.roster.some((x) => x.id === r.id));
      const left = a.roster.filter((r) => !b.roster.some((x) => x.id === r.id));
      const mine = done.filter((t) => partiesOf(t).includes(m));
      const team =
        after.ss?.gone?.[m] !== undefined && before.ss?.gone?.[m] === undefined
          ? `knocked out in the ${weekName(after, after.ss.gone[m])} round`
          : after.ss?.cut && !before.ss?.cut
            ? "the cut to 7"
            : after.ss?.rolled && !before.ss?.rolled
              ? "everyone's final Yahoo roster"
              : commish
                ? "the commissioner's change"
                : by === m
                  ? ""
                  : "automatic";
      const why = (id: string, name: string) =>
        mine.some((t) => [...sentTo(t, m).players, ...sentBy(t, m).players, ...dropsOf(t, m)].includes(id))
          ? "trade"
          : settled.some((r) => r.outcome === "won" && (r.player.id === id || r.dropped === name))
            ? "waiver claim"
            : team;
      const line = (verb: string, r: BetaPlayer) => {
        const w = why(r.id, r.name);
        return `${verb} ${one(r)}${w ? ` (${w})` : ""}`;
      };
      if (joined.length || left.length)
        add(
          m,
          "roster",
          [
            ...joined.map((r) => line("Added", r)),
            ...left.map((r) => line("Lost", r).replace("Lost", by === m ? "Dropped" : "Lost")),
          ].join("; "),
          `Roster now: ${lineupText(after, m)}.${by ? games([...joined, ...left]) : ""}`,
        );

      // Lineup moves by players who stayed.
      const moved = b.roster.flatMap((r) => {
        const was = a.roster.find((x) => x.id === r.id);
        return was && was.slot !== r.slot ? [{ r, text: `${r.name} ${was.slot} → ${r.slot}` }] : [];
      });
      if (moved.length)
        add(
          m,
          "lineup",
          `Lineup: ${moved.map((x) => x.text).join(", ")}`,
          `Lineup now: ${lineupText(after, m)}.${games(moved.map((x) => x.r))}`,
        );

      if (a.faab !== b.faab) {
        const earned = (after.ss?.earned[m] ?? []).filter((x) => !before.ss?.earned[m]?.includes(x));
        const reasons = [
          ...settled.filter((r) => r.outcome === "won" && r.bid).map((r) => `$${r.bid} on ${r.player.name}`),
          ...mine.filter((t) => sentBy(t, m).faab || sentTo(t, m).faab).map(() => "trade"),
          ...earned.map((x) => `bonus: ${BONUSES.find((y) => y.id === x)?.label ?? x}`),
          ...(commish ? ["the commissioner's change"] : []),
        ];
        add(m, "faab", `FAAB went from $${a.faab} to $${b.faab}`, reasons.join(", ") || undefined);
      }
      if (!same(a.picks, b.picks))
        add(
          m,
          "trades",
          `Draft picks: gained ${list(b.picks.filter((p) => !a.picks.includes(p)))}; gave up ${list(a.picks.filter((p) => !b.picks.includes(p)))}`,
        );
      const nameOf = (id: string) => [...b.roster, ...a.roster].find((r) => r.id === id)?.name ?? id;
      const block = after.block?.[m] ?? [];
      if (!same(before.block?.[m] ?? [], block)) add(m, "trades", `Trade block: ${list(block.map(nameOf))}`);
      const keep = after.keepers?.picks[m] ?? [];
      if (!same(before.keepers?.picks[m] ?? [], keep)) add(m, "roster", `Keepers: ${list(keep.map(nameOf))}`);
      for (const x of after.adjustments)
        if (x.manager === m && !before.adjustments.some((y) => same(x, y)))
          add(m, "other", `${weekName(after, x.week)} points adjusted by ${x.delta > 0 ? "+" : ""}${x.delta}`, x.note);
      const lostIn = after.ss?.gone?.[m];
      if (lostIn !== undefined && before.ss?.gone?.[m] === undefined)
        add(m, "scores", `Knocked out in the ${weekName(after, lostIn)} round`);
      scoreActions(before, after, m, add);
    }
  }

  if (commish) {
    const seen = new Set((before?.log ?? []).map((l) => `${l.at} ${l.text}`));
    const said = after.log.filter((l) => l.kind === "commish" && !seen.has(`${l.at} ${l.text}`)).map((l) => l.text);
    const changed = before ? settingsText(before, after) : [];
    add(by, "other", `Commissioner: ${COMMISH[action]}`, [...said, ...changed, about].filter(Boolean).join(" "));
    if (LEAGUE_WIDE.has(action))
      for (const m of Object.keys(after.teams))
        if (m !== by) add(m, "other", `The commissioner ${lower(COMMISH[action])}`, [...said, ...changed].join(" "));
  } else if (by && action === "lineup" && !out.some((x) => x.manager === by))
    add(by, "lineup", "Saved the lineup with nothing changed", lineupText(after, by));
  return out;
}

const lower = (t: string) => t[0].toLowerCase() + t.slice(1);

/** Why a claim is gone without having settled. */
function goneBecause(before: BetaState, after: BetaState, m: string, c: Claim, commish: boolean): string | undefined {
  if (after.claims.some((x) => x.manager === m && x.player.id === c.player.id))
    return "A new claim on him replaced it.";
  if (after.season !== before.season) return "A new season started.";
  if (after.ss?.gone?.[m] !== undefined) return "You were knocked out.";
  if (eliminated(after, c.player)) return `${c.player.team} can't play again this season.`;
  const owner = Object.values(after.teams).find((t) => t.roster.some((r) => r.id === c.player.id))?.manager;
  if (owner) return owner === m ? "He's already on your team." : `He's on ${owner}'s team.`;
  if (commish) return "The commissioner's change removed it.";
  return undefined;
}

function tradeActions(
  was: BetaTrade | undefined,
  t: BetaTrade,
  by: string | null,
  add: (manager: string, kind: ActionKind, text: string, detail?: string) => void,
) {
  const parties = partiesOf(t);
  const others = parties.slice(1);
  const whose = (m: string) => (m === t.from ? "your" : `${t.from}'s`);
  const accepted = (t.accepted ?? []).filter((a) => !was?.accepted?.includes(a));
  for (const m of parties) {
    if (!was)
      add(
        m,
        "trades",
        m === t.from
          ? `${t.counterOf ? "Countered with a trade offer" : "Sent a trade offer"} to ${and(others)}`
          : `Got a trade ${t.counterOf ? "counteroffer" : "offer"} from ${t.from}`,
        deal(t, m),
      );
    for (const a of accepted)
      add(
        m,
        "trades",
        a === m ? `Accepted ${t.from}'s trade offer` : `${a} accepted ${whose(m)} trade offer`,
        deal(t, m),
      );
    // After its review: waiting on a team to make room, and that team picking who to drop.
    if (t.room && !was?.room)
      add(
        m,
        "trades",
        `The trade is waiting on ${and(t.room.managers)} to make room until ${stamp(t.room.until)}`,
        deal(t, m),
      );
    const dropping = was?.status === "review" ? dropsOf(t, m).filter((id) => !dropsOf(was, m).includes(id)) : [];
    if (dropping.length)
      add(m, "trades", `Picked ${list(dropping.map((id) => t.names[id] ?? id))} to drop for the trade`, deal(t, m));
    if (!was || was.status === t.status) continue;
    const ended: Partial<Record<BetaTrade["status"], string>> = {
      review: `The trade is with the commissioner${t.reviewUntil ? ` until ${stamp(t.reviewUntil)}` : ""}`,
      completed: "The trade went through",
      rejected:
        by === m ? `Turned down ${t.from}'s trade offer` : `${by ?? "The app"} turned down ${whose(m)} trade offer`,
      cancelled:
        by === t.from
          ? m === by
            ? `Withdrew the trade offer to ${and(others)}`
            : `${t.from} withdrew his trade offer`
          : "The trade offer was cancelled",
      vetoed: "The commissioner vetoed the trade",
      failed: "The trade failed",
    };
    const text = ended[t.status];
    if (text) add(m, "trades", text, `${t.reason ? `${t.reason} ` : ""}${deal(t, m)}`);
  }
}

/** A time in the league's zone, for text that's saved. */
const stamp = (ms: number) =>
  new Date(ms).toLocaleString("en-US", {
    timeZone: "America/Denver",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

/** A side bet placed, countered, taken, withdrawn or settled, for both sides. */
export function betActions(was: Bet | null, bet: Bet, at: number, by: string | null): ActionDraft[] {
  const sides = sidesOf(bet);
  return [bet.bettor, bet.taker].flatMap((m) => {
    if (!m) return [];
    const me = by === m;
    const who = me ? "" : `${by} `;
    const text = !was
      ? `Put up a $${bet.amount} side bet`
      : bet.status === "matched"
        ? `${who}${me ? "Took" : "took"} the $${bet.amount} bet`
        : bet.status === "countered"
          ? `${who}${me ? "Countered" : "countered"} at $${bet.amount} (it was $${was.amount})`
          : bet.status === "cancelled"
            ? `${who}${me ? "Cancelled" : "cancelled"} the $${bet.amount} bet`
            : bet.winner === null
              ? `The $${bet.amount} bet was a push`
              : `${bet.winner === m ? "Won" : "Lost"} the $${bet.amount} bet`;
    return [
      {
        at,
        manager: m,
        by,
        kind: "bets" as const,
        text,
        detail: `${betHeading(bet)}. ${m === bet.bettor ? sides.bettor : sides.taker}${
          bet.taker ? `, against ${m === bet.bettor ? bet.taker : bet.bettor}` : ""
        }`,
      },
    ];
  });
}
