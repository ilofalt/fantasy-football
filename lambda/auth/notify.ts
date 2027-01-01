import {
  createCipheriv,
  createECDH,
  createHash,
  createPrivateKey,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  sign,
  type JsonWebKey,
} from "node:crypto";
import {
  dropsOf,
  legsOf,
  overAfter,
  ownerOf,
  partiesOf,
  threadOf,
  waitingOn,
  isOutStatus,
} from "../../src/lib/beta/engine";
import { COMMISSIONER } from "../../src/content/managers";
import type { BetaState } from "../../src/lib/beta/types";
import { correctionFor, noticeKey, runKey, runNote } from "../../src/lib/inbox";
import { arrivalHash, type ArrivalKind } from "../../src/lib/permalink";
import { BETA_NOTIFICATIONS, NOTIFICATIONS_ON } from "../../src/lib/notify/config";
import { ssNotifying } from "./ss-gate";
import { withFx, type Sound } from "../../src/lib/notify/sound";
import { momentRoast } from "../../src/lib/notify/moment-roasts";
import { loadInjuries, nameKey } from "./beta-news";
import { injuryClass } from "../../src/lib/notify/injuryMoments";
import {
  checkedManagers,
  dueCheck,
  gamesOf,
  issueText,
  kickoffTime,
  lineupIssues,
} from "../../src/lib/notify/lineup-check";
import nflSchedule from "../../public/beta/nfl-schedule.json";
import type { AuthResult, AuthStore, PushState } from "./core";

// Web push: subscribing, sending, and the trade and waiver notes the beta's code makes: Second Season's
// (SS_NOTIFICATIONS), and the beta's own, which are off while BETA_NOTIFICATIONS is false. The league
// site's alerts are worked out in league.ts, and chat mentions in beta-chat.ts. The signing keys are made
// the first time someone subscribes and kept in the table, so none of this needs an infrastructure change.

export interface Note {
  to: string;
  title: string;
  body: string;
  /** The page it opens. */
  url: string;
  /** Played if it comes in while the site is open (src/lib/notify/sound.ts). */
  sound?: Sound;
}

