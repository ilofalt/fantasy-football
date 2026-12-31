import { COMMISSIONER } from "@/content/managers";
import { dropsOf, overAfter, partiesOf, threadOf, waitingOn } from "./beta/engine";
import type { BetaState, BetaTrade, ClaimResult, Notice, WaiverRun } from "./beta/types";
import type { Release } from "@/content/releaseNotes";
import type { ActionEntry } from "./beta/actions";
import { announcementText, isAnnouncement, type ChatMessage } from "./beta/chat";
import { sidesOf } from "./bets/kinds";
import { isPush, responderOf, type Bet } from "./bets/types";

// The inbox: everything that's happened to you in one list, under the bell in the header: trades (offers
// waiting on you, answers, messages in their threads), waiver results, stat corrections, what the commissioner
// changed or announced, side bets and release notes. Items waiting on you always count; the rest count until you open it.
// Read ones stay for INBOX_DAYS, and every one opens what it's about.

export interface InboxItem {
  key: string;
  at: number;
  kind: "trade" | "waiver" | "bet" | "correction" | "commish" | "release" | "announcement";
  text: string;
  /** Waiting on you to answer (counts until it's answered, not just until the inbox is opened). */
  action?: boolean;
  /** The page it opens. */
  tab: "trades" | "waivers" | "activity" | "sportsbook" | "team" | "matchups" | "actions" | "releases" | "chat";
  /** The one thing on that page, as in "#<tab>/<item>". */
  item?: string;
  /** Opens your matchup that week. */
  week?: number;
  /** An announcement's message: opening it counts as reading it. */
  message?: string;
  /** The releases you missed: opens them to click through. */
  missed?: true;
  /** Whether it counts as new, when that isn't about when you last opened the bell (something you did yourself never is). */
  unread?: boolean;
  /** The details. A waiver run's are your claims and how each went, in the order you ranked them. */
  lines?: { outcome?: ClaimResult["outcome"]; text: string }[];
}

/** How far back the inbox looks. */
export const INBOX_DAYS = 14;
const DAY = 86_400_000;

const others = (t: BetaTrade, me: string) => {
  const o = partiesOf(t).filter((m) => m !== me);
  return o.length > 1 ? `${o[0]} and ${o[1]}` : o[0];
};
const quote = (text: string) => (text.length > 90 ? `“${text.slice(0, 88).trimEnd()}…”` : `“${text}”`);

/** "Sat 3:15 PM" */
const when = (ms: number) =>
  new Date(ms).toLocaleString("en-US", {
    timeZone: "America/Denver",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });

