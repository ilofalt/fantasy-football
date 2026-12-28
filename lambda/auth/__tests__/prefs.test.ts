/**
 * @jest-environment node
 *
 * Settings that follow a manager between devices.
 */
import { getPrefs, savePrefs } from "../prefs";
import { createMemoryStore } from "../memory";
import type { AuthStore } from "../core";

let store: AuthStore;
beforeEach(() => {
  store = createMemoryStore();
});
const prefsOf = async (m: string) => (await getPrefs(store, m)).body.prefs;

test("saves what's sent and keeps the rest", async () => {
  expect((await savePrefs(store, "Isaiah", { watch: { beta: ["1|DAL"] }, recapSeen: 5 })).status).toBe(200);
  await savePrefs(store, "Isaiah", { watch: { ss: ["2|KC"] } });
  expect(await prefsOf("Isaiah")).toEqual({ watch: { beta: ["1|DAL"], ss: ["2|KC"] }, recapSeen: 5 });
  expect(await prefsOf("Daniel")).toEqual({});
});

test("read times only move forward, so a late save from an old tab can't mark things unread", async () => {
  await savePrefs(store, "Isaiah", { chatRead: { beta: 200 }, inboxSeen: { beta: 50 }, recapSeen: 9 });
  await savePrefs(store, "Isaiah", { chatRead: { beta: 100, ss: 7 }, inboxSeen: { beta: 60 }, recapSeen: 3 });
  expect(await prefsOf("Isaiah")).toEqual({ chatRead: { beta: 200, ss: 7 }, inboxSeen: { beta: 60 }, recapSeen: 9 });
});

test("remembers the release notes closed, by list", async () => {
  await savePrefs(store, "Isaiah", { releaseSeen: { league: 10001 } });
  await savePrefs(store, "Isaiah", { releaseSeen: { league: 10000, ss: 10000 } });
  expect(await prefsOf("Isaiah")).toEqual({ releaseSeen: { league: 10001, ss: 10000 } });
});

test("turns away settings it doesn't know, the wrong shape, or too much", async () => {
  expect((await savePrefs(store, "Isaiah", { theme: "dark" })).status).toBe(400);
  expect((await savePrefs(store, "Isaiah", { watch: { beta: "1|DAL" } })).status).toBe(400);
  expect((await savePrefs(store, "Isaiah", { chatRead: { beta: -1 } })).status).toBe(400);
  expect((await savePrefs(store, "Isaiah", { recapSeen: "soon" })).status).toBe(400);
  const big = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [
      `league${String.fromCharCode(97 + i)}`,
      Array.from({ length: 300 }, (_, j) => `player-${j}|TEAM`),
    ]),
  );
  expect((await savePrefs(store, "Isaiah", { watch: big })).status).toBe(413);
  expect(await prefsOf("Isaiah")).toEqual({});
});