/** "Daniel", "Daniel and Ray" */
const and = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** "Sat 3:15 PM", in the league's time zone. */
const when = (ms: number) =>
  new Date(ms).toLocaleString("en-US", {
    timeZone: "America/Denver",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/**
 * Who should hear about what changed between two saved states: trade offers and counteroffers (to the teams
 * that have to answer), a trade accepted by everyone (to the ones who'd said yes before, and to the commissioner
 * when it's his to review), a trade turned down, vetoed, withdrawn or expired, one that went through after its
 * review or fell through, and one waiting on a team to make room (to the teams in it), and settled claims. A
 * trade's note opens that trade. `page` is the league's page (/beta.html or /ss.html), which the notes open.
 */
export function notesFor(before: BetaState, after: BetaState, page = "/beta.html"): Note[] {
  const out: Note[] = [];
  // The trade itself on the trades page (TradesPanel.tsx), where the whole story is.
  const tradeUrl = (t: { id: string }) => `${page}#trades/offer-${t.id}`;
  // Players who've joined his roster: his matchup this week (My Team on a bye), where their rows play it.
  const arrivalUrl = (manager: string, names: string[], kind: ArrivalKind) => {
    const game = after.matchups?.[String(after.week)]?.find((g) => g[0] === manager || g[1] === manager);
    return `${page}${arrivalHash(names, kind, game ? [manager, game[0] === manager ? game[1] : game[0]] : null)}`;
  };
  // A trade that went through: players coming to him arrive on his matchup (after the deal's full screen);
  // otherwise it opens the trade.
  const doneUrl = (t: (typeof after.trades)[number], to: string) => {
    const coming = legsOf(t)
      .filter((l) => l.to === to)
      .flatMap((l) => l.players)
      .map((id) => t.names[id])
      .filter(Boolean);
    return t.status === "completed" && coming.length ? arrivalUrl(to, coming, "trade") : tradeUrl(t);
  };
  const others = (t: (typeof after.trades)[number], me: string) => and(partiesOf(t).filter((m) => m !== me));
  const was = new Map(before.trades.map((t) => [t.id, t]));
  // A counteroffer turns the offer down; its own note says so.
  const countered = new Set(after.trades.flatMap((t) => (t.counterOf ? [t.counterOf] : [])));
  for (const t of after.trades) {
    const old = was.get(t.id);
    if (!old) {
      if (t.status !== "proposed") continue;
      for (const to of waitingOn(t))
        out.push({
          to,
          title: t.counterOf ? `Counteroffer from ${t.from}` : `Trade offer from ${t.from}`,
          body: `${t.note ? `"${t.note}" ` : ""}${momentRoast("tradeOffer", t.from, `${t.id}|${to}`)}`,
          url: tradeUrl(t),
          sound: "trade",
        });
      continue;
    }
    // Its review is over and a team has to drop someone for it to fit.
    if (t.room && !old.room)
      for (const to of t.room.managers) {
        const n = Math.max(1, overAfter(after, t, to, dropsOf(t, to)));
        out.push({
          to,
          title: `Make room for your trade with ${others(t, to)}`,
          body: `Drop ${n === 1 ? "a player" : `${n} players`} by ${when(t.room.until)} or it falls through. ${momentRoast("tradeRoom", to, `${t.id}|${to}`)}`,
          url: tradeUrl(t),
          sound: "tradeRoom",
        });
      }
    if (old.status === t.status) continue;
    // Accepted by everyone and it's the commissioner's to review (unless it's his own trade).
    if (old.status === "proposed" && t.status === "review" && !t.room && !partiesOf(t).includes(COMMISSIONER))
      out.push({
        to: COMMISSIONER,
        title: `A trade needs your review: ${and(partiesOf(t))}`,
        body: `It goes through ${t.reviewUntil ? when(t.reviewUntil) : "soon"} unless you veto it. ${momentRoast("tradeReview", t.from, `${t.id}|review`)}`,
        url: tradeUrl(t),
        sound: "tradeReview",
      });
    // Everyone's said yes: the ones who'd already accepted hear who said yes last.
    if (old.status === "proposed" && (t.status === "review" || t.status === "completed")) {
      const before = new Set([t.from, ...(old.accepted ?? [])]);
      const last = partiesOf(t).filter((m) => !before.has(m));
      const who = last.length ? last.join(" and ") : "They";
      for (const to of partiesOf(t)) {
        if (last.includes(to)) continue;
        out.push({
          to,
          title: `${who} accepted ${to === t.from ? "your trade" : `${t.from}'s trade`}`,
          body: `${t.status === "review" ? "It's in the commissioner's review." : "It went through."} ${momentRoast("tradeAccepted", last[0] ?? "_", `${t.id}|${to}`)}`,
          // In review they haven't moved yet, so it opens the trade.
          url: doneUrl(t, to),
          sound: "tradeAccepted",
        });
      }
      continue;
    }
    if (t.status === "rejected" && !countered.has(t.id)) {
      const no = threadOf(t).findLast((m) => m.kind === "reject");
      const by = no?.manager ?? "They";
      for (const to of partiesOf(t)) {
        if (to === no?.manager) continue;
        out.push({
          to,
          title: `${by} turned down ${to === t.from ? "your trade offer" : `${t.from}'s trade offer`}`,
          body: `${no?.text ? `"${no.text}"` : "No reason given."} ${momentRoast("declined", t.from, `${t.id}|${to}`)}`,
          url: tradeUrl(t),
          sound: "declined",
        });
      }
    } else if (t.status === "vetoed") {
      for (const to of partiesOf(t))
        out.push({
          to,
          title: "The commissioner vetoed your trade",
          body: `It won't go through. ${momentRoast("veto", to, `${t.id}|${to}`)}`,
          url: tradeUrl(t),
          sound: "veto",
        });
    } else if (t.status === "completed" && old.status === "review") {
      // Through after its review: the window ran out, or the commissioner approved it early.
      const early = (t.resolvedAt ?? 0) < (t.reviewUntil ?? 0);
      for (const to of partiesOf(t))
        out.push({
          to,
          title: early ? "The commissioner approved your trade" : `Your trade with ${others(t, to)} went through`,
          body: `${early ? "It went through." : "The veto window is over."} ${momentRoast("tradeDone", to, `${t.id}|${to}`)}`,
          url: doneUrl(t, to),
          sound: "tradeDone",
        });
    } else if (t.status === "failed") {
      for (const to of partiesOf(t))
        out.push({
          to,
          title: `Your trade with ${others(t, to)} fell through`,
          body: `${t.reason ? `${t.reason} ` : ""}${momentRoast("tradeFailed", to, `${t.id}|${to}`)}`,
          url: tradeUrl(t),
          sound: "tradeFailed",
        });
    } else if (t.status === "cancelled" && !t.reason) {
      // Withdrawn: the teams it was sent to.
      for (const to of partiesOf(t))
        if (to !== t.from)
          out.push({
            to,
            title: `${t.from} withdrew ${partiesOf(t).length > 2 ? "the three-way trade" : "their trade offer"}`,
            body: momentRoast("tradeWithdrawn", t.from, `${t.id}|${to}`),
            url: tradeUrl(t),
            sound: "tradeWithdrawn",
          });
    } else if (t.status === "cancelled") {
      // Expired, closed at the trade deadline, or cancelled by something else: everyone in it.
      const quiet = waitingOn(old);
      const what = /expired/i.test(t.reason!)
        ? "expired"
        : /deadline/i.test(t.reason!)
          ? "closed at the trade deadline"
          : "was cancelled";
      for (const to of partiesOf(t))
        out.push({
          to,
          title: to === t.from ? `Your trade offer to ${others(t, to)} ${what}` : `${t.from}'s trade offer ${what}`,
          body: `${t.reason} ${momentRoast("tradeExpired", quiet[0] ?? "_", `${t.id}|${to}`)}`,
          url: tradeUrl(t),
          sound: "tradeExpired",
        });
    }
  }
  // Waiver runs: one note each (from the manager's own report).
  for (const [manager, runs] of Object.entries(after.waiverRuns ?? {})) {
    const seen = new Set((before.waiverRuns?.[manager] ?? []).map((r) => `${r.at}|${r.results.length}`));
    for (const run of runs) {
      if (seen.has(`${run.at}|${run.results.length}`)) continue;
      // The players he got: a tap opens his matchup, where they arrive on their rows (the bell has the full
      // report). Nothing won: a tap opens the report, with who he didn't get and why.
      const note = runNote(run);
      const got = run.results.filter((r) => r.outcome === "won").map((r) => r.player.name);
      const won = got.length > 0;
      out.push({
        to: manager,
        ...note,
        body: `${note.body} ${momentRoast(won ? "waiverWon" : "waiverLost", manager, runKey(run))}`,
        url: won ? arrivalUrl(manager, got, "waiver") : `${page}#inbox/${runKey(run)}`,
        sound: won ? "waiverWon" : "waiverLost",
      });
    }
  }
  // Claims settled before the reports existed (an old league): one note each.
  if (after.waiverRuns) return out;
  const open = new Set(after.claims.map((c) => c.id));
  for (const c of before.claims) {
    // A claim that's gone with nothing new on his player was cancelled or replaced, not settled.
    if (open.has(c.id) || after.claims.some((x) => x.manager === c.manager && x.player.id === c.player.id)) continue;
    const settled = after.log.some(
      (l) =>
        l.kind === "waiver" &&
        l.text.includes(c.player.name) &&
        !before.log.some((o) => o.at === l.at && o.text === l.text),
    );
    if (!settled) continue;
    const won = ownerOf(after, c.player.id) === c.manager;
    out.push({
      to: c.manager,
      title: won ? `You got ${c.player.name}` : `You didn't get ${c.player.name}`,
      body: `${won ? `Your $${c.bid} claim won.` : "Your waiver claim didn't go through."} ${momentRoast(won ? "waiverWon" : "waiverLost", c.manager, c.id)}`,
      url: won ? arrivalUrl(c.manager, [c.player.name], "waiver") : `${page}#waivers`,
      sound: won ? "waiverWon" : "waiverLost",
    });
  }
  return out;
}

/** How many lines of a stat correction fit in a note; the bell has them all. */
const CORRECTION_LINES = 3;

/**
 * New messages on a trade, to the rest of its teams, and stat corrections, to the managers with a player in them
 * on either side of their matchup. Each opens what it's about, and both are in the bell too. The beta sends
 * these even while BETA_NOTIFICATIONS is off (Isaiah's call).
 */
export function newsFor(before: BetaState, after: BetaState, page = "/beta.html"): Note[] {
  const out: Note[] = [];
  const was = new Map(before.trades.map((t) => [t.id, t]));
  for (const t of after.trades) {
    const old = was.get(t.id);
    // An offer's own message goes out with the offer, and a "no" with its reason (notesFor).
    if (!old) continue;
    const had = new Set(threadOf(old).map((m) => `${m.at}|${m.manager}`));
    for (const m of threadOf(t)) {
      if (m.kind || had.has(`${m.at}|${m.manager}`)) continue;
      const text = m.text.length > 160 ? `${m.text.slice(0, 160).replace(/\s+\S*$/, "")}…` : m.text;
      for (const to of partiesOf(t))
        if (to !== m.manager)
          out.push({
            to,
            title: `${m.manager} on ${to === t.from ? "your trade" : `${t.from}'s trade`}`,
            body: text,
            url: `${page}#trades/offer-${t.id}`,
            sound: "chat",
          });
    }
  }
  const seen = new Set((before.notices ?? []).map((n) => n.id));
  for (const n of after.notices ?? []) {
    if (seen.has(n.id)) continue;
    for (const to of Object.keys(after.teams)) {
      const { week, rival, lines } = correctionFor(after, n, to);
      if (!lines.length) continue;
      // What it did to the scores first.
      const sorted = [
        ...lines.filter((l) => l.startsWith("Score: ")),
        ...lines.filter((l) => !l.startsWith("Score: ")),
      ];
      const more = sorted.length - CORRECTION_LINES;
      out.push({
        to,
        title: n.title,
        body: [...sorted.slice(0, CORRECTION_LINES), ...(more > 0 ? [`${more} more in the bell.`] : [])].join("\n"),
        url: rival
          ? `${page}#matchups/${to}-vs-${rival}/w${week}`.replace(/#.*/, (h) => h.toLowerCase())
          : `${page}#inbox/${encodeURIComponent(noticeKey(n))}`,
      });
    }
  }
  return out;
}

/**
 * What a save changed, to whoever it concerns: Second Season sends all of it, and the beta just newsFor's
 * while BETA_NOTIFICATIONS is off.
 */
export async function notifyChanges(store: AuthStore, before: BetaState, after: BetaState): Promise<void> {
  const ss = store.site === "ss";
  if (ss && !ssNotifying()) return;
  const page = ss ? "/ss.html" : "/beta.html";
  await deliver(store, [
    ...(ss || BETA_NOTIFICATIONS ? notesFor(before, after, page) : []),
    ...newsFor(before, after, page),
  ]);
}

/**
 * Tells a manager when one of his starters is newly listed as Out, or was Questionable or Doubtful and is cleared,
 * and when anyone on his roster comes off injured reserve. Off while BETA_NOTIFICATIONS is false.
 */
export async function notifyInjuries(store: AuthStore): Promise<void> {
  if (!BETA_NOTIFICATIONS) return;
  const beta = await store.getBeta();
  if (!beta) return;
  let injuries: Awaited<ReturnType<typeof loadInjuries>>;
  try {
    injuries = await loadInjuries();
  } catch {
    return;
  }
  const push = await store.getPush();
  const told = new Set(push.out ?? []);
  const wasQ = push.q ? new Set(push.q) : null;
  const wasIr = push.ir ? new Set(push.ir) : null;
  const now: string[] = [];
  const q: string[] = [];
  const ir: string[] = [];
  const notes: Note[] = [];
  const week = beta.state.week;
  for (const t of Object.values(beta.state.teams))
    for (const r of t.roster) {
      if (r.pos === "DEF") continue;
      const status = injuries[nameKey(r.name)]?.status;
      const is = injuryClass(status);
      const key = `${week}|${r.id}`;
      const starter = r.slot !== "BN" && r.slot !== "IR";
      if (is === "ir") ir.push(key);
      if (wasIr?.has(key) && (is === "ok" || is === "q"))
        notes.push({
          to: t.manager,
          title: `${r.name} is off IR`,
          body: `${r.slot === "IR" ? "He's back, so he can't stay in your IR spot." : "He's back."} ${momentRoast("activated", t.manager, key)}`,
          url: "/beta.html#team",
          sound: "activated",
        });
      if (!starter) continue;
      if (is === "q") q.push(key);
      if (wasQ?.has(key) && is === "ok")
        notes.push({
          to: t.manager,
          title: `${r.name} is good to go`,
          body: `He's cleared to play, and he's in your starting lineup. ${momentRoast("cleared", t.manager, key)}`,
          url: "/beta.html#team",
          sound: "cleared",
        });
      if (!isOutStatus(status)) continue;
      now.push(key);
      // The first check after turning this on only records who's already out.
      if (push.out && !told.has(key))
        notes.push({
          to: t.manager,
          title: `${r.name} is out`,
          body: `He's in your starting lineup. ${momentRoast("out", t.manager, key)}`,
          url: "/beta.html#team",
          sound: "out",
        });
    }
  const same = (a: string[], b: string[] | undefined) => !!b && a.length === b.length && a.every((k) => b.includes(k));
  if (same(now, push.out) && same(q, push.q) && same(ir, push.ir)) return;
  await store.putPush({ ...push, out: now, q, ir });
  // More at once than this is the report being swapped out or coming back short, not news.
  await deliver(store, notes.length > 12 ? notes.filter((n) => n.sound === "out") : notes);
}

/**
 * The lineup check (src/lib/notify/lineup-check.ts): 2 hours before each game day's first kickoff, everyone whose
 * lineup has something wrong hears all of it in one note. Each day's goes out once (marked before sending). Off in
 * the beta while BETA_NOTIFICATIONS is false, and in Second Season until its notes start.
 */
export async function checkLineups(store: AuthStore, state: BetaState, now: number): Promise<void> {
  if (state.ss ? !ssNotifying(now) : !BETA_NOTIFICATIONS) return;
  await deliver(store, await lineupNotes(store, state, now));
}

/** The lineup check's notes, if one is due and hasn't gone out: marked as sent before they're returned. */
export async function lineupNotes(store: AuthStore, state: BetaState, now: number): Promise<Note[]> {
  const games = gamesOf(state, nflSchedule);
  const due = games && dueCheck(games, now);
  if (!games || !due) return [];
  const key = `lineup-${state.ss ? "ss" : "beta"}-${state.season}-${state.week}-${due.day}`;
  const { seen } = await store.getSockets();
  if (seen[key]) return [];
  let injuries: Awaited<ReturnType<typeof loadInjuries>>;
  try {
    injuries = await loadInjuries();
  } catch {
    // ESPN unreachable: the next minute tries again, until the day's first kickoff.
    return [];
  }
  await store.setSeen(key, "1");
  const page = state.ss ? "/ss.html" : "/beta.html";
  return checkedManagers(state).flatMap((to): Note[] => {
    const issues = lineupIssues(state, to, games, (name) => injuries[nameKey(name)]?.status, now);
    const n = issues.length;
    if (!n) return [];
    return [
      {
        to,
        title: `Lineup check: ${n} problem${n === 1 ? "" : "s"}`,
        body: `${issues.map(issueText).join(" · ")}. First game at ${kickoffTime(due.first)}. ${momentRoast("lineupCheck", to, `${key}|${to}`)}`,
        url: `${page}#team`,
        sound: "lineupCheck",
      },
    ];
  });
}

/** Sends each note to every phone and browser its manager has turned notifications on in. Never throws. */
export async function deliver(store: AuthStore, notes: Note[]): Promise<void> {
  if (!notes.length) return;
  try {
    const push = await store.getPush();
    if (!push.keys) return;
    const gone: string[] = [];
    await Promise.all(
      notes.flatMap((n) =>
        Object.entries(push.subs)
          .filter(([, s]) => s.manager === n.to)
          .map(async ([id, s]) => {
            const status = await send(s, push.keys!, {
              title: n.title,
              body: n.body,
              url: withFx(n.url, n.sound),
              sound: n.sound,
            }).catch(() => 0);
            if (status === 404 || status === 410) gone.push(id);
          }),
      ),
    );
    if (gone.length) {
      // Read again: someone may have subscribed while these were being sent.
      const latest = await store.getPush();
      await store.putPush({
        ...latest,
        subs: Object.fromEntries(Object.entries(latest.subs).filter(([id]) => !gone.includes(id))),
      });
    }
  } catch (err) {
    console.error("notifications failed", err);
  }
}

// --- Subscribing ---------------------------------------------------------------

const off: AuthResult = { status: 400, body: { error: "Notifications are off." } };

export async function pushKey(store: AuthStore): Promise<AuthResult> {
  if (!NOTIFICATIONS_ON) return off;
  const push = await store.getPush();
  if (!push.keys) {
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pub = publicKey.export({ format: "jwk" });
    const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x!, "base64url"), Buffer.from(pub.y!, "base64url")]);
    push.keys = {
      publicKey: raw.toString("base64url"),
      privateKey: privateKey.export({ format: "jwk" }) as Record<string, unknown>,
    };
    await store.putPush(push);
  }
  return { status: 200, body: { key: push.keys.publicKey } };
}

