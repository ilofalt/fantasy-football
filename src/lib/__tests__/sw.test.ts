import { readFileSync } from "node:fs";

/** Runs the service worker's notification tap with these pages open. Returns where it went. */
async function tap(url: string, pages: string[]) {
  const went: string[] = [];
  const on: Record<string, (e: unknown) => void> = {};
  const self = {
    location: { origin: "https://ff.test" },
    addEventListener: (name: string, fn: (e: unknown) => void) => (on[name] = fn),
    clients: {
      matchAll: async () =>
        pages.map((p) => ({
          url: `https://ff.test${p}`,
          navigate: async (to: string) => void went.push(`navigate ${to}`),
          focus: async () => {},
        })),
      openWindow: async (to: string) => void went.push(`open ${to}`),
    },
  };
  new Function("self", readFileSync("public/sw.js", "utf8"))(self);
  let done: Promise<unknown> = Promise.resolve();
  on.notificationclick({
    notification: { close: () => {}, data: { url } },
    waitUntil: (p: Promise<unknown>) => (done = p),
  });
  await done;
  return went;
}

it("marks a page opened from a notification, keeping the rest of its link", async () => {
  expect(await tap("/ss.html#waivers", [])).toEqual(["open /ss.html?from=notification#waivers"]);
  expect(await tap("/?recap=16", [])).toEqual(["open /?recap=16&from=notification"]);
});

it("doesn't load the page again when it's already open", async () => {
  const td = "/#matchups/isaiah-vs-daniel/td/x/1/6";
  expect(await tap(td, ["/#standings"])).toEqual([`navigate ${td}`]);
});
