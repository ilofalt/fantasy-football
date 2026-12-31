import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// What a manager does in a real league, clicked through in the beta (npm run test:e2e:beta, which starts its own
// auth and dev servers on a throwaway league): set the lineup, drop, add, claim, propose, accept, counter and
// withdraw trades, open the bell, a player's card and the chat, and vote on the commissioner's poll. Each test
// checks the league itself (through the API) changed, not just the page.

const AUTH = "http://localhost:8790";
const ME = "Raymond";
const COMMISH = "Isaiah";

type Roster = { id: string; name: string; slot: string; team: string }[];
type Trade = { id: string; from: string; status: string; reason?: string; parties?: string[] };
type League = {
  teams: Record<string, { roster: Roster; faab: number }>;
  trades: Trade[];
  claims: { manager: string; bid: number; player: { id: string } }[];
};

async function api(cookie: string | null, path: string, body?: unknown) {
  const res = await fetch(`${AUTH}/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  const cookies = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return { ok: res.ok, json, cookie: cookies };
}

const cookies: Record<string, string> = {};
async function signIn(manager: string): Promise<string> {
  if (cookies[manager]) return cookies[manager];
  const creds = { email: `${manager.toLowerCase()}@e2e.test`, password: "e2e-password-123" };
  let r = await api(null, "auth/signup", { ...creds, manager });
  if (!r.ok) r = await api(null, "auth/login", creds);
  if (!r.ok) throw new Error(`Signing in ${manager} failed: ${JSON.stringify(r.json)}`);
  return (cookies[manager] = r.cookie);
}

const league = async (): Promise<League> => (await api(await signIn(COMMISH), "beta/state")).json.state as League;
const bench = (s: League, m: string) => s.teams[m].roster.filter((r) => r.slot === "BN");
const leg = (from: string, to: string, players: string[]) => ({ from, to, players, picks: [], faab: 0 });

/** The beta signed in as `manager`, at one of its pages. */
async function open(page: Page, manager: string, hash: string) {
  const cookie = await signIn(manager);
  // A fresh load, not just a new hash: the app reads who's signed in when it starts.
  await page.goto("about:blank");
  await page.context().clearCookies();
  await page.context().addCookies(
    cookie.split("; ").map((c) => {
      const i = c.indexOf("=");
      return { name: c.slice(0, i), value: c.slice(i + 1), domain: "localhost", path: "/" };
    }),
  );
  await page.addInitScript(() => {
    // The "Get the league app" card would cover the page.
    localStorage.setItem("ff-install-dismissed", "1");
  });
  page.on("dialog", (d) => d.accept());
  await page.goto(`/beta#${hash}`);
  await expect(page.getByRole("button", { name: /^Inbox/ }).first()).toBeVisible({ timeout: 60_000 });
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const commish = await signIn(COMMISH);
  const seed = JSON.parse(readFileSync("public/beta/seed.json", "utf8"));
  const init = await api(commish, "beta/init", { seed, confirmReset: true });
  expect(init.ok, JSON.stringify(init.json)).toBe(true);
  // Trades open whatever day this runs (the usual deadline is the Saturday after Thanksgiving).
  expect((await api(commish, "beta/settings", { tradeDeadline: "none" })).ok).toBe(true);
  for (const m of [ME, "Chris", "Matthew", COMMISH]) {
    const c = await signIn(m);
    // The release notes greet a new manager: count them as read.
    await api(c, "prefs", { releaseSeen: { league: 1e9, ss: 1e9 } });
    await api(commish, "beta/set-faab", { manager: m, faab: 100 });
  }
  // Empty IR spots, so a healthy player left in one doesn't block that manager's adds and claims.
  const s = await league();
  for (const m of [ME, "Chris", "Matthew", COMMISH])
    for (const r of s.teams[m].roster.filter((x) => x.slot === "IR"))
      await api(await signIn(m), "beta/drop", { playerId: r.id });
});

let dropped: { id: string; name: string };

test("drops a bench player from My Team", async ({ page }) => {
  const victim = bench(await league(), ME).at(-1)!;
  dropped = victim;
  await open(page, ME, "team");
  await page
    .locator("tr")
    .filter({ hasText: victim.name })
    .first()
    .getByRole("button", { name: /^drop$/i })
    .click();
  await expect.poll(async () => (await league()).teams[ME].roster.some((r) => r.id === victim.id)).toBe(false);
});

test("adds a free agent from Players", async ({ page }) => {
  const before = (await league()).teams[ME].roster.length;
  await open(page, ME, "players");
  await page.getByRole("button", { name: /^add$/i }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("joins your team right away");
  await dialog.getByRole("button", { name: "Add player" }).click();
  await expect.poll(async () => (await league()).teams[ME].roster.length).toBe(before + 1);
});

test("another manager puts in a waiver claim with a bid, dropping someone", async ({ page }) => {
  await open(page, "Chris", "waivers");
  await page
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name: dropped.name, exact: true }) })
    .getByRole("button", { name: /^claim$/i })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^FAAB bid/).fill("7");
  // A full roster: pick someone to drop (not one whose game has started).
  await dialog.getByRole("combobox").click();
  await page.locator('[role="option"]:not([aria-disabled="true"])').nth(1).click();
  await dialog.getByRole("button", { name: "Place claim" }).click();
  await expect
    .poll(async () => {
      const chris = await signIn("Chris");
      const s = (await api(chris, "beta/state")).json.state as League;
      return s.claims.some((c) => c.manager === "Chris" && c.bid === 7 && c.player.id === dropped.id);
    })
    .toBe(true);
});

