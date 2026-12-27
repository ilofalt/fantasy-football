/**
 * @jest-environment node
 *
 * Who hears about a trade: an offer and a counteroffer go to the teams that have to answer, a trade turned
 * down or vetoed to the rest of its teams. (Sent from Second Season; the beta's are switched off.)
 */
import type { BetaState, BetaTrade } from "../../../src/lib/beta/types";
import { notesFor } from "../notify";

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
const titles = (before: BetaTrade[], after: BetaTrade[]) =>
  notesFor(state(before), state(after), "/ss.html").map((n) => [n.to, n.title, n.body, n.url]);

it("an offer goes to the team it's sent to", () => {
  expect(titles([], [trade({ note: "Kittle for your RB?" })])).toEqual([
    ["Chris", "Trade offer from Isaiah", "Kittle for your RB?", "/ss.html#trades"],
  ]);
});

it("a counteroffer is one note, not a 'turned down' as well", () => {
  const offer = trade({});
  const turned = trade({ status: "rejected", reason: "Countered by Chris." });
  const counter = trade({ id: "t2", from: "Chris", to: "Isaiah", counterOf: "t1", note: "Add a 3rd" });
  expect(titles([offer], [turned, counter])).toEqual([
    ["Isaiah", "Counteroffer from Chris", "Add a 3rd", "/ss.html#trades"],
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
    ["Isaiah", "Chris turned down your trade offer", '"Not a chance"', "/ss.html#trades"],
    ["Daniel", "Chris turned down Isaiah's trade offer", '"Not a chance"', "/ss.html#trades"],
  ]);
  const quiet = trade({ status: "rejected", messages: [{ at: 2, manager: "Chris", text: "", kind: "reject" }] });
  expect(titles([trade({})], [quiet])).toEqual([
    ["Isaiah", "Chris turned down your trade offer", "No reason given.", "/ss.html#trades"],
  ]);
});

it("a veto tells everyone in the trade, and withdrawing or nothing changing tells nobody", () => {
  const review = trade({ status: "review" });
  expect(titles([review], [trade({ status: "vetoed" })]).map((n) => n.slice(0, 2))).toEqual([
    ["Isaiah", "The commissioner vetoed your trade"],
    ["Chris", "The commissioner vetoed your trade"],
  ]);
  expect(titles([trade({})], [trade({ status: "cancelled" })])).toEqual([]);
  expect(titles([review], [review])).toEqual([]);
});

it("a waiver run is one note per manager: the players he got, and a tap opens the full report in the bell", () => {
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
      body: "✅ Patriots for $5\n1 claim didn't go through. Tap for the full report.",
      url: "/ss.html#inbox/waiver-run-5",
    },
  ]);
  // Not again.
  expect(notesFor(after, after, "/ss.html")).toEqual([]);
  // Nothing won: it says so, and the bell has why.
  const lost = { at: 9, results: [{ ...run.results[1], why: "Bo got him for $3" }, { ...run.results[1] }] };
  expect(notesFor(before, { ...after, waiverRuns: { Isaiah: [lost] } } as BetaState, "/ss.html")).toEqual([
    {
      to: "Isaiah",
      title: "None of your 2 waiver claims went through",
      body: "Tap to see why.",
      url: "/ss.html#inbox/waiver-run-9",
    },
  ]);
});
