import type { ActionEntry } from "../beta/actions";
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

describe("the rest of the bell", () => {
  const league = (extra: object) =>
    ({ trades: [], log: [], settings: {}, matchups: {}, ...extra }) as unknown as BetaState;

  it("has stat corrections with your matchup's players only, and opens that week", () => {
    const notice = {
      id: "correction-16-123",
      at: NOW - 1000,
      title: "Stat corrections for Week 16",
      items: [
        "A (Isaiah): 1.00 → 2.00",
        "B (Chris, bench): 3.00 → 4.00",
        "C (Noah): 5.00 → 6.00",
        "Score: Isaiah 90.00 → 91.00",
      ],
    };
    const [item] = inboxFor("Isaiah", {
      state: league({ notices: [notice], matchups: { "16": [["Chris", "Isaiah"]] } }),
      now: NOW,
    });
    expect(item).toMatchObject({ kind: "correction", week: 16, text: "Stat corrections for Week 16." });
    expect(item.lines!.map((l) => l.text)).toEqual([notice.items[0], notice.items[3], notice.items[1]]);
    const [other] = inboxFor("Ray", { state: league({ notices: [notice] }), now: NOW });
    expect(other.text).toBe("Stat corrections for Week 16. None in your matchup.");
  });

  it("groups what the commissioner did at once, and opens the page it's about", () => {
    const e = (kind: string, text: string, at: number, detail?: string) =>
      ({ id: text, at, manager: "Chris", by: "Isaiah", commish: true, kind, text, detail }) as ActionEntry;
    const items = inboxFor("Chris", {
      changes: [
        e("roster", "Lost A (WR, DAL) (the commissioner's change)", NOW - 5),
        e("faab", "FAAB went from $5 to $9", NOW - 5),
        e("other", "The commissioner changed the settings", NOW - 9, "Lineups were locked."),
      ],
      now: NOW,
    });
    expect(items).toMatchObject([
      {
        tab: "team",
        text: "The commissioner changed your team.",
        lines: [{ text: "Lost A (WR, DAL)" }, { text: "FAAB went from $5 to $9" }],
      },
      { tab: "actions", text: "The commissioner changed the settings.", lines: [{ text: "Lineups were locked." }] },
    ]);
  });

  it("counts missed releases once until they're read, then keeps them to go back to", () => {
    const r = (version: string) => ({
      version,
      date: "2026-12-28",
      features: [{ title: "Thing", text: "" }],
      changes: [],
      fixes: [],
    });
    const all = [r("1.2.0"), r("1.1.0")];
    const later = Date.parse("2026-12-29T12:00:00Z");
    const missed = inboxFor("Chris", { releases: { all, missed: all, prefix: "" }, now: later });
    expect(missed).toMatchObject([{ missed: true, text: "See what's new: 2 releases you missed." }]);
    // Opening the bell doesn't read them.
    expect(unreadOf(missed, later)).toBe(1);
    const read = inboxFor("Chris", { releases: { all, missed: [], prefix: "SS " }, now: later });
    expect(read.map((i) => [i.text, i.tab, i.item])).toEqual([
      ["Release notes for SS v1.2.0: Thing", "releases", "v1.2.0"],
      ["Release notes for SS v1.1.0: Thing", "releases", "v1.1.0"],
    ]);
    expect(unreadOf(read, 0)).toBe(0);
    // The beta and Second Season: the ones you've read are one item, the newest, so a busy week doesn't fill it.
    const grouped = inboxFor("Chris", { releases: { all, missed: [], prefix: "SS ", group: true }, now: later });
    expect(grouped.map((i) => [i.text, i.item])).toEqual([
      ["Release notes for SS v1.2.0: Thing (and 1 earlier release in Release Notes)", "v1.2.0"],
    ]);
  });
});

describe("trades as they settle", () => {
  it("the commissioner hears a trade he's not in needs his review, and nobody else does", () => {
    const review = trade({ from: "Daniel", to: "Chris", status: "review", reviewUntil: NOW + 23 * HOUR });
    expect(texts(inboxFor("Isaiah", { state: state([review]), now: NOW }))).toEqual([
      expect.stringMatching(
        /^A trade needs your review: Daniel and Chris\. It goes through \w{3} \d+:\d\d [AP]M unless you veto it\.$/,
      ),
    ]);
    expect(texts(inboxFor("Raymond", { state: state([review]), now: NOW }))).toEqual([]);
  });

  it("a team that has to make room for its trade has it waiting on it, on top", () => {
    const t = trade({
      from: "Daniel",
      to: "Isaiah",
      status: "review",
      room: { until: NOW + 20 * HOUR, managers: ["Isaiah"] },
      give: { players: ["a|X", "b|X"], picks: [], faab: 0 },
    });
    const s = {
      ...state([t]),
      teams: {
        Isaiah: {
          manager: "Isaiah",
          roster: Array.from({ length: 14 }, (_, i) => ({ id: `p${i}`, slot: "BN" })),
          picks: [],
          faab: 0,
        },
        Daniel: {
          manager: "Daniel",
          roster: [
            { id: "a|X", slot: "BN" },
            { id: "b|X", slot: "BN" },
          ],
          picks: [],
          faab: 0,
        },
      },
    } as unknown as BetaState;
    const items = inboxFor("Isaiah", { state: s, now: NOW });
    expect(items[0]).toMatchObject({ action: true, tab: "trades", item: "offer-t1" });
    expect(items[0].text).toMatch(
      /^Make room for your trade with Daniel: drop 2 players by \w{3} \d+:\d\d [AP]M or it falls through\.$/,
    );
  });

  it("an offer that expired or closed at the deadline says so, to both teams", () => {
    const closed = (reason: string) =>
      state([trade({ status: "cancelled", reason, resolvedAt: NOW - HOUR, from: "Daniel", to: "Isaiah" })]);
    expect(texts(inboxFor("Isaiah", { state: closed("Expired after 7 days."), now: NOW }))).toEqual([
      "Daniel's offer expired.",
    ]);
    expect(texts(inboxFor("Daniel", { state: closed("The trade deadline passed."), now: NOW }))).toEqual([
      "Your offer to Isaiah closed at the trade deadline.",
    ]);
  });
});

describe("announcements", () => {
  const post = (id: string, manager: string, text: string) => ({ id, at: NOW - 1000, manager, text });
  const messages = [
    post("a", "Isaiah", "@everyone Reopen the app"),
    post("b", "Chris", "@everyone lol"),
    post("c", "Isaiah", "Hi"),
  ];
  const bell = (me: string, read: string[]) => inboxFor(me, { chat: { messages, read }, now: NOW });

  it("are the commissioner's only, and count until they're read, not when the bell's opened", () => {
    expect(bell("Chris", [])).toMatchObject([
      { tab: "chat", item: "msg-a", text: "Isaiah to the whole league", lines: [{ text: "Reopen the app" }] },
    ]);
    expect(unreadOf(bell("Chris", []), NOW)).toBe(1);
    expect(unreadOf(bell("Chris", ["a"]), 0)).toBe(0);
    expect(bell("Chris", ["a"])).toHaveLength(1);
    expect(bell("Isaiah", [])).toEqual([]);
  });
});
