/**
 * A player joining your roster plays on his row: the moving truck for a waiver claim or an add, the Schefter alert
 * for a trade. Only your own new players, only ones this browser hasn't seen, and not a whole new roster.
 */
import { act, renderHook } from "@testing-library/react";
import type { BetaState, BetaTrade, RosterEntry } from "@/lib/beta/types";

const played: { kind: string; key: string; quiet: boolean }[] = [];
jest.mock("../NotificationSound", () => ({
  touchdownSeen: (_id: string, sound: string) => played.push({ kind: sound, key: "", quiet: false }),
  touchdownOpened: jest.fn(),
}));

import { arrivalKind, arrivalsBetween, useArrivalMoments, useArrivalPlay } from "../beta/ArrivalFx";

const player = (id: string, name: string): RosterEntry =>
  ({ id, name, pos: "RB", team: "BUF", slot: "BN" }) as unknown as RosterEntry;
const trade = (over: Partial<BetaTrade>): BetaTrade =>
  ({
    id: "t1",
    from: "Chris",
    to: "Isaiah",
    give: { players: ["josh allen|BUF"], picks: [], faab: 0 },
    get: { players: [], picks: [], faab: 0 },
    fromDrops: [],
    toDrops: [],
    note: "",
    status: "completed",
    createdAt: 1,
    names: {},
    ...over,
  }) as BetaTrade;
const league = (roster: RosterEntry[], trades: BetaTrade[] = []) =>
  ({ teams: { Isaiah: { roster }, Chris: { roster: [] } }, trades }) as unknown as BetaState;

const allen = player("josh allen|BUF", "Josh Allen");
const geno = player("geno smith|NYJ", "Geno Smith");
const jacobs = player("josh jacobs|GB", "Josh Jacobs");

beforeEach(() => {
  localStorage.clear();
  played.length = 0;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

it("knows a traded-for player from a claim", () => {
  const s = league([allen, geno], [trade({})]);
  expect(arrivalKind(s, "Isaiah", allen.id)).toBe("trade");
  expect(arrivalKind(s, "Isaiah", geno.id)).toBe("waiver");
  // Still waiting on the commissioner: not his yet.
  expect(arrivalKind(league([allen], [trade({ status: "review" })]), "Isaiah", allen.id)).toBe("waiver");
  expect(arrivalsBetween([jacobs.id], [jacobs, geno])).toEqual([geno]);
});

it("plays a new player on his row as he joins, and only once", () => {
  const { rerender } = renderHook(({ s }) => useArrivalMoments(s, "Isaiah"), {
    initialProps: { s: league([jacobs]) },
  });
  const row = renderHook(() => useArrivalPlay("geno smith"));
  // The first visit only sees where things are.
  act(() => void jest.advanceTimersByTime(2000));
  expect(played).toEqual([]);
  rerender({ s: league([jacobs, geno]) });
  act(() => void jest.advanceTimersByTime(0));
  row.rerender();
  // The page goes to his row: he may be on the bench, below what fits on a phone.
  expect(row.result.current).toMatchObject({ kind: "waiver", key: "geno smith", scroll: true });
  expect(played).toEqual([{ kind: "waiverWon", key: "", quiet: false }]);
  rerender({ s: league([jacobs, geno]) });
  act(() => void jest.advanceTimersByTime(5000));
  expect(played).toHaveLength(1);
  row.rerender();
  expect(row.result.current).toBeNull();
});

it("on opening, plays who joined since this browser last saw the team, a trade's with its own look", () => {
  renderHook(() => useArrivalMoments(league([jacobs]), "Isaiah")).unmount();
  const row = renderHook(() => useArrivalPlay("josh allen"));
  renderHook(() => useArrivalMoments(league([jacobs, allen], [trade({})]), "Isaiah"));
  expect(played).toEqual([]);
  act(() => void jest.advanceTimersByTime(1200));
  row.rerender();
  expect(row.result.current).toMatchObject({ kind: "trade" });
  expect(played).toEqual([{ kind: "tradeAccepted", key: "", quiet: false }]);
});

it("a whole new roster isn't players joining", () => {
  renderHook(() => useArrivalMoments(league([]), "Isaiah")).unmount();
  const many = ["a", "b", "c", "d", "e"].map((n) => player(n, n));
  renderHook(() => useArrivalMoments(league(many), "Isaiah"));
  act(() => void jest.advanceTimersByTime(2000));
  expect(played).toEqual([]);
});

it("waits for the app to be on screen: a player who joins while it's in the background arrives when he's back", () => {
  const hidden = jest.spyOn(document, "hidden", "get").mockReturnValue(true);
  const { rerender } = renderHook(({ s }) => useArrivalMoments(s, "Isaiah"), { initialProps: { s: league([jacobs]) } });
  rerender({ s: league([jacobs, geno]) });
  act(() => void jest.advanceTimersByTime(10_000));
  expect(played).toEqual([]);
  hidden.mockReturnValue(false);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    jest.advanceTimersByTime(600);
  });
  expect(played).toEqual([{ kind: "waiverWon", key: "", quiet: false }]);
  hidden.mockRestore();
});
