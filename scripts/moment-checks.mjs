// The moments' animations in a real browser, logged in (beta-shots.mjs runs these for `npm run beta:shots --
// moments`): a notification's link plays what it should where it should, an incoming notification does too, and
// a trade's stays new in the bell. Each check is a PASS or FAIL line; the pictures go to test-results/beta-shots.

import { readFileSync } from "node:fs";

const MANAGERS = [
  "Matthew",
  "Ethan",
  "Andrew",
  "Nicholas",
  "Isaiah",
  "Raymond",
  "Noah",
  "Zachary",
  "Daniel",
  "lanny",
  "Chris",
  "Jonathan",
];

/** Who `me` played in a week, from the site's own matchups file. */
function opponentIn(week, me) {
  const file = JSON.parse(readFileSync(`src/content/matchups/week-${week}.json`, "utf8"));
  const game = file.matchups.find((g) => g.teams.some((t) => t.manager === me));
  return game?.teams.find((t) => t.manager !== me)?.manager ?? null;
}

const slug = (a, b) => `${a}-vs-${b}`.toLowerCase();

/** The open matchup window's two managers, left then right. */
async function namesInDialog(page) {
  return page.evaluate((all) => {
    const d = document.querySelector("[role=dialog]");
    if (!d) return [];
    const seen = [];
    for (const el of d.querySelectorAll("*")) {
      const t = el.childElementCount === 0 ? el.textContent.trim() : "";
      if (all.includes(t) && !seen.includes(t)) seen.push(t);
      if (seen.length === 2) break;
    }
    return seen;
  }, MANAGERS);
}

/**
 * Where the takeovers are: each one's moment and which half of the starters it covers ("left"/"right", by its
 * middle against the dialog's).
 */
async function takeovers(page) {
  return page.evaluate(() => {
    const d = document.querySelector("[role=dialog] .MuiDialog-paper") ?? document.body;
    const mid = d.getBoundingClientRect().left + d.getBoundingClientRect().width / 2;
    return [...document.querySelectorAll("[data-takeover]")].map((el) => {
      const r = el.getBoundingClientRect();
      return { moment: el.getAttribute("data-takeover"), side: r.left + r.width / 2 < mid ? "left" : "right" };
    });
  });
}

/** What a notification coming in does: the service worker hands the page its sound, link and title. */
const pushArrives = (page, note) =>
  page.evaluate((data) => {
    navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "ff-sound", ...data } }));
  }, note);

