/**
 * @jest-environment jsdom
 * @jest-environment-options {"url":"https://ff.isaiahofalt.com/"}
 *
 * The page's safety net: if no live score messages arrive, it still finds out a game has started.
 */
import { act, renderHook } from "@testing-library/react";
import { setPushIdentity } from "@/lib/push/socket";
import { useLivePoints } from "../liveStore";
import type { GameState, LivePoints } from "../types";

const KICKOFF = Date.parse("2026-12-25T01:15:00Z");
let opened = 0;

/** A connection that opens and then never says anything. */
class SilentSocket {
  static OPEN = 1;
  readyState = 0;
  onopen?: () => void;
  constructor() {
    opened++;
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.();
    }, 100);
  }
  send() {}
  close() {
    this.readyState = 3;
  }
}

const file = (state: GameState, updatedAt: number): LivePoints => ({
  source: "ESPN",
  season: 2026,
  seasonType: 2,
  week: 16,
  updatedAt: new Date(updatedAt).toISOString(),
  games: { PHI: { state, detail: "", start: new Date(KICKOFF).toISOString() } },
  players: {},
  defenses: {},
});

it("a page opened before kickoff catches up and reconnects when nothing comes", async () => {
  jest.useFakeTimers({ now: KICKOFF - 5 * 60_000 });
  let live = file("pre", KICKOFF - 60 * 60_000);
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => live })) as unknown as typeof fetch;
  global.WebSocket = SilentSocket as unknown as typeof WebSocket;
  const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

  const { result, unmount } = renderHook(() => useLivePoints());
  act(() => setPushIdentity(""));
  await wait(4 * 60_000);
  expect(result.current?.games.PHI.state).toBe("pre");
  expect(fetch).toHaveBeenCalledTimes(1); // nothing to look for before kickoff
  expect(opened).toBe(1);

  await wait(60_000);
  live = file("in", KICKOFF + 10_000);
  await wait(2 * 75_000);
  expect(result.current?.games.PHI.state).toBe("in");
  expect(opened).toBeGreaterThan(1);
  unmount();
  jest.useRealTimers();
});
