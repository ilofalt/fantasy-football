/**
 * "Get the league app": on an iPhone, how to add it to the Home Screen; on Android, an Install button that opens
 * the browser's install window once Chrome offers it. Once, until dismissed, and never in the installed app.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import InstallPrompt from "../InstallPrompt";

const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function as(ua: string, standalone = false) {
  Object.defineProperty(navigator, "userAgent", { value: ua, configurable: true });
  window.matchMedia = ((q: string) => ({
    matches: standalone && q.includes("standalone"),
  })) as typeof window.matchMedia;
}

/** Chrome's offer to install, with what the install window answers. */
function offer(outcome: "accepted" | "dismissed" = "accepted") {
  const e = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: jest.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => {
    window.dispatchEvent(e);
  });
  return e;
}

beforeEach(() => localStorage.clear());

it("on Android, shows an Install button once Chrome offers it, in place of Chrome's banner", async () => {
  as(ANDROID);
  render(<InstallPrompt />);
  expect(screen.queryByRole("dialog")).toBeNull();
  const e = offer();
  expect(e.defaultPrevented).toBe(true);
  expect(screen.getByRole("dialog", { name: "Install the league app" })).toBeTruthy();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Install" }));
  });
  expect(e.prompt).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(localStorage.getItem("ff-install-dismissed")).toBe("1");
});

it("on Android, goes away when the app is installed from Chrome's menu", () => {
  as(ANDROID);
  render(<InstallPrompt />);
  offer();
  act(() => {
    window.dispatchEvent(new Event("appinstalled"));
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("on Android, doesn't come back once dismissed, or in the installed app", () => {
  as(ANDROID);
  localStorage.setItem("ff-install-dismissed", "1");
  const { unmount } = render(<InstallPrompt />);
  expect(offer().defaultPrevented).toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();
  unmount();
  localStorage.clear();
  as(ANDROID, true);
  render(<InstallPrompt />);
  offer();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("on a computer, leaves Chrome's own install button alone", () => {
  as(DESKTOP);
  render(<InstallPrompt />);
  expect(offer().defaultPrevented).toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("on an iPhone, still says how to add it to the Home Screen", () => {
  as(IPHONE);
  render(<InstallPrompt />);
  expect(screen.getByText("Add to Home Screen")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Install" })).toBeNull();
});
