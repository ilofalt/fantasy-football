import { act, fireEvent, renderWithTheme, screen, waitFor } from "@/test-utils";
import { leagueReleases } from "@/content/releaseNotes";
import { noteKey } from "@/lib/releaseReactions";
import ReleaseNotesProvider, { ReleaseNotesPage } from "../beta/ReleaseNotes";

// Reacting to a release note on the Release Notes page: everyone's reactions under each note, and yours added
// from the picker.

let me: string | null = "Isaiah";
jest.mock("../beta/BetaContext", () => ({ useBeta: () => ({ me, second: false }) }));
jest.mock("../PrefsProvider", () => ({
  usePrefs: () => ({ prefs: { releaseSeen: { league: 1e9 } }, loaded: true, save: jest.fn() }),
}));
jest.mock("../WeeklyRecap", () => ({ useRecap: () => ({ isOpen: false }) }));

// The newest release with a new feature in it.
const release = leagueReleases.find((r) => r.features.length)!;
const note = release.features[0];
const KEY = noteKey(release, note);

function mockApi() {
  const calls: string[] = [];
  let saved: Record<string, Record<string, string>> = { [KEY]: { Daniel: "clown" } };
  global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${String(url)}${init?.body ? ` ${init.body}` : ""}`);
    if (init?.method === "POST") {
      const { reaction } = JSON.parse(String(init.body));
      saved = { [KEY]: { ...saved[KEY], Isaiah: reaction } };
    }
    return { ok: true, json: async () => ({ reactions: saved }) } as Response;
  }) as jest.Mock;
  return calls;
}

const page = () =>
  renderWithTheme(
    <ReleaseNotesProvider>
      <ReleaseNotesPage />
    </ReleaseNotesProvider>,
  );

describe("reacting to release notes", () => {
  beforeEach(() => {
    me = "Isaiah";
  });

  it("shows everyone's under each note, and adds yours from the picker", async () => {
    const calls = mockApi();
    page();
    expect(await screen.findByRole("button", { name: /^Clown: Daniel/ })).toBeInTheDocument();
    expect(calls).toContain("GET /api/beta/releases/reactions");

    fireEvent.click(screen.getAllByRole("button", { name: `React to ${note.title}` })[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Fire" }));
    const mine = await screen.findByRole("button", { name: /^Fire: Isaiah/ });
    expect(mine).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(calls).toContain(`POST /api/beta/releases/react ${JSON.stringify({ note: KEY, reaction: "fire" })}`),
    );
    // Daniel's is still there.
    expect(screen.getByRole("button", { name: /^Clown: Daniel/ })).toBeInTheDocument();
  });

  it("has a react button on every note", async () => {
    mockApi();
    page();
    await screen.findByRole("button", { name: /^Clown: Daniel/ });
    const notes = leagueReleases.flatMap((r) => [...r.features, ...r.changes, ...r.fixes]);
    expect(screen.getAllByRole("button", { name: /^React to / })).toHaveLength(notes.length);
  });

  it("has no reactions or react buttons for someone logged out", async () => {
    me = null;
    const calls = mockApi();
    page();
    await act(async () => {});
    expect(screen.queryByRole("button", { name: /^React to / })).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });
});
