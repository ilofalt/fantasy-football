import { expect, test } from "@playwright/test";

// The beta tries out a new look on its own (src/preview). The league site and Second Season keep the original.
test("only the beta has the new look", async ({ page }) => {
  const green = async (path: string) => {
    await page.goto(path);
    return page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--mui-palette-success-main").trim(),
    );
  };
  const league = await green("/");
  expect(await green("/ss.html")).toBe(league);
  expect(await green("/beta.html")).not.toBe(league);
});