export async function momentChecks({ page, device, WEB, AS, results, shots, OUT }) {
  const check = (ok, what) => results.push({ ok, what: `moments · ${device}: ${what}` });
  const shot = async (name) => {
    const path = `${OUT}/moment-${name}-${device}.png`;
    await page.screenshot({ path });
    shots.push(path);
  };
  const open = async (url) => {
    await page.goto(`${WEB}${url}`, { timeout: 180_000 });
    await page.locator("header").first().waitFor({ timeout: 120_000 });
  };
  const waitTakeover = (moment) =>
    page
      .locator(`[data-takeover=${moment}]`)
      .first()
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);

  // This week's opponent, from the league (the front page only opens your game while it's being played).
  await open("/");
  const pair = await page.evaluate(async (as) => {
    const r = await fetch("/api/beta/state", { credentials: "same-origin" });
    const { state } = await r.json();
    return state?.matchups?.[String(state.week)]?.find((p) => p.includes(as)) ?? null;
  }, AS);
  const me = AS;
  const opp = pair?.find((m) => m !== AS);
  check(!!opp, `${AS}'s game this week (${me} vs ${opp})`);
  const others = MANAGERS.filter((m) => m !== me && m !== opp).slice(0, 2);

  // 1. Tapping "clinched": it takes over his starters, on his side only, and the link drops its ?fx=.
  await open(`/?fx=clinched#matchups/${slug(me, opp)}`);
  let seen = await waitTakeover("clinched");
  const names = await namesInDialog(page);
  check(names[0] === me && names[1] === opp, `clinched link: opened his game (${names.join(" vs ")})`);
  await page.waitForTimeout(600);
  let where = await takeovers(page);
  check(
    seen && where.length === 1 && where[0].side === "left",
    `clinched link: over his starters only (${JSON.stringify(where)})`,
  );
  check(!page.url().includes("fx="), `clinched link: ?fx= taken off the address (${page.url().replace(WEB, "")})`);
  await shot("clinched");
  // It clears itself.
  await page.waitForTimeout(4500);
  check((await takeovers(page)).length === 0, "clinched link: gone after a few seconds");
  // A reload doesn't play it again.
  await page.reload();
  await page.getByRole("dialog").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);
  check((await takeovers(page)).length === 0, "clinched link: a reload doesn't play it again");

  // 2. His team on the right: "it's over" goes over the right half.
  await open(`/?fx=dead#matchups/${slug(opp, me)}`);
  seen = await waitTakeover("dead");
  await page.waitForTimeout(600);
  where = await takeovers(page);
  check(
    seen && where.length === 1 && where[0].side === "right",
    `it's-over link with him on the right: right half only (${JSON.stringify(where)})`,
  );
  await shot("dead");

  // 3. Someone else's game: nothing over anyone's starters.
  await open(`/?fx=clinched#matchups/${slug(others[0], others[1])}`);
  await page.getByRole("dialog").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(3000);
  check((await takeovers(page)).length === 0, `a link to ${others[0]} vs ${others[1]}: no takeover on their starters`);

  // 4. The week's top score: its link names the week; that week's game opens and it plays there.
  const w = 15;
  const opp15 = opponentIn(w, me);
  await open(`/?fx=high#matchups/${slug(me, opp15)}/w${w}`);
  seen = await waitTakeover("high");
  await page.waitForTimeout(600);
  where = await takeovers(page);
  const title = await page
    .locator("#matchup-title")
    .textContent()
    .catch(() => "");
  check(/15/.test(title ?? ""), `top-score link: Week ${w}'s game opened ("${(title ?? "").trim()}")`);
  check(
    seen && where.length === 1 && where[0].side === "left",
    `top-score link: over his starters only (${JSON.stringify(where)})`,
  );
  await shot("high");

  // 5. A note coming in while his game is open: over his starters. While another page is up: nothing.
  await open(`/#matchups/${slug(me, opp)}`);
  await page.getByRole("dialog").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  await pushArrives(page, { sound: "low", url: `/#matchups/${slug(me, opp)}`, title: "You lost to them" });
  seen = await waitTakeover("low");
  where = await takeovers(page);
  check(
    seen && where.length === 1 && where[0].side === "left",
    `a lowest-score note coming in on his game: over his starters (${JSON.stringify(where)})`,
  );
  await shot("low-incoming");
  await page.waitForTimeout(4500);
  await open(`/#matchups/${slug(others[0], others[1])}`);
  await page.getByRole("dialog").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  await pushArrives(page, { sound: "clinched", url: `/#matchups/${slug(me, opp)}`, title: "You've clinched it" });
  await page.waitForTimeout(1500);
  check(
    (await takeovers(page)).length === 0,
    "a clinched note coming in while someone else's game is open: nothing on their starters",
  );

  // 6. A trade or waiver note coming in, on any page: the breaking-news bar with its title.
  await pushArrives(page, { sound: "veto", url: "/beta#trades", title: "The commissioner vetoed your trade" });
  const bar = page.locator("[data-fx=veto]");
  seen = await bar
    .waitFor({ timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  const barText = seen ? await bar.textContent() : "";
  check(
    seen && /VETOED/.test(barText) && /vetoed your trade/.test(barText),
    `a veto note coming in: the news bar ("${barText}")`,
  );
  await page.waitForTimeout(500);
  await shot("veto-bar");
  // A touchdown's note doesn't get a page animation (its row has its banner).
  await page.waitForTimeout(5000);
  await pushArrives(page, {
    sound: "touchdown",
    url: `/#matchups/${slug(me, opp)}/td/x%7CPHI/1/6`,
    title: "Touchdown!",
  });
  await page.waitForTimeout(1200);
  check((await page.locator("[data-fx]").count()) === 0, "a touchdown note coming in: no page animation");

  // 7. The beta's trades: a trade accepted fills the screen, and the note's trade is there underneath, new
  // in the bell.
  await open("/beta");
  const trade = await page.evaluate(async (me) => {
    const r = await fetch("/api/beta/state", { credentials: "same-origin" });
    const { state } = await r.json();
    return state?.trades?.find((t) => (t.parties ?? [t.from, t.to]).includes(me))?.id ?? null;
  }, me);
  check(!!trade, `a trade of ${me}'s in the beta to link to (${trade})`);
  if (trade) {
    await open(`/beta?fx=tradeAccepted#trades/offer-${trade}`);
    const full = page.locator("[data-fx=tradeAccepted]");
    seen = await full
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    const bellLabel = () =>
      page
        .getByRole("button", { name: /^Inbox/ })
        .first()
        .getAttribute("aria-label");
    const during = await bellLabel();
    check(
      seen && /IT'S A DEAL/.test((await full.textContent().catch(() => "")) ?? ""),
      "trade-accepted link: the full screen",
    );
    await page.waitForTimeout(800);
    await shot("trade-accepted");
    await page.waitForTimeout(5000);
    const card = await page.evaluate((id) => {
      const el = document.getElementById(`offer-${id}`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), inView: r.top < window.innerHeight && r.bottom > 0 };
    }, trade);
    check(!!card?.inView, `trade-accepted link: its trade on screen underneath (${JSON.stringify(card)})`);
    const bell = await bellLabel();
    check(
      /new/.test(bell ?? "") && bell === during,
      `the animation doesn't mark the bell read ("${during}" → "${bell}")`,
    );
    await shot("trade-under");
    // The bell's item opens that trade.
    await page
      .getByRole("button", { name: /^Inbox/ })
      .first()
      .click();
    const item = page.locator(`[id^="inbox-trade:${trade}:"] .MuiButtonBase-root`).first();
    const hasItem = await item
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    check(hasItem, "the bell lists the trade");
    if (hasItem) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await item.click();
      await page.waitForTimeout(1500);
      const after = await page.evaluate((id) => {
        const el = document.getElementById(`offer-${id}`);
        const r = el?.getBoundingClientRect();
        return { hash: location.hash, inView: !!r && r.top < window.innerHeight && r.bottom > 0 };
      }, trade);
      check(
        after.hash === `#trades/offer-${trade}` && after.inView,
        `the bell's item opens the trade (${JSON.stringify(after)})`,
      );
    }
    // A trade offer's link: the news bar.
    await open(`/beta?fx=trade#trades/offer-${trade}`);
    seen = await page
      .locator("[data-fx=trade]")
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    check(seen, "trade-offer link: the news bar");
    await page.waitForTimeout(600);
    await shot("trade-bar");
  }
}
