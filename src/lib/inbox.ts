import { partiesOf, threadOf, waitingOn } from "./beta/engine";
import type { BetaState, BetaTrade, ClaimResult, WaiverRun } from "./beta/types";
import { sidesOf } from "./bets/kinds";
import { isPush, responderOf, type Bet } from "./bets/types";

// The inbox: everything that's happened to you in one list, under the bell in the header. Trades
// (offers waiting on you, answers to yours, messages in their threads), waiver results, and on the
// league site your SportsBook bets. Items waiting on you always count; the rest count until you open it.

export interface InboxItem {
  key: string;
  at: number;
  kind: "trade" | "waiver" | "bet";
  text: string;
  /** Waiting on you to answer (counts until it's answered, not just until the inbox is opened). */
  action?: boolean;
  /** The page it opens. */
  tab: "trades" | "waivers" | "activity" | "sportsbook";
  /** A waiver run: each of your claims and how it went, in the order you ranked them. */
  lines?: { outcome: ClaimResult["outcome"]; text: string }[];
}

/** How far back the inbox looks. */
export const INBOX_DAYS = 14;
const DAY = 86_400_000;

const others = (t: BetaTrade, me: string) => {
  const o = partiesOf(t).filter((m) => m !== me);
  return o.length > 1 ? `${o[0]} and ${o[1]}` : o[0];
};
const quote = (text: string) => (text.length > 90 ? `“${text.slice(0, 88).trimEnd()}…”` : `“${text}”`);

function tradeItems(state: BetaState, me: string): InboxItem[] {
  const out: InboxItem[] = [];
  for (const t of state.trades) {
    if (!partiesOf(t).includes(me)) continue;
    const three = partiesOf(t).length > 2;
    const waiting = waitingOn(t).includes(me);
    if (waiting) {
      out.push({
        key: `trade:${t.id}:offer`,
        at: t.createdAt,
        kind: "trade",
        action: true,
        tab: "trades",
        text: t.counterOf
          ? `${t.from} countered with a new offer.`
          : `${t.from} sent you ${three ? "a three-way trade" : "a trade offer"}.`,
      });
    }
    const end = t.resolvedAt ?? 0;
    const proposer = t.from === me;
    const item = (key: string, at: number, text: string) =>
      out.push({ key: `trade:${t.id}:${key}`, at, kind: "trade", tab: "trades", text });
    if (t.status === "completed") item("done", end, `Your trade with ${others(t, me)} went through.`);
    else if (t.status === "vetoed") item("veto", end, `The commissioner vetoed your trade with ${others(t, me)}.`);
    else if (t.status === "failed")
      item("failed", end, `Your trade with ${others(t, me)} fell through${t.reason ? `: ${t.reason}` : "."}`);
    else if (t.status === "review" && proposer)
      item(
        "review",
        t.reviewUntil ? t.reviewUntil - state.settings.tradeReviewHours * 3_600_000 : t.createdAt,
        `${others(t, me)} accepted your trade. It's in the commissioner's review.`,
      );
    else if (t.status === "cancelled" && !proposer)
      item("withdrawn", end, t.reason ? `${t.from}'s offer expired.` : `${t.from} withdrew their offer.`);
    // A "no" (with its reason, if there was one), and anything else someone else said in the thread.
    for (const m of threadOf(t)) {
      if (m.manager === me || m.kind === "counter") continue; // a counter shows as the offer above
      if (m.kind === "reject")
        item(
          String(m.at),
          m.at,
          `${m.manager} turned down your ${three ? "three-way trade" : "offer"}${m.text ? `: ${quote(m.text)}` : "."}`,
        );
      // The note that came with an offer waiting on you is part of that offer.
      else if (!(waiting && m.at === t.createdAt))
        item(String(m.at), m.at, `${m.manager} on your trade: ${quote(m.text)}`);
    }
  }
  return out;
}

/** "Patriots (DEF · NE) for $5, dropping Chargers" / "Bengals ($0): failed. You already dropped…" */
export function resultLine(r: ClaimResult): string {
  const who = `${r.player.name} (${r.player.pos} · ${r.player.team})`;
  if (r.outcome === "won") return `${who} for $${r.bid}${r.dropped ? `, dropping ${r.dropped}` : ""}`;
  if (r.outcome === "lost") return `${who}: ${r.why ?? "someone else got him"}. You bid $${r.bid}.`;
  return `${who}, $${r.bid}: failed. ${r.why ? r.why[0].toUpperCase() + r.why.slice(1) : "It didn't go through"}.`;
}

/** A waiver run's item in the bell, as the "#inbox/<id>" a push note links to. */
export const runKey = (run: WaiverRun) => `waiver-run-${run.at}`;