// It comes in while the site is open, so it plays the touchdown horn.
const TEST = {
  title: "Notifications are on 🏈",
  body: "This is a test. The next one will have a roast in it.",
  url: "/",
  sound: "touchdown" satisfies Sound,
};

/**
 * Saves (or forgets) one phone or browser. Turning them on, or asking again, sends it a test straight
 * away and says whether its push service took it, so a problem shows up now and not on game day.
 */
export async function subscribe(store: AuthStore, manager: string, body: Record<string, unknown>): Promise<AuthResult> {
  // Turning them off always works.
  if (body.off !== true && !NOTIFICATIONS_ON) return off;
  const { endpoint, p256dh, auth } = body;
  if (
    typeof endpoint !== "string" ||
    !endpoint.startsWith("https://") ||
    endpoint.length > 1000 ||
    typeof p256dh !== "string" ||
    typeof auth !== "string"
  )
    return { status: 400, body: { error: "This browser's subscription isn't valid." } };
  const push = await store.getPush();
  const id = createHash("sha256").update(endpoint).digest("hex").slice(0, 24);
  if (body.off === true) delete push.subs[id];
  else push.subs[id] = { manager, endpoint, p256dh, auth };
  await store.putPush(push);
  if (body.off === true) return { status: 200, body: { on: false } };
  if (!push.keys) return { status: 409, body: { error: "Notifications aren't set up yet. Try again." } };
  const sent = await send(push.subs[id], push.keys, TEST).catch((err) => {
    console.error("test notification failed", new URL(endpoint).host, err);
    return 0;
  });
  return { status: 200, body: { on: true, sent } };
}

