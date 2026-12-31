import { fireEvent, renderWithTheme, screen, waitFor } from "@/test-utils";
import { faabFor } from "@/content/faab";
import type { Bet } from "@/lib/bets/types";
import ChatBet from "../beta/ChatBet";

let me = "Andrew";
jest.mock("../beta/BetaContext", () => ({ useBeta: () => ({ me }) }));

const open: Bet = {
  id: "b1",
  week: 16,
  kind: "total",
  matchupId: "m",
  teams: ["Ethan", "Zachary"],
  pick: "Ethan",
  line: 120.5,
  side: "over",
  amount: 10,
  bettor: "Isaiah",
  taker: null,
  status: "open",
  offeredBy: "Isaiah",
  winner: null,
  createdAt: 1,
};

// /api/bets serves `bets`; accepting matches the bet to whoever is logged in.
function mockApi(bets: Bet[]) {
  const calls: string[] = [];
  global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const path = String(url);
    calls.push(`${init?.method ?? "GET"} ${path}${init?.body ? ` ${init.body}` : ""}`);
    const json = (body: unknown) => ({ ok: true, json: async () => body }) as Response;
    if (path.endsWith("/accept")) return json({ bets: bets.map((b) => ({ ...b, status: "matched", taker: me })) });
    return json({ bets });
  }) as jest.Mock;
  return calls;
}

describe("a bet posted in the league chat", () => {
  it("lets someone else take it, after saying what they're betting", async () => {
    me = "Andrew";
    const calls = mockApi([open]);
    renderWithTheme(<ChatBet id="b1" />);
    expect(await screen.findByText("Ethan scores over 120.5")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Take it" }));
    expect(screen.getByText("Ethan scores under 120.5")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Take the bet" }));
    await waitFor(() => expect(calls).toContain('POST /api/bets/b1/accept {"seen":10}'));
    expect(await screen.findByText("Andrew took it: Ethan scores under 120.5.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Take it" })).not.toBeInTheDocument();
  });

  it("has no Take it button for the bettor, or once it's taken or settled", async () => {
    me = "Isaiah";
    mockApi([open]);
    const { unmount } = renderWithTheme(<ChatBet id="b1" />);
    expect(await screen.findByText("Waiting for someone to take it.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Take it" })).not.toBeInTheDocument();
    unmount();

    me = "Andrew";
    mockApi([{ ...open, status: "settled", taker: "Noah", winner: null }]);
    renderWithTheme(<ChatBet id="b1" />);
    expect(await screen.findByText("Push: it landed on the line, so nobody paid.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Take it" })).not.toBeInTheDocument();
  });

  it("won't take more FAAB than you have", async () => {
    me = "Matthew";
    const { balance } = faabFor(me);
    mockApi([{ ...open, amount: balance + 1 }]);
    renderWithTheme(<ChatBet id="b1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Take it" }));
    expect(screen.getByRole("button", { name: "Take the bet" })).toBeDisabled();
    expect(screen.getByText(new RegExp(`You only have ${balance} FAAB available`))).toBeInTheDocument();
  });
});
