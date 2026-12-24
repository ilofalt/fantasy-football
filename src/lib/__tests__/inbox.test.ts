import { inboxFor, unreadOf } from "../inbox";
import type { BetaState, BetaTrade, LogEntry } from "../beta/types";
import type { Bet } from "../bets/types";

const NOW = Date.UTC(2026, 11, 20, 18);
const HOUR = 3_600_000;
const none = { players: [], picks: [], faab: 0 };

const trade = (t: Partial<BetaTrade>): BetaTrade => ({
  id: "t1",
  from: "Daniel",
  to: "Isaiah",
  give: none,
  get: none,
  fromDrops: [],
  toDrops: [],
  note: "",
  status: "proposed",
  createdAt: NOW - HOUR,
  names: {},
  ...t,
});
const state = (trades: BetaTrade[], log: LogEntry[] = []) =>
  ({ trades, log, settings: { tradeReviewHours: 24 } }) as unknown as BetaState;
const texts = (items: ReturnType<typeof inboxFor>) => items.map((i) => i.text);

test("an offer waiting on you is on top and always counts", () => {
  const items = inboxFor("Isaiah", {
    state: state([trade({ messages: [{ at: NOW - HOUR, manager: "Daniel", text: "You need a QB" }] })]),
    now: NOW,
  });
  expect(items).toMatchObject([{ action: true, text: "Daniel sent you a trade offer.", tab: "trades" }]);
  expect(unreadOf(items, NOW)).toBe(1);
});

test("answers to your offers, and what was said in their threads", () => {
  const items = inboxFor("Isaiah", {
    state: state([
      trade({
        id: "a",
        from: "Isaiah",
        to: "Daniel",
        status: "rejected",
        resolvedAt: NOW - 2 * HOUR,
        messages: [{ at: NOW - 2 * HOUR, manager: "Daniel", text: "Not enough", kind: "reject" }],
      }),
      trade({ id: "b", from: "Isaiah", to: "Chris", status: "completed", resolvedAt: NOW - 3 * HOUR }),
      trade({
        id: "c",
        from: "Raymond",
        to: "Isaiah",
        status: "proposed",
        accepted: ["Isaiah"],
        messages: [{ at: NOW - 4 * HOUR, manager: "Raymond", text: "Deal?" }],
      }),
      trade({ id: "d", from: "Raymond", to: "Chris", status: "completed", resolvedAt: NOW - HOUR }),
    ]),
    now: NOW,
  });
  expect(texts(items)).toEqual([
    "Daniel turned down your offer: “Not enough”",
    "Your trade with Chris went through.",
    "Raymond on your trade: “Deal?”",
  ]);
  expect(unreadOf(items, NOW - 2.5 * HOUR)).toBe(1);
});

test("waiver wins, failed claims, and claims that lost to someone else", () => {
  const log: LogEntry[] = [
    { at: NOW - HOUR, kind: "waiver", text: "Isaiah won Tyler Allgeier (RB · ATL) for $12, dropping Joe. 2 claims." },
    {
      at: NOW - HOUR,
      kind: "waiver",
      text: "Daniel won Jaylen Warren (RB · PIT) for $30. 3 claims.",
      losers: ["Isaiah", "Chris"],
    },
    { at: NOW - HOUR, kind: "waiver", text: "Isaiah's claim for Kyle Pitts failed: not enough FAAB." },
    { at: NOW - HOUR, kind: "waiver", text: "Chris won Somebody (WR · NYJ) for $1. 1 claim." },
  ];
  expect(texts(inboxFor("Isaiah", { state: state([], log), now: NOW }))).toEqual([
    "You won Tyler Allgeier (RB · ATL) for $12, dropping Joe. 2 claims.",
    "Daniel outbid you for Jaylen Warren (RB · PIT): $30.",
    "Your claim for Kyle Pitts failed: not enough FAAB.",
  ]);
});

test("old news drops off, but anything waiting on you stays", () => {
  const old = NOW - 20 * 24 * HOUR;
  const items = inboxFor("Isaiah", {
    state: state([
      trade({ createdAt: old }),
      trade({ id: "x", from: "Isaiah", to: "Chris", status: "completed", resolvedAt: old }),
    ]),
    now: NOW,
  });
  expect(texts(items)).toEqual(["Daniel sent you a trade offer."]);
});

test("bets: a counter waiting on you, a bet on your game, and how a bet you were in came out", () => {
  const bet = (b: Partial<Bet>): Bet => ({
    id: "b",
    week: 16,
    matchupId: "m",
    teams: ["Isaiah", "Daniel"],
    pick: "Daniel",
    amount: 20,
    bettor: "Daniel",
    taker: null,
    status: "open",
    offeredBy: "Daniel",
    winner: null,
    createdAt: NOW - HOUR,
    ...b,
  });
  const items = inboxFor("Isaiah", {
    bets: [
      bet({ id: "1", status: "countered", taker: "Isaiah", offeredBy: "Daniel", amount: 25, changedAt: NOW - HOUR }),
      bet({ id: "2", createdAt: NOW - 2 * HOUR }),
      bet({ id: "3", status: "settled", taker: "Isaiah", winner: "Isaiah", changedAt: NOW - 3 * HOUR }),
      bet({ id: "4", bettor: "Chris", teams: ["Chris", "Raymond"], pick: "Chris" }),
      bet({ id: "5", status: "settled", taker: "Isaiah", winner: null, changedAt: NOW - 4 * HOUR }),
      bet({ id: "6", kind: "total", pick: "Isaiah", line: 120.5, side: "under", createdAt: NOW - 5 * HOUR }),
    ],
    now: NOW,
  });
  expect(texts(items)).toEqual([
    "Daniel countered your bet that Isaiah beats Daniel: $25.",
    "Daniel bet $20 that Daniel beats Isaiah. Take it?",
    "You won $20 from Daniel on “Isaiah beats Daniel”.",
    "Your $20 bet with Daniel was a push: nobody paid.",
    "Daniel bet $20 that Isaiah scores under 120.5. Take it?",
  ]);
  expect(items[0].action).toBe(true);
});
