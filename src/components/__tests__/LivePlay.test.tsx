import { ThemeProvider } from "@mui/material/styles";
import { act, render } from "@testing-library/react";
import AuthProvider from "@/components/AuthProvider";
import BetaProvider, { type LeagueData } from "@/components/beta/BetaContext";
import { celebrate, PlayDelta, PlayOverlay } from "@/components/beta/LivePlay";
import type { BetaState, RosterEntry } from "@/lib/beta/types";
import theme from "@/theme";

// A play shows on the player's row as it comes in, and only then.

const bigsby = { id: "tank bigsby|PHI", name: "Tank Bigsby", team: "PHI", pos: "RB", slot: "RB" } as RosterEntry;
const other = { ...bigsby, id: "aj brown|PHI", name: "A.J. Brown" } as RosterEntry;
const state = {
  season: 2026,
  week: 16,
  teams: { Nicholas: { roster: [bigsby] } },
  onWaivers: {},
  adjustments: [],
} as unknown as BetaState;

type Line = [points: number, line: string] | null;
const page = (line: Line, loaded = true, p = bigsby) => {
  const league = {
    state,
    live: loaded && {
      season: 2026,
      seasonType: 2,
      week: 16,
      updatedAt: "",
      games: { PHI: { state: "in", detail: "" } },
      players: {
        ...(line ? { [bigsby.id]: { name: bigsby.name, team: "PHI", points: line[0], line: line[1] } } : {}),
        [other.id]: { name: other.name, team: "PHI", points: 20, line: "" },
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
      <AuthProvider>
        <BetaProvider league={league}>
          <PlayOverlay p={p} />
          <PlayDelta p={p} />
        </BetaProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

describe("a play coming in", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 404, json: async () => ({}) })) as jest.Mock;
  });
  afterEach(() => jest.useRealTimers());

  const open = async (...first: Parameters<typeof page>) => {
    const { container, rerender } = render(page(...first));
    await act(async () => {});
    return {
      kind: () => container.querySelector("[data-play]")?.getAttribute("data-play") ?? null,
      text: () => container.textContent,
      next: (...args: Parameters<typeof page>) => rerender(page(...args)),
    };
  };

  it("shows nothing for points he already had when the page opened", async () => {
    const row = await open([5, "50 Rush Yds"], false);
    expect(row.kind()).toBeNull();
    row.next([5, "50 Rush Yds"]);
    expect(row.kind()).toBeNull();
  });

  it("flashes green for a gain and red for a loss, then clears", async () => {
    const row = await open(null);
    row.next([1.2, "12 Rush Yds"]);
    expect([row.kind(), row.text()]).toEqual(["up", "+1.20"]);
    act(() => jest.advanceTimersByTime(3000));
    expect([row.kind(), row.text()]).toEqual([null, ""]);
    row.next([-0.8, "-8 Rush Yds"]);
    expect([row.kind(), row.text()]).toEqual(["down", "−2.00"]);
  });

  it("puts up the red banner for a lost fumble, an interception or a missed kick", async () => {
    const row = await open([1.2, "12 Rush Yds"]);
    row.next([-0.8, "12 Rush Yds, 1 Fum Lost"]);
    expect(row.kind()).toBe("bad");
    expect(row.text()).toContain("FUMBLE!−2 pts");
  });

  it("puts up the banner for a touchdown, and keeps it through the next small change", async () => {
    const row = await open([1.2, "12 Rush Yds"]);
    row.next([8.2, "22 Rush Yds, 1 Rush TD"]);
    expect(row.kind()).toBe("td");
    expect(row.text()).toContain("TOUCHDOWN!+6 pts");
    act(() => jest.advanceTimersByTime(3000));
    row.next([8.3, "23 Rush Yds, 1 Rush TD"]);
    expect(row.kind()).toBe("td");
    act(() => jest.advanceTimersByTime(3000));
    expect(row.kind()).toBeNull();
  });

  it("shows nothing when another player takes the spot", async () => {
    const row = await open([5, "50 Rush Yds"]);
    row.next([5, "50 Rush Yds"], true, other);
    expect(row.kind()).toBeNull();
  });

  it("plays the touchdown a notification was opened for, once", async () => {
    celebrate("tank bigsby|PHI", 4);
    const row = await open(null, false);
    act(() => jest.advanceTimersByTime(600));
    expect(row.kind()).toBe("td");
    expect(row.text()).toBe("TOUCHDOWN!+4 pts🏈");
    // The page catches up on that same touchdown while it's playing.
    row.next([1.2, "12 Rush Yds"]);
    row.next([8.2, "22 Rush Yds, 1 Rush TD"]);
    act(() => jest.advanceTimersByTime(5000));
    expect(row.kind()).toBeNull();
  });

  it("only on the scorer's row", async () => {
    celebrate("aj brown|PHI", 6);
    const row = await open([5, "50 Rush Yds"]);
    act(() => jest.advanceTimersByTime(600));
    expect(row.kind()).toBeNull();
    row.next([5, "50 Rush Yds"], true, other);
    act(() => jest.advanceTimersByTime(600));
    expect(row.kind()).toBe("td");
  });
});