// --- Sending one message (RFC 8291 encryption, RFC 8292 signing) -------------------

const hkdf = (salt: Buffer, key: Buffer, info: Buffer, length: number) =>
  Buffer.from(hkdfSync("sha256", key, salt, info, length));

function encrypt(text: string, p256dh: string, auth: string): Buffer {
  const theirs = Buffer.from(p256dh, "base64url");
  const ecdh = createECDH("prime256v1");
  const ours = ecdh.generateKeys();
  const secret = ecdh.computeSecret(theirs);
  const ikm = hkdf(
    Buffer.from(auth, "base64url"),
    secret,
    Buffer.concat([Buffer.from("WebPush: info\0"), theirs, ours]),
    32,
  );
  const salt = randomBytes(16);
  const cipher = createCipheriv(
    "aes-128-gcm",
    hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
    hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12),
  );
  const data = Buffer.concat([
    cipher.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([ours.length]), ours, data]);
}

async function send(
  sub: PushState["subs"][string],
  keys: NonNullable<PushState["keys"]>,
  payload: object,
): Promise<number> {
  const part = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const token = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://ff.isaiahofalt.com" })}`;
  const key = createPrivateKey({ key: keys.privateKey as JsonWebKey, format: "jwk" });
  const signature = sign("sha256", Buffer.from(token), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "content-encoding": "aes128gcm",
      "content-type": "application/octet-stream",
      ttl: "43200",
      urgency: "high",
      authorization: `vapid t=${token}.${signature}, k=${keys.publicKey}`,
    },
    body: new Uint8Array(encrypt(JSON.stringify(payload), sub.p256dh, sub.auth)),
    signal: AbortSignal.timeout(5_000),
  });
  // Says why in the log: who refused it and what they answered.
  if (res.status >= 300)
    console.error("push refused", new URL(sub.endpoint).host, res.status, await res.text().catch(() => ""));
  return res.status;
}
