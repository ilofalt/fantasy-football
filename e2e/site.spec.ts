import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

test("opens on this week's matchups for a visitor", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Fantasy Football/);
  await expect(page.getByRole("heading", { level: 2, name: "Matchups" })).toBeVisible();
});

test("a link to a matchup opens both lineups", async ({ page }) => {
  await page.goto("/#matchups/isaiah-vs-daniel");
  await expect(page.getByRole("dialog").getByText("Starters")).toBeVisible();
});

test("links back to the main site", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "isaiahofalt.com" })).toHaveAttribute("href", "https://isaiahofalt.com");
});

test("picking a dark colorway actually changes the rendered background color", async ({ page }) => {
  await page.goto("/");
  const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.getByRole("button", { name: "Colors" }).click();
  await page.getByRole("menuitemradio", { name: /^Night game/ }).click();

  await expect(async () => {
    const after = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(after).not.toBe(before);
  }).toPass();
});

test("News tab shows league stories and is linkable", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "News", exact: true }).first().click();
  await expect(page).toHaveURL(/#news$/);

  await page.goto("/#news");
  await expect(page.getByRole("heading", { level: 2, name: "News" })).toBeVisible();
});

test("Track Trades tab shows the trade leaderboard and every trade", async ({ page }) => {
  await page.goto("/#tradetracker");
  await expect(page.getByRole("heading", { level: 2, name: "Track Trades" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Trade leaderboard" })).toBeVisible();
  await expect(page.getByText("Bijan Robinson", { exact: true })).toBeVisible();
});

test("Waiver Wire tab shows the best pickups and worst drops", async ({ page }) => {
  await page.goto("/#waiverwire");
  await expect(page.getByRole("heading", { level: 2, name: "Waiver Wire" })).toBeVisible();
  await expect(page.getByRole("list", { name: /Best pickups of Week/ })).toBeVisible();
  await expect(page.getByRole("list", { name: "Best pickups of the season" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Worst drops of the season" })).toBeVisible();
});

test("the old Playoffs and Toilet Bowl links open the brackets", async ({ page }) => {
  await page.goto("/#toiletbowl");
  await expect(page.getByRole("region", { name: "Playoff bracket" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Toilet Bowl bracket" })).toBeVisible();
});

test("Rivalries tab compares any two managers and links to the pair", async ({ page }) => {
  await page.goto("/#rivalries/chris-vs-lanny");
  const card = page.getByRole("region", { name: "Head to head" });
  await expect(card).toBeInViewport();
  await expect(card.getByText("11 meetings")).toBeVisible();
  await page.getByRole("button", { name: /^Daniel vs\. Ethan: / }).click();
  await expect(page).toHaveURL(/#rivalries\/daniel-vs-ethan$/);
  await expect(page.getByRole("link", { name: "Copy link to Daniel vs. Ethan" })).toBeVisible();
});

test("Managers tab opens a manager's page and links to rivalries", async ({ page }) => {
  await page.goto("/#managers");
  await page.getByRole("button", { name: "Open Isaiah's page" }).click();
  await expect(page).toHaveURL(/#managers\/isaiah$/);
  await expect(page.getByRole("heading", { level: 2, name: "Isaiah" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Isaiah" }).first()).toBeVisible();
  await page.getByRole("link", { name: /Jonathan/ }).click();
  await expect(page.getByRole("link", { name: "Copy link to Isaiah vs. Jonathan" })).toBeVisible();
});

test("Weekly Report tab shows Sleeper-style awards", async ({ page }) => {
  await page.goto("/#report");
  await expect(page.getByRole("heading", { level: 2, name: "Weekly Report" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Best Manager/ })).toBeVisible();
  await expect(page.getByRole("table", { name: "Lineup efficiency" })).toBeVisible();
});

test("deep links open the right tab and scroll to the item", async ({ page }) => {
  // This week's preview, whichever week that is (the first one in src/content/news.ts).
  const preview = /id: "(week-\d+-preview)"/.exec(readFileSync("src/content/news.ts", "utf8"))![1];
  await page.goto(`/#news/${preview}`);
  const story = page.locator(`#${preview}`);
  await expect(story).toBeInViewport();

  await page.goto("/#trades/ray-lanny-oct-14");
  await expect(page.locator("#ray-lanny-oct-14")).toBeInViewport();
});

test("the link button puts a specific item's link in the address bar", async ({ page }) => {
  await page.goto("/#report");
  await page.getByRole("link", { name: "Copy link to Worst Manager" }).click();
  await expect(page).toHaveURL(/#report\/worst-manager$/);
  await expect(page.locator("#worst-manager")).toBeInViewport();
});
