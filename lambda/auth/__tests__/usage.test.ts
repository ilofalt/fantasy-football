/** @jest-environment node */
import { COMMISSIONER } from "../../../src/content/managers";
import type { UsageReport } from "../../../src/lib/usage/types";
import { route } from "../handler";
import { createMemoryStore } from "../memory";
import { dayOf } from "../usage";

type Store = ReturnType<typeof createMemoryStore>;

const call = (store: Store, method: string, path: string, body?: unknown, cookie?: string) =>
  route(store, {
    rawPath: path,
    headers: { "content-type": "application/json" },
    cookies: cookie ? [cookie] : undefined,
    body: body === undefined ? undefined : JSON.stringify(body),
    requestContext: { http: { method } },
  });

async function signUp(store: Store, manager: string) {
  const res = await call(store, "POST", "/api/auth/signup", {
    email: `${manager}@example.com`,
    password: "pw12",
    manager,
  });
  return res.cookies![0].split(";")[0];
}

const report = async (store: Store, cookie: string) =>
  JSON.parse((await call(store, "GET", "/api/usage", undefined, cookie)).body) as UsageReport;

describe("usage", () => {
  it("counts visits and minutes per manager and site, all time and today, for the commissioner only", async () => {
    const store = createMemoryStore();
    const isaiah = await signUp(store, COMMISSIONER);
    const andrew = await signUp(store, "Andrew");

    await call(store, "POST", "/api/usage", { site: "main", visit: true }, andrew);
    await call(store, "POST", "/api/usage", { site: "main", minute: true }, andrew);
    await call(store, "POST", "/api/usage", { site: "main", minute: true }, andrew);
    await call(store, "POST", "/api/usage", { site: "beta", visit: true }, andrew);
    // Not logged in: counted on the league site, ignored on the beta.
    await call(store, "POST", "/api/usage", { site: "main", visit: true });
    await call(store, "POST", "/api/usage", { site: "beta", visit: true });
    // An earlier day.
    await store.addUsage("Andrew", "main", "2026-12-01", 3, 10, 1);

    expect((await call(store, "GET", "/api/usage", undefined, andrew)).statusCode).toBe(403);
    expect((await call(store, "GET", "/api/usage")).statusCode).toBe(401);
    expect((await call(store, "POST", "/api/usage", { site: "elsewhere", visit: true })).statusCode).toBe(400);

    const r = await report(store, isaiah);
    expect(r.today).toBe(dayOf(Date.now()));
    expect(r.since).toBe("2026-12-01");
    expect(r.main.find((x) => x.manager === "Andrew")).toMatchObject({
      visits: 4,
      minutes: 12,
      todayVisits: 1,
      todayMinutes: 2,
      days: 2,
    });
    expect(r.main.find((x) => x.manager === "")).toMatchObject({ visits: 1, todayVisits: 1 });
    expect(r.beta).toEqual([expect.objectContaining({ manager: "Andrew", visits: 1, minutes: 0 })]);
    expect(r.accounts.find((a) => a.manager === "Andrew")).toMatchObject({ hasAccount: true, loggedIn: 1 });
    expect(r.accounts.find((a) => a.manager === "Andrew")!.lastLogin).toBeGreaterThan(Date.now() - 60_000);
    expect(r.accounts.find((a) => a.manager === "Noah")).toMatchObject({
      hasAccount: false,
      lastLogin: null,
      loggedIn: 0,
    });
  });
});
