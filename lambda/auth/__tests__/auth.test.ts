/** @jest-environment node */
import { COMMISSIONER } from "../../../src/content/managers";
import { MANAGER_NAMES, SESSION_SECONDS } from "../core";
import { COOKIE_NAME, route } from "../handler";
import { createMemoryStore as memoryStore } from "../memory";

const post = (path: string, body: unknown, cookie?: string) => ({
  rawPath: path,
  headers: { "content-type": "application/json" },
  cookies: cookie ? [cookie] : undefined,
  body: JSON.stringify(body),
  requestContext: { http: { method: "POST" } },
});
const get = (path: string, cookie?: string) => ({
  rawPath: path,
  cookies: cookie ? [cookie] : undefined,
  requestContext: { http: { method: "GET" } },
});
const cookieOf = (res: { cookies?: string[] }) => res.cookies?.[0].split(";")[0];

const account = { email: "Ethan@Example.com", password: "pw12", manager: MANAGER_NAMES[0] };

describe("auth", () => {
  it("signs up, remembers the session, and identifies the manager", async () => {
    const store = memoryStore();
    const res = await route(store, post("/api/auth/signup", account));
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).user).toEqual({ email: "ethan@example.com", manager: account.manager });

    const setCookie = res.cookies![0];
    expect(setCookie).toContain(`${COOKIE_NAME}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Secure");
    expect(setCookie).toContain(`Max-Age=${SESSION_SECONDS}`);

    const who = await route(store, get("/api/auth/me", cookieOf(res)));
    expect(JSON.parse(who.body).user.manager).toBe(account.manager);
  });

  it("is logged out without a valid cookie", async () => {
    const store = memoryStore();
    expect(JSON.parse((await route(store, get("/api/auth/me"))).body).user).toBeNull();
    const bogus = await route(store, get("/api/auth/me", `${COOKIE_NAME}=nope`));
    expect(JSON.parse(bogus.body).user).toBeNull();
  });

  it("logs in with a case-insensitive email and rejects a wrong password", async () => {
    const store = memoryStore();
    await route(store, post("/api/auth/signup", account));
    const ok = await route(store, post("/api/auth/login", { email: " ETHAN@example.com ", password: "pw12" }));
    expect(ok.statusCode).toBe(200);
    const bad = await route(store, post("/api/auth/login", { email: account.email, password: "wrong" }));
    expect(bad.statusCode).toBe(401);
    const unknown = await route(store, post("/api/auth/login", { email: "x@y.co", password: "pw12" }));
    expect(unknown.statusCode).toBe(401);
    expect(unknown.body).toBe(bad.body);
  });

  it("allows one account per email and per manager", async () => {
    const store = memoryStore();
    await route(store, post("/api/auth/signup", account));
    const sameEmail = await route(store, post("/api/auth/signup", { ...account, manager: MANAGER_NAMES[1] }));
    expect(sameEmail.statusCode).toBe(409);
    const sameManager = await route(store, post("/api/auth/signup", { ...account, email: "other@example.com" }));
    expect(sameManager.statusCode).toBe(409);
    expect(JSON.parse(sameManager.body).error).toContain(account.manager);
  });

  it("caps accounts at 12, one per manager", async () => {
    const store = memoryStore();
    expect(MANAGER_NAMES).toHaveLength(12);
    for (const [i, manager] of MANAGER_NAMES.entries()) {
      const res = await route(
        store,
        post("/api/auth/signup", { email: `m${i}@example.com`, password: "pw12", manager }),
      );
      expect(res.statusCode).toBe(200);
    }
    for (const manager of [...MANAGER_NAMES, "Thirteenth"]) {
      const res = await route(
        store,
        post("/api/auth/signup", { email: "extra@example.com", password: "pw12", manager }),
      );
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    }
  });

  it("validates sign-up fields", async () => {
    const store = memoryStore();
    for (const bad of [
      { ...account, email: "not-an-email" },
      { ...account, password: "abc" },
      { ...account, manager: "Nobody" },
    ]) {
      expect((await route(store, post("/api/auth/signup", bad))).statusCode).toBe(400);
    }
  });

  it("logs out by deleting the session and clearing the cookie", async () => {
    const store = memoryStore();
    const signedIn = await route(store, post("/api/auth/signup", account));
    const cookie = cookieOf(signedIn);
    const out = await route(store, post("/api/auth/logout", {}, cookie));
    expect(out.cookies![0]).toContain("Max-Age=0");
    expect(JSON.parse((await route(store, get("/api/auth/me", cookie))).body).user).toBeNull();
  });

  it("rejects non-JSON posts and unknown routes", async () => {
    const store = memoryStore();
    const form = { ...post("/api/auth/login", {}), headers: { "content-type": "text/plain" } };
    expect((await route(store, form)).statusCode).toBe(415);
    expect((await route(store, get("/api/auth/nope"))).statusCode).toBe(404);
  });

  describe("password reset links", () => {
    const commish = { email: "commish@example.com", password: "boss1", manager: COMMISSIONER };
    const forgetful = {
      email: "forgot@example.com",
      password: "old1",
      manager: MANAGER_NAMES.find((m) => m !== COMMISSIONER)!,
    };
    async function setUp() {
      const store = memoryStore();
      const boss = cookieOf(await route(store, post("/api/auth/signup", commish)));
      const theirs = cookieOf(await route(store, post("/api/auth/signup", forgetful)));
      return { store, boss, theirs };
    }

    it("lets the commissioner make a one-time link that sets a new password and logs out the old sessions", async () => {
      const { store, boss, theirs } = await setUp();
      const made = await route(store, post("/api/auth/reset-link", { manager: forgetful.manager }, boss));
      expect(made.statusCode).toBe(200);
      const token = new URLSearchParams(JSON.parse(made.body).path.split("?")[1]).get("reset")!;

      expect(JSON.parse((await route(store, post("/api/auth/reset/check", { token }))).body).manager).toBe(
        forgetful.manager,
      );
      expect((await route(store, post("/api/auth/reset", { token, password: "ab" }))).statusCode).toBe(400);
      const reset = await route(store, post("/api/auth/reset", { token, password: "new123" }));
      expect(reset.statusCode).toBe(200);
      expect(JSON.parse(reset.body).user.manager).toBe(forgetful.manager);
      expect(JSON.parse((await route(store, get("/api/auth/me", cookieOf(reset)))).body).user.manager).toBe(
        forgetful.manager,
      );

      // The old session is gone, the old password doesn't work, the new one does, and the link is used up.
      expect(JSON.parse((await route(store, get("/api/auth/me", theirs))).body).user).toBeNull();
      expect(
        (await route(store, post("/api/auth/login", { email: forgetful.email, password: "old1" }))).statusCode,
      ).toBe(401);
      expect(
        (await route(store, post("/api/auth/login", { email: forgetful.email, password: "new123" }))).statusCode,
      ).toBe(200);
      expect((await route(store, post("/api/auth/reset", { token, password: "again1" }))).statusCode).toBe(410);
      // The commissioner stays logged in.
      expect(JSON.parse((await route(store, get("/api/auth/me", boss))).body).user.manager).toBe(COMMISSIONER);
    });

    it("is the commissioner's alone, for managers with an account, and links expire", async () => {
      const { store, boss, theirs } = await setUp();
      expect((await route(store, post("/api/auth/reset-link", { manager: COMMISSIONER }, theirs))).statusCode).toBe(
        403,
      );
      expect((await route(store, post("/api/auth/reset-link", { manager: forgetful.manager }))).statusCode).toBe(401);
      const nobody = MANAGER_NAMES.find((m) => m !== COMMISSIONER && m !== forgetful.manager)!;
      expect((await route(store, post("/api/auth/reset-link", { manager: nobody }, boss))).statusCode).toBe(404);
      expect((await route(store, post("/api/auth/reset/check", { token: "made-up" }))).statusCode).toBe(410);

      const made = JSON.parse(
        (await route(store, post("/api/auth/reset-link", { manager: forgetful.manager }, boss))).body,
      );
      const token = new URLSearchParams(made.path.split("?")[1]).get("reset")!;
      jest.spyOn(Date, "now").mockReturnValue(made.expiresAt * 1000 + 1000);
      expect((await route(store, post("/api/auth/reset", { token, password: "new123" }))).statusCode).toBe(410);
      jest.restoreAllMocks();
    });
  });
});
