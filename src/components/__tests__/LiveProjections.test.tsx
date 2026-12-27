import { renderWithTheme, screen } from "@/test-utils";
import AuthProvider from "@/components/AuthProvider";
import BetaProvider, { useBeta, type LeagueData } from "@/components/beta/BetaContext";
import { useTeamProjection } from "@/components/beta/LeaguePanel";
import type { BetaState, RosterEntry } from "@/lib/beta/types";
import { playerKey, type LiveGame } from "@/lib/live/types";

// Each player's projection moves with his game, and a team's is always its starters' added up.

const player = (name: string, team: string, slot: string) =>
  ({ id: playerKey(name, team), name, team, pos: "RB", slot }) as RosterEntry;
const bigsby = player("Tank Bigsby", "PHI", "RB");
const sunday = player("Sunday Guy", "SF", "RB");
const bench = player("Bench Guy", "NYJ", "BN");

const state = {
  season: 2026,
  week: 16,
  teams: { Nicholas: { roster: [bigsby, sunday, bench] } },
  onWaivers: {},
  adjustments: [],
  scores: {},
  boxes: {},
  log: [],
} as unknown as BetaState;

function Probe() {
  const { liveProjOf, projOf, shownProjOf } = useBeta();
  const team = useTeamProjection()(16, "Nicholas");
  const show = (n: number | null | undefined) => n?.toFixed(2) ?? "none";
  return (
    <>
      <p data-testid="live">{show(liveProjOf(bigsby))}</p>
      <p data-testid="pregame">{show(projOf(bigsby))}</p>
      <p data-testid="sunday">{show(liveProjOf(sunday))}</p>
      <p data-testid="team">{show(team?.total)}</p>
      <p data-testid="shown">{show(shownProjOf(bigsby))}</p>
      <p data-testid="pace">{team?.pace ?? "none"}</p>
    </>
  );
}

function open(phi: LiveGame, points?: number) {
  global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 404, json: async () => ({}) })) as jest.Mock;
  const league = {
    state,
    live: {
      source: "ESPN",
      season: 2026,
      seasonType: 2,
      week: 16,
      updatedAt: "",
      games: { PHI: phi, SF: { state: "pre", detail: "" } },
      players: {},
      defenses: {},
    },
    points: new Map(points === undefined ? [] : [[bigsby.id, points]]),
    projected: new Map([
      [bigsby.id, 12.87],
      [sunday.id, 17.9],
      [bench.id, 9],
    ]),
    lines: new Map(),
    lineups: "",
    brackets: {},
  } as unknown as LeagueData;
  renderWithTheme(
    <AuthProvider>
      <BetaProvider league={league}>
        <Probe />
      </BetaProvider>
    </AuthProvider>,
  );
}
const text = async (id: string) => (await screen.findByTestId(id)).textContent;

describe("a player's live projection", () => {
  it("is Yahoo's until kickoff", async () => {
    open({ state: "pre", detail: "" });
    expect(await text("live")).toBe("12.87");
    expect(await text("team")).toBe("30.77");
  });

  it("is his points so far plus his projection for the rest of the game", async () => {
    // 10.40 with a quarter to go: 10.40 + 12.87 / 4.
    open({ state: "in", detail: "15:00 - 4th", period: 4, clock: 900 }, 10.4);
    expect(await text("live")).toBe("13.62");
    expect(await text("pregame")).toBe("12.87");
    expect(await text("sunday")).toBe("17.90");
    expect(await text("team")).toBe("31.52");
  });

  it("is what he scored once it's over", async () => {
    open({ state: "post", detail: "Final" }, 10.4);
    expect(await text("live")).toBe("10.40");
    expect(await text("team")).toBe("28.30");
  });

  it("shows his pre-game projection beside his points once it's over, and his team is colored against its own", async () => {
    // 10.40 against 12.87: the team finishes 2.47 under the 30.77 it was projected for before kickoff,
    // 8% short, close enough to stay white.
    open({ state: "post", detail: "Final" }, 10.4);
    expect(await text("shown")).toBe("12.87");
    expect(await text("pace")).toBe("none");
  });

  it("colors a team red once it finishes more than 15% under its projection", async () => {
    // 7.00 against 12.87: 24.90 against 30.77 is 19% short.
    open({ state: "post", detail: "Final" }, 7);
    expect(await text("pace")).toBe("under");
  });

  it("shows the live projection while he plays", async () => {
    open({ state: "in", detail: "15:00 - 4th", period: 4, clock: 900 }, 10.4);
    expect(await text("shown")).toBe("13.62");
    expect(await text("pace")).toBe("none");
  });
});
