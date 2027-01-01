/**
 * @jest-environment node
 *
 * The commissioner's notification that a new version is live.
 */
import type { Release } from "../../../src/content/releaseNotes";
import { createMemoryStore } from "../memory";
import { deliver } from "../notify";
import { releaseAlert } from "../release-alert";

jest.mock("../notify", () => ({ deliver: jest.fn(async () => {}) }));

const NOW = Date.parse("2027-01-01T20:00:00Z");
const release = (version: string, title: string, date = "2027-01-01"): Release => ({
  version,
  date,
  features: [],
  changes: [{ title, text: "" }],
  fixes: [],
});
const sites = (league: Release[], ss: Release[] = [release("1.0.0", "Old", "2026-12-01")]) => [
  { key: "l", prefix: "v", releases: league, url: "/#releases" },
  { key: "s", prefix: "SS v", releases: ss, url: "/ss.html#releases" },
];
const sent = () => (deliver as jest.Mock).mock.calls.flatMap(([, notes]) => notes);

/** The same league with the next version of this code: a fresh store over the same saved data. */
const deployed = (store: ReturnType<typeof createMemoryStore>) => ({ ...store });

beforeEach(() => (deliver as jest.Mock).mockClear());

test("tells the commissioner once, and not again after a restart", async () => {
  const store = createMemoryStore();
  const list = sites([release("1.4.11", "The intro moves"), release("1.4.10", "Before", "2026-12-31")]);
  await releaseAlert(store, NOW, list);
  await releaseAlert(store, NOW, list);
  await releaseAlert(deployed(store), NOW, list);
  expect(sent()).toEqual([{ to: "Isaiah", title: "v1.4.11 is live 🚀", body: "• The intro moves", url: "/#releases" }]);
});

test("the first time, says nothing about an old release", async () => {
  await releaseAlert(createMemoryStore(), NOW, sites([release("1.4.10", "Before", "2026-12-31")]));
  expect(sent()).toEqual([]);
});

test("one note for both sites and every release since, and none for going back", async () => {
  const store = createMemoryStore();
  const old = [release("1.4.9", "Nine")];
  await releaseAlert(store, NOW, sites(old));
  (deliver as jest.Mock).mockClear();
  const next = sites([release("1.4.11", "Eleven"), release("1.4.10", "Ten"), ...old], [release("1.0.1", "Ten")]);
  await releaseAlert(deployed(store), NOW, next);
  expect(sent()).toEqual([
    { to: "Isaiah", title: "v1.4.11 and SS v1.0.1 are live 🚀", body: "• Eleven\n• Ten", url: "/#releases" },
  ]);
  await releaseAlert(deployed(store), NOW, sites(old));
  expect(sent()).toHaveLength(1);
});
