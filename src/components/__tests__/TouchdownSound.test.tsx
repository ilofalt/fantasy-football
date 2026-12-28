import { ThemeProvider } from "@mui/material/styles";
import { act, render } from "@testing-library/react";
import BetaProvider, { type LeagueData } from "@/components/beta/BetaContext";
import { celebrate, PlayOverlay } from "@/components/beta/LivePlay";
import { touchdownOpened, touchdownSeen } from "@/components/NotificationSound";
import type { BetaState, RosterEntry } from "@/lib/beta/types";
import theme from "@/theme";

// The touchdown clip goes with the gold banner, for your own starters only.

jest.mock("../AuthProvider", () => ({ useAuth: () => ({ user: { manager: "Nicholas" }, ready: true }) }));
jest.mock("../NotificationSound", () => ({
  readyTouchdown: jest.fn(),
  touchdownOpened: jest.fn(),
  touchdownSeen: jest.fn(),
}));

const man = (name: string, slot: string) =>
  ({ id: `${name.toLowerCase()}|PHI`, name, team: "PHI", pos: "RB", slot }) as RosterEntry;
const starter = man("Tank Bigsby", "RB");
const bench = man("Will Shipley", "BN");
const theirs = man("Saquon Barkley", "RB");
const state = {
  season: 2026,
  week: 16,
  teams: { Nicholas: { roster: [starter, bench] }, Matthew: { roster: [theirs] } },
  onWaivers: {},
  adjustments: [],
} as unknown as BetaState;

const page = (p: RosterEntry, scored: boolean, game = false, long?: object) => {
  const league = {
    state: game ? { ...state, matchups: { "16": [["Nicholas", "Matthew"]] } } : state,
    live: {
      season: 2026,
      seasonType: 2,
      week: 16,
      updatedAt: "",
      games: { PHI: { state: "in", detail: "" } },
      players: {
        [p.id]: {
          name: p.name,
          team: "PHI",
          points: scored ? 7 : 1,
          line: scored ? "1 Rush TD" : "10 Rush Yds",
          ...(scored && long ? { long } : {}),
        },
      },
      defenses: {},
    },
    points: new Map(),
    projected: new Map(),
    lines: new Map(),
    brackets: {},
  } as unknown as LeagueData;
  return (
    <ThemeProvider theme={theme}>
      <BetaProvider league={league}>
        <PlayOverlay p={p} />
      </BetaProvider>
    </ThemeProvider>
  );
};

describe("the touchdown clip", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 404, json: async () => ({}) })) as jest.Mock;
  });
  afterEach(() => jest.useRealTimers());

  const score = async (p: RosterEntry) => {
    const { container, rerender } = render(page(p, false));
    await act(async () => {});
    rerender(page(p, true));
    expect(container.querySelector("[data-play=td]")).not.toBeNull();
  };

  it("plays with your starter's banner, named as his notification names it", async () => {
    await score(starter);
    expect(touchdownSeen).toHaveBeenCalledWith("tank bigsby|PHI/1", "touchdown");
  });

  it("doesn't for your bench or the other team", async () => {
    await score(bench);
    await score(theirs);
    expect(touchdownSeen).not.toHaveBeenCalled();
  });

  it("your opponent's starter scoring on you gets the dark banner and its own sound", async () => {
    const { container, rerender } = render(page(theirs, false, true));
    await act(async () => {});
    rerender(page(theirs, true, true));
    expect(container.querySelector("[data-play=td]")?.textContent).toMatch(/😈TOUCHDOWN/);
    expect(touchdownSeen).toHaveBeenCalledWith("saquon barkley|PHI/1", "oppTd");
  });

  it("a 50+ yard touchdown is on fire, and a 50+ yard field goal sails through to fireworks, each with its own sound", async () => {
    for (const [long, words, sound, id] of [
      [{ td: [64] }, /64-YD TD!/, "bigTd", "tank bigsby|PHI/long/td/1"],
      // Fireworks over the uprights; the yards count up.
      [{ fg: [57] }, /\d+-YD FG! IT'S GOOD!/, "longFg", "tank bigsby|PHI/long/fg/1"],
    ] as const) {
      jest.clearAllMocks();
      const { container, rerender, unmount } = render(page(starter, false, false, long));
      await act(async () => {});
      rerender(page(starter, true, false, long));
      expect(container.querySelector("[data-play=long]")?.textContent).toMatch(words);
      expect(touchdownSeen).toHaveBeenCalledWith(id, sound);
      unmount();
    }
  });

  it("plays when his notification is opened, a bench player's too", async () => {
    for (const [p, times] of [
      [starter, 1],
      [bench, 2],
    ] as const) {
      celebrate(p.id, 6);
      const { container, unmount } = render(page(p, true));
      await act(async () => {});
      act(() => jest.advanceTimersByTime(600));
      expect(container.querySelector("[data-play=td]")).not.toBeNull();
      expect(touchdownOpened).toHaveBeenCalledTimes(times);
      unmount();
    }
  });
});