function tradeItems(state: BetaState, me: string): InboxItem[] {
  const out: InboxItem[] = [];
  for (const t of state.trades) {
    // The commissioner hears about a trade that's his to review (not his own: he knows about those).
    if (me === COMMISSIONER && t.status === "review" && !t.room && !partiesOf(t).includes(me))
      out.push({
        key: `trade:${t.id}:commish`,
        at: t.reviewUntil ? t.reviewUntil - state.settings.tradeReviewHours * 3_600_000 : t.createdAt,
        kind: "trade",
        tab: "trades",
        item: `offer-${t.id}`,
        text: `A trade needs your review: ${partiesOf(t).join(" and ")}. It goes through ${t.reviewUntil ? when(t.reviewUntil) : "soon"} unless you veto it.`,
      });
    if (!partiesOf(t).includes(me)) continue;
    // Its review is over and he has to drop someone for it to fit: waiting on him until he does.
    if (t.status === "review" && t.room?.managers.includes(me)) {
      const n = Math.max(1, overAfter(state, t, me, dropsOf(t, me)));
      out.push({
        key: `trade:${t.id}:room`,
        at: t.room.until - 24 * 3_600_000,
        kind: "trade",
        action: true,
        tab: "trades",
        item: `offer-${t.id}`,
        text: `Make room for your trade with ${others(t, me)}: drop ${n === 1 ? "a player" : `${n} players`} by ${when(t.room.until)} or it falls through.`,
      });
    }
    const three = partiesOf(t).length > 2;
    const waiting = waitingOn(t).includes(me);
    if (waiting) {
      out.push({
        key: `trade:${t.id}:offer`,
        at: t.createdAt,
        kind: "trade",
        action: true,
        tab: "trades",
        item: `offer-${t.id}`,
        text: t.counterOf
          ? `${t.from} countered with a new offer.`
          : `${t.from} sent you ${three ? "a three-way trade" : "a trade offer"}.`,
      });
    }
    const end = t.resolvedAt ?? 0;
    const proposer = t.from === me;
    const item = (key: string, at: number, text: string, unread?: boolean) =>
      out.push({
        key: `trade:${t.id}:${key}`,
        at,
        kind: "trade",
        tab: "trades",
        item: `offer-${t.id}`,
        text,
        ...(unread === undefined ? {} : { unread }),
      });
    const reviewed = t.reviewUntil ? t.reviewUntil - state.settings.tradeReviewHours * 3_600_000 : t.createdAt;
    if (t.status === "completed") item("done", end, `Your trade with ${others(t, me)} went through.`);
    else if (t.status === "vetoed") item("veto", end, `The commissioner vetoed your trade with ${others(t, me)}.`);
    else if (t.status === "failed")
      item("failed", end, `Your trade with ${others(t, me)} fell through${t.reason ? `: ${t.reason}` : "."}`);
    else if (t.status === "review" && proposer)
      item("review", reviewed, `${others(t, me)} accepted your trade. It's in the commissioner's review.`);
    // Your own answers, so the offer is still here to go back to.
    else if (t.status === "review")
      item("review", reviewed, `You accepted ${t.from}'s trade. It's in the commissioner's review.`, false);
    else if (t.status === "rejected" && threadOf(t).some((m) => m.manager === me && m.kind === "reject"))
      item("no", end, `You turned down ${t.from}'s ${three ? "three-way trade" : "offer"}.`, false);
    else if (t.status === "cancelled" && !t.reason && !proposer)
      item("withdrawn", end, `${t.from} withdrew their offer.`);
    else if (t.status === "cancelled" && t.reason) {
      const whose = proposer ? `Your offer to ${others(t, me)}` : `${t.from}'s offer`;
      item(
        "closed",
        end,
        /expired/i.test(t.reason)
          ? `${whose} expired.`
          : /deadline/i.test(t.reason)
            ? `${whose} closed at the trade deadline.`
            : `${whose} was cancelled: ${t.reason}`,
      );
    }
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
    body: `${won.map((r) => `✅ ${r.player.name} for $${r.bid}`).join("\n")}\n${others}The full report's in the bell.`,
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
    const item = (key: string, text: string, extra: Pick<InboxItem, "action" | "unread"> = {}) =>
      out.push({
        key: `bet:${b.id}:${key}`,
        at,
        kind: "bet",
        tab: "sportsbook",
        item: `bet-${b.id}`,
        text,
        ...extra,
      });
    if (b.status === "countered" && responderOf(b) === me)
      item(`counter-${b.amount}`, `${b.offeredBy} countered your bet that ${mine}: $${b.amount}.`, { action: true });
    else if (b.status === "open" && b.bettor !== me && b.teams.includes(me))
      item("open", `${b.bettor} bet $${b.amount} that ${sides.bettor}. Take it?`);
    // Matched: whoever made the last offer is the one who hears it was taken.
    else if (b.status === "matched" && b.bettor === me && b.changedAt)
      if (b.offeredBy === me) item("matched", `${b.taker} took your $${b.amount} bet that ${sides.bettor}.`);
      else item("matched", `You took ${b.taker}'s $${b.amount} counter on your bet that ${mine}.`, { unread: false });
    else if (b.status === "matched" && b.taker === me && b.changedAt)
      if (b.offeredBy === me) item("matched", `${b.bettor} took your $${b.amount} counter. You have ${mine}.`);
      else item("matched", `You took ${b.bettor}'s $${b.amount} bet. You have ${mine}.`, { unread: false });
    else if (b.status === "cancelled" && other && (b.bettor === me || b.taker === me) && b.changedAt)
      item("cancelled", `Your $${b.amount} bet with ${other} is off.`);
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

/** What a stat correction notice means to a manager: his week, his opponent then, and the lines about the two of them. */
export function correctionFor(state: BetaState, n: Notice, me: string) {
  const week = Number(/^correction-(\d+)-/.exec(n.id)?.[1]) || undefined;
  const game = week ? state.matchups[String(week)]?.find(([a, b]) => a === me || b === me) : undefined;
  const rival = game && (game[0] === me ? game[1] : game[0]);
  // "Bhayshul Tuten (Isaiah, bench): 14.40 → 14.50 (…)" and "Score: Isaiah 101.20 → 101.30".
  const about = (m: string) => (line: string) =>
    line.includes(`(${m})`) || line.includes(`(${m}, bench)`) || line.startsWith(`Score: ${m} `);
  return { week, rival, lines: [...n.items.filter(about(me)), ...(rival ? n.items.filter(about(rival)) : [])] };
}

/** A notice's item in the bell, as the "#inbox/<id>" a push note links to. */
export const noticeKey = (n: Notice) => `notice:${n.id}`;

/** The NFL's stat corrections to a finished week: your players and your opponent's, then your matchup. */
function correctionItems(state: BetaState, me: string): InboxItem[] {
  return (state.notices ?? []).map((n) => {
    const { week, rival, lines } = correctionFor(state, n, me);
    return {
      key: noticeKey(n),
      at: n.at,
      kind: "correction" as const,
      tab: "matchups" as const,
      ...(rival ? { week } : {}),
      text: lines.length ? `${n.title}.` : `${n.title}. None in your matchup.`,
      lines: lines.map((text) => ({ text })),
    };
  });
}

const CHANGE_LINES = 5;
/** What the commissioner changed for you (the action log's entries): one item for each thing he did. */
function commishItems(changes: ActionEntry[]): InboxItem[] {
  const by = new Map<number, ActionEntry[]>();
  for (const e of changes) by.set(e.at, [...(by.get(e.at) ?? []), e]);
  return [...by].map(([at, entries]) => {
    const said = entries.find((e) => e.text.startsWith("The commissioner "));
    const rest = entries.filter((e) => e !== said);
    const lines = [...(said?.detail ? [said.detail] : []), ...rest.map((e) => e.text)].map((t) =>
      t.replaceAll(" (the commissioner's change)", ""),
    );
    const kinds = new Set(entries.map((e) => e.kind));
    const mine = kinds.has("roster") || kinds.has("lineup") || kinds.has("faab");
    return {
      key: `commish:${at}`,
      at,
      kind: "commish" as const,
      tab: mine ? "team" : kinds.has("scores") ? "matchups" : kinds.has("waivers") ? "waivers" : "actions",
      text: said ? `${said.text}.` : `The commissioner changed ${mine ? "your team" : "something of yours"}.`,
      lines: [
        ...lines.slice(0, CHANGE_LINES),
        ...(lines.length > CHANGE_LINES ? [`${lines.length - CHANGE_LINES} more in your action log`] : []),
      ].map((text) => ({ text })),
    };
  });
}

/**
 * The releases you missed, as one item to click through, then the ones you've seen: each its own item, or with
 * `group`, only the newest, saying how many others came out with it, so a busy week doesn't fill the bell.
 */
function releaseItems(
  releases: readonly Release[],
  missed: readonly Release[],
  prefix: string,
  now: number,
  group = false,
) {
  const name = (r: Release) => `${prefix}v${r.version}`;
  // A release has a day, not a time: noon in the league's time zone.
  const at = (r: Release) => Math.min(now, Date.parse(`${r.date}T19:00:00Z`));
  const about = (r: Release) => [...r.features, ...r.changes, ...r.fixes].map((n) => n.title).join(", ");
  const seen = releases.filter((r) => !missed.includes(r));
  const recent = seen.filter((r) => now - at(r) < INBOX_DAYS * DAY);
  const more = group ? recent.length - 1 : 0;
  const out: InboxItem[] = (group ? recent.slice(0, 1) : seen).map((r) => ({
    key: `release:${r.version}`,
    at: at(r),
    kind: "release",
    tab: "releases",
    item: `v${r.version}`,
    unread: false,
    text: `Release notes for ${name(r)}: ${about(r)}${more > 0 ? ` (and ${more} earlier release${more === 1 ? "" : "s"} in Release Notes)` : ""}`,
  }));
  if (missed.length)
    out.push({
      key: "release:missed",
      at: at(missed[0]),
      kind: "release",
      tab: "releases",
      missed: true,
      unread: true,
      text:
        missed.length === 1
          ? `What's new in ${name(missed[0])}: ${about(missed[0])}`
          : `See what's new: ${missed.length} releases you missed.`,
    });
  return out;
}

/** The commissioner's announcements (@everyone in the chat): each counts until it's read or its banner is closed. */
const announcementItems = (chat: readonly ChatMessage[], read: readonly string[], me: string): InboxItem[] =>
  chat
    .filter((m) => isAnnouncement(m) && m.manager !== me)
    .map((m) => ({
      key: `announcement:${m.id}`,
      at: m.at,
      kind: "announcement",
      tab: "chat",
      item: `msg-${m.id}`,
      message: m.id,
      unread: !read.includes(m.id),
      text: `${m.manager} to the whole league`,
      lines: [{ text: announcementText(m) }],
    }));

export interface InboxSources {
  /** The chat, and the announcements in it he's read. */
  chat?: { messages: readonly ChatMessage[]; read: readonly string[] };
  state?: BetaState | null;
  bets?: Bet[] | null;
  /** The commissioner's changes to you, from the action log. */
  changes?: ActionEntry[] | null;
  /** `group`: the releases you've seen as one item, the newest. */
  releases?: { all: readonly Release[]; missed: readonly Release[]; prefix: string; group?: boolean };
  now: number;
}

/** Your inbox, newest first: the last INBOX_DAYS days, with anything still waiting on you on top. */
export function inboxFor(me: string, { state, bets, changes, releases, chat, now }: InboxSources): InboxItem[] {
  const items = [
    ...(state ? [...tradeItems(state, me), ...waiverItems(state, me), ...correctionItems(state, me)] : []),
    ...(changes ? commishItems(changes) : []),
    ...(chat ? announcementItems(chat.messages, chat.read, me) : []),
    ...(bets ? betItems(bets, me) : []),
    ...(releases ? releaseItems(releases.all, releases.missed, releases.prefix, now, releases.group) : []),
  ];
  return items
    .filter((i) => i.action || i.missed || now - i.at < INBOX_DAYS * DAY)
    .sort((a, b) => Number(!!b.action) - Number(!!a.action) || b.at - a.at);
}

/** Whether an item is new since the inbox was last opened, or still waiting on you. */
export const isNew = (i: InboxItem, seenAt: number) => !!i.action || (i.unread ?? i.at > seenAt);

/** The bell's count: everything waiting on you, and anything new since the inbox was last opened. */
export const unreadOf = (items: InboxItem[], seenAt: number) => items.filter((i) => isNew(i, seenAt)).length;
