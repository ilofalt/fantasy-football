/** @jest-environment node */
import { COMMISSIONER } from "../../../src/content/managers";
import type { SuperlativesState } from "../../../src/lib/superlatives/types";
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

const state = (res: { body: string }): SuperlativesState => JSON.parse(res.body);
const get = (store: Store, cookie: string) => call(store, "GET", "/api/superlatives", undefined, cookie);
const vote = (store: Store, cookie: string, award: string, pick: string | null) =>
  call(store, "POST", "/api/superlatives/vote", { award, pick }, cookie);

async function setup() {
  const store = createMemoryStore();
  return {
    store,
    isaiah: await signUp(store, COMMISSIONER),
    andrew: await signUp(store, "Andrew"),
    noah: await signUp(store, "Noah"),
  };
}

describe("superlatives", () => {
  it("requires login", async () => {
    const { store } = await setup();
    expect((await call(store, "GET", "/api/superlatives")).statusCode).toBe(401);
    expect((await call(store, "POST", "/api/superlatives/vote", { award: "villain", pick: "Noah" })).statusCode).toBe(
      401,
    );
  });

  it("records one changeable vote per award and keeps tallies from managers until revealed", async () => {
    const { store, isaiah, andrew, noah } = await setup();
    await vote(store, andrew, "villain", "Isaiah");
    await vote(store, andrew, "villain", "Noah"); // changed mind
    await vote(store, noah, "villain", "Andrew");
    await vote(store, isaiah, "villain", "Noah");

    const forAndrew = state(await get(store, andrew));
    expect(forAndrew.myPicks).toEqual({ villain: "Noah" });
    expect(forAndrew.voted).toEqual(["Andrew", COMMISSIONER, "Noah"].sort());
    expect(forAndrew.tallies).toBeUndefined();

    expect(state(await get(store, isaiah)).tallies).toEqual({ villain: { Noah: 2, Andrew: 1 } });

    expect((await call(store, "POST", "/api/superlatives/reveal", { revealed: true }, andrew)).statusCode).toBe(403);
    expect((await call(store, "POST", "/api/superlatives/reveal", { revealed: true }, isaiah)).statusCode).toBe(200);
    expect(state(await get(store, andrew)).tallies).toEqual({ villain: { Noah: 2, Andrew: 1 } });
    expect((await vote(store, andrew, "villain", "Isaiah")).statusCode).toBe(409);
  });

  it("clears a vote", async () => {
    const { store, andrew } = await setup();
    await vote(store, andrew, "villain", "Noah");
    expect(state(await vote(store, andrew, "villain", null)).myPicks).toEqual({});
  });

  it("rejects self-votes, unknown awards, and unknown managers", async () => {
    const { store, andrew } = await setup();
    expect((await vote(store, andrew, "villain", "Andrew")).statusCode).toBe(400);
    expect((await vote(store, andrew, "nope", "Noah")).statusCode).toBe(400);
    expect((await vote(store, andrew, "villain", "Somebody")).statusCode).toBe(400);
  });

  it("votes on trades for the fleece award, but not your own trade", async () => {
    const { store, andrew, noah } = await setup();
    expect((await vote(store, noah, "fleece", "ray-nicholas-oct-2")).statusCode).toBe(200);
    expect((await vote(store, noah, "fleece", "Andrew")).statusCode).toBe(400);
    const own = await vote(store, andrew, "fleece", "andrew-nicholas-oct-6");
    expect(own.statusCode).toBe(400);
    expect(JSON.parse(own.body).error).toBe("You can't vote for your own trade.");
  });

  it("votes on waiver flops for the worst pickup award, but not your own", async () => {
    const { store, andrew, isaiah } = await setup();
    expect((await vote(store, andrew, "worst-pickup", "daniel-woody-marks")).statusCode).toBe(200);
    expect((await vote(store, isaiah, "worst-pickup", "isaiah-jaylen-wright")).statusCode).toBe(400);
    expect((await vote(store, andrew, "worst-pickup", "Noah")).statusCode).toBe(400);
  });
});
