import { act, fireEvent, renderWithTheme, screen } from "@/test-utils";
import AppUpdate from "../AppUpdate";

let live = "old";
let visible: DocumentVisibilityState = "visible";
const reload = jest.fn();
const flush = () => act(async () => void (await jest.advanceTimersByTimeAsync(10)));
/** Leaves the app and comes back to it. */
const comeBack = async () => {
  for (const v of ["hidden", "visible"] as const) {
    visible = v;
    fireEvent(document, new Event("visibilitychange"));
  }
  await flush();
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(Date.parse("2026-12-29T00:00:00Z"));
  live = "old";
  reload.mockReset();
  sessionStorage.clear();
  document.body.innerHTML = "";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visible });
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ build: live }) })) as never;
});
afterEach(() => jest.useRealTimers());
const open = (page = <p>Page</p>) =>
  renderWithTheme(
    <>
      {page}
      <AppUpdate build="old" reload={reload} />
    </>,
  );

it("loads the new version when you come back to the app, and only if there is one", async () => {
  open();
  await comeBack();
  expect(reload).not.toHaveBeenCalled();
  live = "new";
  await comeBack();
  expect(reload).toHaveBeenCalledTimes(1);
});

it("doesn't keep loading if the new version isn't there yet", async () => {
  live = "new";
  open();
  await comeBack();
  await comeBack();
  expect(reload).toHaveBeenCalledTimes(1);
  await act(async () => void (await jest.advanceTimersByTimeAsync(6 * 60_000)));
  expect(reload.mock.calls.length).toBeGreaterThan(1);
});

it("keeps a message you're typing, shows a note, and updates once it's sent", async () => {
  live = "new";
  open(<textarea aria-label="Message" />);
  fireEvent.input(screen.getByLabelText("Message"), { target: { value: "Hey" } });
  await act(async () => void (await jest.advanceTimersByTimeAsync(1000)));
  await comeBack();
  expect(reload).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: /Update ready/ })).toBeInTheDocument();
  fireEvent.input(screen.getByLabelText("Message"), { target: { value: "" } });
  await act(async () => void (await jest.advanceTimersByTimeAsync(1000)));
  await comeBack();
  expect(reload).toHaveBeenCalledTimes(1);
});

it("keeps lineup moves you haven't saved and an open form, but not a window that's only for reading", async () => {
  live = "new";
  const { rerender } = open(<div data-unsaved />);
  await comeBack();
  const show = (page: React.ReactElement) =>
    rerender(
      <>
        {page}
        <AppUpdate build="old" reload={reload} />
      </>,
    );
  show(
    <div role="dialog">
      <input type="checkbox" />
    </div>,
  );
  await comeBack();
  expect(reload).not.toHaveBeenCalled();
  show(<div role="dialog">A matchup</div>);
  await comeBack();
  expect(reload).toHaveBeenCalledTimes(1);
});

it("updates an app left open once nobody has touched it for a while", async () => {
  open();
  live = "new";
  await act(async () => void (await jest.advanceTimersByTimeAsync(4 * 60_000)));
  fireEvent.pointerDown(document.body);
  await act(async () => void (await jest.advanceTimersByTimeAsync(90_000)));
  expect(reload).not.toHaveBeenCalled();
  await act(async () => void (await jest.advanceTimersByTimeAsync(60_000)));
  expect(reload).toHaveBeenCalledTimes(1);
});

it("is off outside a real deploy", async () => {
  live = "new";
  renderWithTheme(<AppUpdate build="" reload={reload} />);
  await comeBack();
  expect(global.fetch).not.toHaveBeenCalled();
});
