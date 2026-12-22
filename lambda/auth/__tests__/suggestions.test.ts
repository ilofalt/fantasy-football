/** @jest-environment node */
import { COMMISSIONER } from "../../../src/content/managers";
import type { Suggestion } from "../../../src/lib/suggestions/types";
import { route } from "../handler";
import { createMemoryStore } from "../memory";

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

const list = (res: { body: string }): Suggestion[] => JSON.parse(res.body).suggestions;

async function setup() {
  const store = createMemoryStore();
  return { store, isaiah: await signUp(store, COMMISSIONER), andrew: await signUp(store, "Andrew") };
}

describe("suggestion box", () => {
  it("requires login", async () => {
    const { store } = await setup();
    expect((await call(store, "POST", "/api/suggestions", { text: "hi" })).statusCode).toBe(401);
    expect((await call(store, "GET", "/api/suggestions")).statusCode).toBe(401);
  });

  it("stores suggestions with who sent them, readable only by the commissioner", async () => {
    const { store, isaiah, andrew } = await setup();
    expect((await call(store, "POST", "/api/suggestions", { text: "  More trades  " }, andrew)).statusCode).toBe(200);
    expect((await call(store, "POST", "/api/suggestions", { text: "Fire the commish" }, isaiah)).statusCode).toBe(200);

    const denied = await call(store, "GET", "/api/suggestions", undefined, andrew);
    expect(denied.statusCode).toBe(403);
    expect(denied.body).not.toContain("trades");

    const items = list(await call(store, "GET", "/api/suggestions", undefined, isaiah));
    expect(items.map((s) => [s.text, s.from]).sort()).toEqual([
      ["Fire the commish", COMMISSIONER],
      ["More trades", "Andrew"],
    ]);
  });

  it("rejects empty or overlong suggestions", async () => {
    const { store, andrew } = await setup();
    expect((await call(store, "POST", "/api/suggestions", { text: "   " }, andrew)).statusCode).toBe(400);
    expect((await call(store, "POST", "/api/suggestions", { text: "x".repeat(2001) }, andrew)).statusCode).toBe(400);
  });

  it("lets only the commissioner delete", async () => {
    const { store, isaiah, andrew } = await setup();
    await call(store, "POST", "/api/suggestions", { text: "Idea" }, andrew);
    const [s] = list(await call(store, "GET", "/api/suggestions", undefined, isaiah));
    expect((await call(store, "POST", `/api/suggestions/${s.id}/delete`, {}, andrew)).statusCode).toBe(403);
    expect(list(await call(store, "POST", `/api/suggestions/${s.id}/delete`, {}, isaiah))).toEqual([]);
  });
});
