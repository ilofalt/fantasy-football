import { fireEvent, renderWithTheme, screen, waitFor, waitForElementToBeRemoved, within } from "@/test-utils";
import AuthProvider from "@/components/AuthProvider";
import PrefsProvider from "@/components/PrefsProvider";
import AccountMenu from "@/preview/components/AccountMenu";
import RecapProvider, { RecapLink } from "@/preview/components/WeeklyRecap";
import { RECAP_WEEK, recapStories } from "@/content/recaps";
import { MANAGERS_BY_TEAM } from "@/content/managers";
import { fetchMe } from "@/lib/auth/client";
import { recapPopUpEnds } from "@/lib/weekly/recapWindow";
import nflSchedule from "../../../../public/beta/nfl-schedule.json";

jest.mock("../../../lib/auth/client", () => ({
  fetchMe: jest.fn(),
  logIn: jest.fn(),
  signUp: jest.fn(),
  logOut: jest.fn(),
}));

const mockFetchMe = fetchMe as jest.MockedFunction<typeof fetchMe>;

function renderSite() {
  return renderWithTheme(
    <AuthProvider>
      <PrefsProvider>
        <RecapProvider>
          <AccountMenu />
          <RecapLink week={RECAP_WEEK} />
        </RecapProvider>
      </PrefsProvider>
    </AuthProvider>,
  );
}

const POP_UP_ENDS = recapPopUpEnds(nflSchedule, RECAP_WEEK)!;

// The settings server (/api/prefs): which recap was closed follows the manager between visits and devices.
let savedPrefs: Record<string, unknown> = {};
const prefsServer = jest.fn(async (_url: unknown, init?: RequestInit) => {
  if (init?.method === "POST") savedPrefs = { ...savedPrefs, ...JSON.parse(String(init.body)) };
  return { ok: true, json: async () => ({ prefs: savedPrefs }) } as Response;
});

beforeEach(() => {
  localStorage.clear();
  savedPrefs = {};
  global.fetch = prefsServer as unknown as typeof fetch;
  mockFetchMe.mockReset();
  // The day after the recap's week, while it still pops up.
  jest.spyOn(Date, "now").mockReturnValue(POP_UP_ENDS - 3 * 24 * 3_600_000);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("WeeklyRecap", () => {
  it("has a storyline and mistakes for every manager", () => {
    for (const manager of Object.values(MANAGERS_BY_TEAM)) {
      expect(recapStories[manager]?.headline).toBeTruthy();
      expect(recapStories[manager].mistakes.length).toBeGreaterThan(0);
    }
  });

  it("copies a link that opens that manager's recap for anyone", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mockFetchMe.mockResolvedValue({ user: { email: "i@example.com", manager: "Isaiah" } });
    const { unmount } = renderSite();
    fireEvent.click(await screen.findByRole("button", { name: "Copy link to Isaiah's recap" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?recap=${RECAP_WEEK}&for=isaiah`),
    );
    unmount();
    localStorage.clear();

    // Daniel opens it: Isaiah's recap, and closing it doesn't use up his own.
    window.history.replaceState(null, "", new URL(writeText.mock.calls[0][0]).search);
    mockFetchMe.mockResolvedValue({ user: { email: "d@example.com", manager: "Daniel" } });
    const second = renderSite();
    expect(await screen.findByText(recapStories.Isaiah.headline)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close recap" }));
    await waitForElementToBeRemoved(() => screen.queryByRole("dialog"));
    expect(window.location.search).toBe("");
    second.unmount();
    renderSite();
    expect(await screen.findByText(recapStories.Daniel.headline)).toBeInTheDocument();
  });

  it("pops up the logged-in manager's recap, and stays closed after it's X'd out", async () => {
    mockFetchMe.mockResolvedValue({ user: { email: "i@example.com", manager: "Isaiah" } });
    const { unmount } = renderSite();

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(recapStories.Isaiah.headline)).toBeInTheDocument();
    expect(within(dialog).getByText("Film room: what went wrong")).toBeInTheDocument();
    expect(within(dialog).getByText(recapStories.Isaiah.mistakes[0].text)).toBeInTheDocument();
    expect(within(dialog).getByText(`Week ${RECAP_WEEK} recap · for Isaiah`)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close recap" }));
    await waitForElementToBeRemoved(() => screen.queryByRole("dialog"));
    unmount();

    // Next visit: no pop-up, but the header button brings it back.
    renderSite();
    const reopen = await screen.findByRole("button", { name: "Recap" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(reopen);
    expect(within(await screen.findByRole("dialog")).getByText(recapStories.Isaiah.headline)).toBeInTheDocument();
  });

  it("lets a logged-out visitor open any manager's recap from the news link", async () => {
    mockFetchMe.mockResolvedValue({ user: null });
    renderSite();
    await waitFor(() => expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Personalized Week \d+ recaps/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Daniel/ }));
    expect(within(dialog).getByText(recapStories.Daniel.headline)).toBeInTheDocument();
  });

  it("stops popping up after the Wednesday after its week, but still opens from the header", async () => {
    jest.spyOn(Date, "now").mockReturnValue(POP_UP_ENDS + 60_000);
    mockFetchMe.mockResolvedValue({ user: { email: "i@example.com", manager: "Isaiah" } });
    renderSite();
    const reopen = await screen.findByRole("button", { name: "Recap" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(reopen);
    expect(within(await screen.findByRole("dialog")).getByText(recapStories.Isaiah.headline)).toBeInTheDocument();
  });
});