let proposed: string;

test("proposes a trade", async ({ page }) => {
  await open(page, ME, "trades");
  await page.getByRole("button", { name: /propose trade/i }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Trade with").click();
  await page.getByRole("option", { name: "Matthew" }).click();
  // One of his own, then one of Matthew's (the box that's left says "Add a player or pick").
  for (let i = 0; i < 2; i++) {
    await dialog
      .getByLabel(/^Add a player or pick/)
      .first()
      .click();
    await page.getByRole("option").first().click();
    await page.keyboard.press("Escape");
  }
  await dialog.getByRole("textbox", { name: /Message/ }).fill("Let's deal.");
  await dialog.getByRole("button", { name: "Send offer" }).click();
  await expect.poll(async () => (await league()).trades.find((t) => t.from === ME)?.status).toBe("proposed");
  proposed = (await league()).trades.find((t) => t.from === ME)!.id;
});

test("accepts an offer", async ({ page }) => {
  const s = await league();
  const offer = await api(await signIn("Chris"), "beta/trade", {
    legs: [leg("Chris", ME, [bench(s, "Chris")[0].id]), leg(ME, "Chris", [bench(s, ME)[0].id])],
    note: "Fair's fair.",
  });
  expect(offer.ok, JSON.stringify(offer.json)).toBe(true);
  const id = (offer.json.state as League).trades[0].id;
  await open(page, ME, "trades");
  await page
    .locator(`#offer-${id}`)
    .getByRole("button", { name: /^accept$/i })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^accept$/i })
    .click();
  await expect.poll(async () => (await league()).trades.find((t) => t.id === id)?.status).toBe("review");
});

test("counters an offer, which shows as countered", async ({ page }) => {
  const s = await league();
  const offer = await api(await signIn("Matthew"), "beta/trade", {
    legs: [leg("Matthew", ME, [bench(s, "Matthew")[1].id]), leg(ME, "Matthew", [bench(s, ME)[1].id])],
  });
  expect(offer.ok, JSON.stringify(offer.json)).toBe(true);
  const id = (offer.json.state as League).trades[0].id;
  await open(page, ME, "trades");
  await page
    .locator(`#offer-${id}`)
    .getByRole("button", { name: /^counter$/i })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Counter-offer");
  await dialog.getByRole("button", { name: "Send offer" }).click();
  await expect.poll(async () => (await league()).trades.find((t) => t.id === id)?.status).toBe("rejected");
  await expect(page.locator(`#offer-${id}`)).toContainText("Countered");
});

test("withdraws his own offer", async ({ page }) => {
  await open(page, ME, "trades");
  await page
    .locator(`#offer-${proposed}`)
    .getByRole("button", { name: /^withdraw$/i })
    .click();
  await expect.poll(async () => (await league()).trades.find((t) => t.id === proposed)?.status).toBe("cancelled");
});

test("opens the bell and a player's card", async ({ page }) => {
  await open(page, ME, "team");
  await page
    .getByRole("button", { name: /^Inbox/ })
    .first()
    .click();
  await expect(page.getByText("Inbox", { exact: true }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  const name = (await league()).teams[ME].roster[0].name;
  await page.getByRole("button", { name }).first().click();
  await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
});

test("sends a chat message", async ({ page }) => {
  await open(page, ME, "chat");
  const box = page.getByRole("textbox", { name: "Message the league" });
  await box.fill("Hello from the browser test.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Hello from the browser test.")).toBeVisible();
  // Only the commissioner starts polls.
  await expect(page.getByRole("button", { name: "Start a poll" })).toHaveCount(0);
});

test("the commissioner starts a poll, and a manager votes on it", async ({ page }) => {
  await open(page, COMMISH, "chat");
  await page.getByRole("button", { name: "Start a poll" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Question").fill("Who wins it all?");
  await dialog.getByLabel("Choice 1").fill("Bills");
  await dialog.getByLabel("Choice 2").fill("Ravens");
  await dialog.getByRole("button", { name: "Post poll" }).click();
  await expect(page.getByText("📊 Who wins it all?")).toBeVisible();

  await open(page, ME, "chat");
  await page.getByRole("button", { name: /^Ravens: 0 votes/ }).click();
  await expect(page.getByRole("button", { name: /^Ravens: 1 vote, your vote/ })).toBeVisible();
  const chat = (await api(await signIn(ME), "beta/chat")).json.messages as {
    poll?: { votes: Record<string, number> };
  }[];
  expect(chat.find((m) => m.poll)?.poll?.votes).toEqual({ [ME]: 1 });
});

test("starts a bench player", async ({ page }) => {
  await open(page, ME, "team");
  // A bench player whose game hasn't started, so his slot can still change.
  let moved: { id: string; name: string } | undefined;
  for (const r of bench(await league(), ME)) {
    const pick = page.getByRole("combobox", { name: `Slot for ${r.name}` });
    if (!(await pick.isEnabled())) continue;
    await pick.click();
    const to = page.locator('[role="option"]:not([aria-disabled="true"])').filter({ hasNotText: /^(Bench|IR)/ });
    if ((await to.count()) === 0) {
      await page.keyboard.press("Escape");
      continue;
    }
    await to.first().click();
    moved = r;
    break;
  }
  expect(moved, "nobody on the bench can start").toBeDefined();
  await page.getByRole("button", { name: "Save lineup" }).click();
  await expect.poll(async () => (await league()).teams[ME].roster.find((r) => r.id === moved!.id)?.slot).not.toBe("BN");
});