/** A push note's summary of a waiver run: just the players he got, and how many claims didn't go through. */
export function runNote(run: WaiverRun): { title: string; body: string } {
  const won = run.results.filter((r) => r.outcome === "won");
  const rest = run.results.length - won.length;
  const others = rest ? `${rest} claim${rest === 1 ? "" : "s"} didn't go through. ` : "";
  if (!won.length)
    return {
      title: rest === 1 ? "Your waiver claim didn't go through" : `None of your ${rest} waiver claims went through`,
      body: "Tap to see why.",
    };
  return {
    title: `You got ${won.map((r) => r.player.name).join(" and ")}`,
    body: `${won.map((r) => `✅ ${r.player.name} for $${r.bid}`).join("\n")}\n${others}Tap for the full report.`,
  };
}

/** The headline for a waiver run. */
export function runText(run: WaiverRun): string {
  const won = run.results.filter((r) => r.outcome === "won").map((r) => r.player.name);
  const n = run.results.length;
  const rest = n - won.length;
  if (won.length)
    return `Waivers cleared: you got ${won.join(" and ")}.${rest ? ` ${rest} other claim${rest === 1 ? "" : "s"} didn't go through.` : ""}`;
  return n === 1 ? "Your waiver claim didn't go through." : `Waivers cleared: none of your ${n} claims went through.`;
}

function waiverItems(state: BetaState, me: string): InboxItem[] {
  const out: InboxItem[] = [];
  const runs = state.waiverRuns?.[me] ?? [];
  for (const run of runs)
    out.push({
      key: runKey(run),
      at: run.at,
      kind: "waiver",
      tab: "activity",
      text: runText(run),
      lines: run.results.map((r) => ({ outcome: r.outcome, text: resultLine(r) })),
    });
  // Older results, from before the reports: one line each.
  const reported = new Set(runs.map((r) => r.at));
  for (const l of state.log) {
    if (l.kind !== "waiver" || l.undone || reported.has(l.at)) continue;
    const key = `waiver:${l.at}:${l.text}`;
    const won = /^(.+?) won (.+?) for \$(\d+)/.exec(l.text);
    if (l.text.startsWith(`${me} won `))
      out.push({ key, at: l.at, kind: "waiver", tab: "activity", text: l.text.replace(`${me} won`, "You won") });
    else if (l.text.startsWith(`${me}'s claim for `))
      out.push({ key, at: l.at, kind: "waiver", tab: "waivers", text: l.text.replace(`${me}'s claim`, "Your claim") });
    else if (won && l.losers?.includes(me))
      out.push({
        key,
        at: l.at,
        kind: "waiver",
        tab: "waivers",
        text: `${won[1]} outbid you for ${won[2]}: $${won[3]}.`,
      });
  }
  return out;
}

function betItems(bets: Bet[], me: string): InboxItem[] {
  const out: InboxItem[] = [];
  for (const b of bets) {
    const at = b.changedAt ?? b.createdAt;
    const other = b.bettor === me ? b.taker : b.bettor;
    const sides = sidesOf(b);
    const mine = b.bettor === me ? sides.bettor : sides.taker;
    const item = (key: string, text: string, action?: boolean) =>
      out.push({ key: `bet:${b.id}:${key}`, at, kind: "bet", tab: "sportsbook", text, ...(action ? { action } : {}) });
    if (b.status === "countered" && responderOf(b) === me)
      item(`counter-${b.amount}`, `${b.offeredBy} countered your bet that ${mine}: $${b.amount}.`, true);
    else if (b.status === "open" && b.bettor !== me && b.teams.includes(me))
      item("open", `${b.bettor} bet $${b.amount} that ${sides.bettor}. Take it?`);
    else if (b.status === "matched" && b.bettor === me && b.changedAt)
      item("matched", `${b.taker} took your $${b.amount} bet that ${sides.bettor}.`);
    else if (b.status === "settled" && (b.bettor === me || b.taker === me) && other)
      item(
        "settled",
        isPush(b)
          ? `Your $${b.amount} bet with ${other} was a push: nobody paid.`
          : b.winner === me
            ? `You won $${b.amount} from ${other} on “${mine}”.`
            : `You lost $${b.amount} to ${other} on “${mine}”.`,
      );
  }
  return out;
}

/** Your inbox, newest first: the last INBOX_DAYS days, with anything still waiting on you on top. */
export function inboxFor(
  me: string,
  { state, bets, now }: { state?: BetaState | null; bets?: Bet[] | null; now: number },
): InboxItem[] {
  const items = [
    ...(state ? [...tradeItems(state, me), ...waiverItems(state, me)] : []),
    ...(bets ? betItems(bets, me) : []),
  ];
  return items
    .filter((i) => i.action || now - i.at < INBOX_DAYS * DAY)
    .sort((a, b) => Number(!!b.action) - Number(!!a.action) || b.at - a.at);
}

/** The bell's count: everything waiting on you, and anything new since the inbox was last opened. */
export const unreadOf = (items: InboxItem[], seenAt: number) => items.filter((i) => i.action || i.at > seenAt).length;
