/**
 * Injury news plays on the rows of everyone rostered in the league; the page goes to the manager's own player, the
 * one he needs to see.
 */
import { act, renderHook } from "@testing-library/react";
import type { BetaState, RosterEntry } from "@/lib/beta/types";
import { useInjuryMoments, useInjuryPlay } from "../beta/InjuryFx";

const player = (id: string, name: string): RosterEntry =>
  ({ id, name, pos: "RB", team: "BUF", slot: "RB" }) as unknown as RosterEntry;
const league = {
  teams: {
    Isaiah: { roster: [player("josh allen|BUF", "Josh Allen")] },
    Chris: { roster: [player("derrick henry|BAL", "Derrick Henry")] },
  },
} as unknown as BetaState;

beforeEach(() => {
  localStorage.clear();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

it("goes to his own player's row, not another team's", () => {
  const { rerender } = renderHook(({ inj }) => useInjuryMoments(inj, league, "Isaiah"), {
    initialProps: { inj: { "josh allen": { status: "Questionable" }, "derrick henry": { status: "Active" } } },
  });
  rerender({ inj: { "josh allen": { status: "Out" }, "derrick henry": { status: "Out" } } });
  const mine = renderHook(() => useInjuryPlay("josh allen"));
  const theirs = renderHook(() => useInjuryPlay("derrick henry"));
  act(() => void jest.advanceTimersByTime(0));
  mine.rerender();
  theirs.rerender();
  expect(mine.result.current).toMatchObject({ kind: "out", scroll: true });
  expect(theirs.result.current).toMatchObject({ kind: "out" });
  expect(theirs.result.current?.scroll).toBeUndefined();
});
