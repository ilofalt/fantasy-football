/**
 * @jest-environment node
 *
 * Who hears about a trade: an offer and a counteroffer go to the teams that have to answer, a trade accepted
 * to the ones who'd said yes before (and to the commissioner, when it's his to review), a trade turned down,
 * vetoed, withdrawn, expired, through after its review or fallen through to the rest of its teams, and a trade
 * waiting on a team to make room to that team. Each opens its trade. (Sent from Second Season; the beta's are
 * switched off.)
 */
import type { BetaState, BetaTrade } from "../../../src/lib/beta/types";
import { newsFor, notesFor } from "../notify";

function trade(over: Partial<BetaTrade>): BetaTrade {
  return {
    id: "t1",
    from: "Isaiah",
    to: "Chris",
    give: { players: [], picks: [], faab: 0 },
    get: { players: [], picks: [], faab: 0 },
    fromDrops: [],
    toDrops: [],
    note: "",
    status: "proposed",
    createdAt: 1,
    names: {},
    ...over,
  } as BetaTrade;
}
const state = (trades: BetaTrade[]) => ({ trades, claims: [], log: [], teams: {} }) as unknown as BetaState;
/** The note's own words, then a roast (moment-roasts.ts). */
const roasted = (text: string) =>
  expect.stringMatching(new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\S`));
const titles = (before: BetaTrade[], after: BetaTrade[]) =>
  notesFor(state(before), state(after), "/ss.html").map((n) => [n.to, n.title, n.body, n.url]);

it("an offer goes to the team it's sent to", () => {
  expect(titles([], [trade({ note: "Kittle for your RB?" })])).toEqual([
    ["Chris", "Trade offer from Isaiah", roasted('"Kittle for your RB?"'), "/ss.html#trades/offer-t1"],
  ]);
});

it("a counteroffer is one note, not a 'turned down' as well", () => {
  const offer = trade({});
  const turned = trade({ status: "rejected", reason: "Countered by Chris." });
  const counter = trade({ id: "t2", from: "Chris", to: "Isaiah", counterOf: "t1", note: "Add a 3rd" });
  expect(titles([offer], [turned, counter])).toEqual([
    ["Isaiah", "Counteroffer from Chris", roasted('"Add a 3rd"'), "/ss.html#trades/offer-t2"],
  ]);
});

it("a trade turned down tells the rest of its teams, with the reason if there was one", () => {
  const offer = trade({ parties: ["Isaiah", "Chris", "Daniel"] });
  const no = trade({
    parties: ["Isaiah", "Chris", "Daniel"],
    status: "rejected",
    messages: [{ at: 2, manager: "Chris", text: "Not a chance", kind: "reject" }],
  });
  expect(titles([offer], [no])).toEqual([
    ["Isaiah", "Chris turned down your trade offer", roasted('"Not a chance"'), "/ss.html#trades/offer-t1"],
    ["Daniel", "Chris turned down Isaiah's trade offer", roasted('"Not a chance"'), "/ss.html#trades/offer-t1"],
  ]);
  const quiet = trade({ status: "rejected", messages: [{ at: 2, manager: "Chris", text: "", kind: "reject" }] });
  expect(titles([trade({})], [quiet])).toEqual([
    ["Isaiah", "Chris turned down your trade offer", roasted("No reason given."), "/ss.html#trades/offer-t1"],
  ]);
});

it("a trade everyone's accepted tells the ones who'd said yes before, with who said yes last", () => {
  const notes = (before: BetaTrade, after: BetaTrade) =>
    notesFor(state([before]), state([after]), "/ss.html").map((n) => [n.to, n.title, n.body, n.url, n.sound]);
  expect(notes(trade({}), trade({ status: "review" }))).toEqual([
    [
      "Isaiah",
      "Chris accepted your trade",
      roasted("It's in the commissioner's review."),
      "/ss.html#trades/offer-t1",
      "tradeAccepted",
    ],
  ]);
  // Three teams: Daniel had said yes, Chris was last.
  const three = { parties: ["Isaiah", "Chris", "Daniel"] };
  expect(
    notes(trade({ ...three, accepted: ["Daniel"] }), trade({ ...three, accepted: ["Daniel"], status: "completed" })),
  ).toEqual([
    ["Isaiah", "Chris accepted your trade", roasted("It went through."), "/ss.html#trades/offer-t1", "tradeAccepted"],
    [
      "Daniel",
      "Chris accepted Isaiah's trade",
      roasted("It went through."),
      "/ss.html#trades/offer-t1",
      "tradeAccepted",
    ],
  ]);
  // Through, with players coming to him: they arrive on his matchup. Nothing coming (picks, FAAB): the trade.
  const swap = {
    give: { players: ["sam darnold|SEA"], picks: [], faab: 0 },
    get: { players: ["josh allen|BUF", "dk metcalf|PIT"], picks: [], faab: 0 },
    names: { "sam darnold|SEA": "Sam Darnold", "josh allen|BUF": "Josh Allen", "dk metcalf|PIT": "DK Metcalf" },
  };
  const live = (trades: BetaTrade[]) =>
    ({ ...state(trades), week: 16, matchups: { "16": [["Isaiah", "Daniel"]] } }) as unknown as BetaState;
  expect(notesFor(live([trade(swap)]), live([trade({ ...swap, status: "completed" })]), "/ss.html")).toEqual([
    expect.objectContaining({
      to: "Isaiah",
      url: "/ss.html#matchups/isaiah-vs-daniel/new/josh%20allen,dk%20metcalf/trade",
      sound: "tradeAccepted",
    }),
  ]);
  expect(notesFor(live([trade(swap)]), live([trade({ ...swap, status: "review" })]), "/ss.html")[0].url).toBe(
    "/ss.html#trades/offer-t1",
  );
  // Through after its review: everyone hears it went through, with its own sound and full screen.
  expect(
    notes(
      trade({ status: "review", reviewUntil: 100 }),
      trade({ status: "completed", reviewUntil: 100, resolvedAt: 100 }),
    ),
  ).toEqual([
    [
      "Isaiah",
      "Your trade with Chris went through",
      roasted("The veto window is over."),
      "/ss.html#trades/offer-t1",
      "tradeDone",
    ],
    [
      "Chris",
      "Your trade with Isaiah went through",
      roasted("The veto window is over."),
      "/ss.html#trades/offer-t1",
      "tradeDone",
    ],
  ]);
  // The commissioner approved it before the window was up.
  expect(
    notes(
      trade({ status: "review", reviewUntil: 100 }),
      trade({ status: "completed", reviewUntil: 100, resolvedAt: 50 }),
    ).map((n) => n.slice(0, 2)),
  ).toEqual([
    ["Isaiah", "The commissioner approved your trade"],
    ["Chris", "The commissioner approved your trade"],
  ]);
});

it("the commissioner hears when a trade he's not in needs his review", () => {
  const two = { from: "Chris", to: "Daniel" };
  const notes = notesFor(
    state([trade(two)]),
    state([trade({ ...two, status: "review", reviewUntil: 100 })]),
    "/ss.html",
  );
  expect(notes.map((n) => [n.to, n.title, n.sound])).toEqual([
    ["Isaiah", "A trade needs your review: Chris and Daniel", "tradeReview"],
    ["Chris", "Daniel accepted your trade", "tradeAccepted"],
  ]);
  // His own trade: just the usual note.
  expect(
    notesFor(state([trade({})]), state([trade({ status: "review", reviewUntil: 100 })]), "/ss.html").map((n) => n.to),
  ).toEqual(["Isaiah"]);
});

it("a trade that falls through, expires or closes at the deadline tells everyone in it, with why", () => {
  expect(
    titles(
      [trade({ status: "review" })],
      [trade({ status: "failed", reason: "Bo Nix isn't on Chris's team anymore." })],
    ),
  ).toEqual([
    [
      "Isaiah",
      "Your trade with Chris fell through",
      roasted("Bo Nix isn't on Chris's team anymore."),
      "/ss.html#trades/offer-t1",
    ],
    [
      "Chris",
      "Your trade with Isaiah fell through",
      roasted("Bo Nix isn't on Chris's team anymore."),
      "/ss.html#trades/offer-t1",
    ],
  ]);
  expect(
    titles([trade({})], [trade({ status: "cancelled", reason: "Expired after 7 days." })]).map((n) => n.slice(0, 2)),
  ).toEqual([
    ["Isaiah", "Your trade offer to Chris expired"],
    ["Chris", "Isaiah's trade offer expired"],
  ]);
  expect(
    titles([trade({})], [trade({ status: "cancelled", reason: "The trade deadline passed." })]).map((n) => n[1]),
  ).toEqual([
    "Your trade offer to Chris closed at the trade deadline",
    "Isaiah's trade offer closed at the trade deadline",
  ]);
});

it("a trade waiting on a team to make room tells that team how many to drop and by when", () => {
  const room = { status: "review" as const, room: { until: Date.parse("2027-01-02T22:00:00Z"), managers: ["Chris"] } };
  const teams = {
    Isaiah: { manager: "Isaiah", roster: [], picks: [], faab: 0 },
    Chris: {
      manager: "Chris",
      roster: Array.from({ length: 15 }, (_, i) => ({ id: `p${i}`, slot: "BN" })),
      picks: [],
      faab: 0,
    },
  };
  const withTeams = (t: BetaTrade) => ({ ...state([t]), teams }) as unknown as BetaState;
  const notes = notesFor(withTeams(trade({ status: "review" })), withTeams(trade(room)), "/ss.html");
  expect(notes.map((n) => [n.to, n.title, n.sound])).toEqual([
    ["Chris", "Make room for your trade with Isaiah", "tradeRoom"],
  ]);
  expect(notes[0].body).toMatch(/^Drop a player by Sat 3:00 PM or it falls through\. \S/);
});

it("a veto tells everyone in the trade, withdrawing tells the team it was sent to, and nothing changing tells nobody", () => {
  const review = trade({ status: "review" });
  expect(titles([review], [trade({ status: "vetoed" })]).map((n) => n.slice(0, 2))).toEqual([
    ["Isaiah", "The commissioner vetoed your trade"],
    ["Chris", "The commissioner vetoed your trade"],
  ]);
  // Withdrawn: the team it was sent to hears it.
  expect(titles([trade({})], [trade({ status: "cancelled" })]).map((n) => n.slice(0, 2))).toEqual([
    ["Chris", "Isaiah withdrew their trade offer"],
  ]);
  expect(titles([review], [review])).toEqual([]);
});

it("a waiver run is one note per manager: the players he got arrive on his matchup, and the bell has the full report", () => {
  const pats = { id: "patriots|NE", name: "Patriots", pos: "DEF" as const, team: "NE" };
  const bengals = { id: "bengals|CIN", name: "Bengals", pos: "DEF" as const, team: "CIN" };
  const run = {
    at: 5,
    results: [
      { player: pats, bid: 5, outcome: "won" as const, dropped: "Chargers" },
      {
        player: bengals,
        bid: 0,
        outcome: "failed" as const,
        why: "you already dropped Chargers when you won Patriots",
      },
    ],
  };
  const before = state([]);
  const after = { ...state([]), waiverRuns: { Isaiah: [run] } } as BetaState;
  expect(notesFor(before, after, "/ss.html")).toEqual([
    {
      to: "Isaiah",
      title: "You got Patriots",
      body: roasted("✅ Patriots for $5\n1 claim didn't go through. The full report's in the bell."),
      // No game this week: My Team.
      url: "/ss.html#team/new/patriots/waiver",
      sound: "waiverWon",
    },
  ]);
  // Not again.
  expect(notesFor(after, after, "/ss.html")).toEqual([]);
  // With a game this week: his matchup.
  const playing = { ...after, week: 16, matchups: { "16": [["Chris", "Isaiah"]] } } as unknown as BetaState;
  expect(notesFor(before, playing, "/ss.html")[0].url).toBe("/ss.html#matchups/isaiah-vs-chris/new/patriots/waiver");
  // Nothing won: it says so, and the bell has why.
  const lost = { at: 9, results: [{ ...run.results[1], why: "Bo got him for $3" }, { ...run.results[1] }] };
  expect(notesFor(before, { ...after, waiverRuns: { Isaiah: [lost] } } as BetaState, "/ss.html")).toEqual([
    {
      to: "Isaiah",
      title: "None of your 2 waiver claims went through",
      body: roasted("Tap to see why."),
      url: "/ss.html#inbox/waiver-run-9",
      sound: "waiverLost",
    },
  ]);
});

it("a new message on a trade tells the rest of its teams, once, and never the one who wrote it", () => {
  const parties = ["Isaiah", "Chris", "Daniel"];
  const first = { at: 2, manager: "Isaiah", text: "Deal?" };
  const offer = trade({ parties, messages: [first] });
  const talked = trade({ parties, messages: [first, { at: 3, manager: "Chris", text: "Add a 3rd" }] });
  const news = (a: BetaTrade[], b: BetaTrade[]) =>
    newsFor(state(a), state(b)).map((n) => [n.to, n.title, n.body, n.url]);
  expect(news([offer], [talked])).toEqual([
    ["Isaiah", "Chris on your trade", "Add a 3rd", "/beta.html#trades/offer-t1"],
    ["Daniel", "Chris on Isaiah's trade", "Add a 3rd", "/beta.html#trades/offer-t1"],
  ]);
  expect(news([talked], [talked])).toEqual([]);
  // The offer's own message, and a "no" with its reason, are in those notes already.
  expect(news([], [offer])).toEqual([]);
  const no = trade({
    parties,
    status: "rejected",
    messages: [first, { at: 4, manager: "Chris", text: "No", kind: "reject" }],
  });
  expect(news([offer], [no])).toEqual([]);
});

it("a stat correction tells both sides of the matchup it's in, score first, and nobody else", () => {
  const notice = {
    id: "correction-16-9",
    at: 9,
    title: "Stat corrections for Week 16",
    items: ["A (Isaiah): 1.00 → 2.00", "Score: Isaiah 90.00 → 91.00"],
  };
  const league = (notices: object[]) =>
    ({
      trades: [],
      claims: [],
      log: [],
      teams: { Isaiah: {}, Chris: {}, Noah: {}, Daniel: {} },
      matchups: {
        "16": [
          ["Chris", "Isaiah"],
          ["Noah", "Daniel"],
        ],
      },
      notices,
    }) as unknown as BetaState;
  const body = "Score: Isaiah 90.00 → 91.00\nA (Isaiah): 1.00 → 2.00";
  expect(newsFor(league([]), league([notice]), "/ss.html")).toEqual([
    { to: "Isaiah", title: notice.title, body, url: "/ss.html#matchups/isaiah-vs-chris/w16" },
    { to: "Chris", title: notice.title, body, url: "/ss.html#matchups/chris-vs-isaiah/w16" },
  ]);
  expect(newsFor(league([notice]), league([notice]))).toEqual([]);
});
