import { renderWithTheme, screen, within } from "@/test-utils";
import Trades, { tradeLedger } from "../Trades";
import { trades } from "@/content/trades";
import type { Trade } from "@/lib/trades/types";

const sample: Trade[] = [
  {
    id: "t1",
    date: "2026-10-01",
    weeksCounted: [5, 6],
    sides: [
      { manager: "A", received: [{ name: "P1", position: "RB", weeklyPointsSinceTrade: [10, 5] }] },
      { manager: "B", received: [{ name: "P2", position: "WR", weeklyPointsSinceTrade: [3, null] }] },
    ],
    verdict: "A",
    headline: "h",
    writeUp: [],
  },
  {
    id: "t2",
    date: "2026-10-08",
    weeksCounted: [6],
    sides: [
      { manager: "B", received: [{ name: "P3", position: "TE", weeklyPointsSinceTrade: [20] }] },
      { manager: "C", received: [{ name: "P4", position: "QB", weeklyPointsSinceTrade: [4] }] },
    ],
    verdict: "B",
    headline: "h",
    writeUp: [],
  },
];

describe("tradeLedger", () => {
  it("nets points received against points given up, across trades, best first", () => {
    expect(tradeLedger(sample)).toEqual([
      { manager: "A", net: 12, trades: 1 },
      { manager: "B", net: 4, trades: 2 },
      { manager: "C", net: -16, trades: 1 },
    ]);
  });
});

/** The trades' own cards: the all-time story is an article too. */
const tradeCards = () => screen.getAllByRole("article").filter((c) => trades.some((t) => t.id === c.id));

describe("Trades", () => {
  it("renders a card for every trade plus the leaderboard", () => {
    renderWithTheme(<Trades />);
    expect(tradeCards()).toHaveLength(trades.length);
    expect(screen.getAllByRole("article").map((c) => c.id)).toContain("best-and-worst-traders");
    expect(screen.getByRole("list", { name: "Trade leaderboard" })).toBeInTheDocument();
  });

  it("labels each trade with its verdict", () => {
    renderWithTheme(<Trades />);
    const cards = tradeCards();
    trades.forEach((trade, i) => {
      const label = trade.verdict ? `${trade.verdict} winning` : "Too close to call";
      expect(within(cards[i]).getByText(label)).toBeInTheDocument();
    });
  });

  it("shows each manager's record since the trade", () => {
    renderWithTheme(<Trades />);
    const records = screen.getAllByTestId("side-record");
    expect(records).toHaveLength(trades.length * 2);
    for (const r of records) expect(r.textContent).toMatch(/^Record since trade: /);
  });

  it("shows, under every trade, both sides if it never happened", () => {
    renderWithTheme(<Trades />);
    const cards = tradeCards();
    cards.forEach((card, i) => {
      const panel = within(card).getByRole("region", { name: "If this trade never happened" });
      const sides = within(panel).getAllByTestId("what-if-side");
      expect(sides.map((s) => within(s).getAllByText(/./)[0].textContent)).toEqual(
        trades[i].sides.map((s) => s.manager),
      );
      for (const s of sides) expect(within(s).getByText("Record")).toBeInTheDocument();
    });
  });

  it("adds each manager's games won or lost by trades to the leaderboard", () => {
    renderWithTheme(<Trades />);
    const board = screen.getByRole("list", { name: "Trade leaderboard" });
    const wins = within(board).getAllByTestId("ledger-wins");
    expect(wins).toHaveLength(within(board).getAllByRole("listitem").length);
    for (const w of wins) expect(w.textContent).toMatch(/^(No net wins|[+−]\d+(\.5)? wins?)$/);
  });

  it("lists every trade at the top, each linking to its write-up", () => {
    renderWithTheme(<Trades />);
    const list = screen.getByRole("list", { name: "All trades" });
    const links = within(list).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(trades.map((t) => `#trades/${t.id}`));
    // Every link has a card to land on.
    for (const t of trades) expect(document.getElementById(t.id)).not.toBeNull();
  });

  it("links each leaderboard row to that manager's trades", () => {
    renderWithTheme(<Trades />);
    const board = screen.getByRole("list", { name: "Trade leaderboard" });
    for (const row of within(board).getAllByRole("listitem")) {
      const manager = row.textContent!.split(" ")[0];
      const mine = trades.filter((t) => t.sides.some((s) => s.manager === manager));
      const links = within(row).getAllByTestId("ledger-trade");
      expect(links.map((l) => l.getAttribute("href"))).toEqual(mine.map((t) => `#trades/${t.id}`));
    }
  });

  it("shows every traded player", () => {
    renderWithTheme(<Trades />);
    for (const trade of trades) {
      for (const side of trade.sides) {
        for (const player of side.received) {
          // A player can be traded more than once (e.g. Zach Charbonnet), so allow repeats.
          expect(screen.getAllByText(player.name).length).toBeGreaterThan(0);
        }
      }
    }
  });
});
