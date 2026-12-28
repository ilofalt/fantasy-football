/** @jest-environment node */
import { leagueReleases, secondReleases } from "../../../src/content/releaseNotes";
import { noteKey } from "../../../src/lib/releaseReactions";
import { route } from "../handler";
import { createMemoryStore } from "../memory";

// Reactions to release notes: one per manager per note, the league site and the beta sharing theirs, Second
// Season keeping its own.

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

const firstNote = (list: typeof leagueReleases) =>
  noteKey(list[0], [...list[0].features, ...list[0].changes, ...list[0].fixes][0]);
const LEAGUE = firstNote(leagueReleases);
const SS = firstNote(secondReleases);
const reactionsOf = (res: { body: string }) => JSON.parse(res.body).reactions;

async function setup() {
  const store = createMemoryStore();
  return { store, isaiah: await signUp(store, "Isaiah"), daniel: await signUp(store, "Daniel") };
}

describe("release-note reactions", () => {
  it("needs a login", async () => {
    const { store } = await setup();
    expect((await call(store, "GET", "/api/beta/releases/reactions")).statusCode).toBe(401);
    expect((await call(store, "POST", "/api/beta/releases/react", { note: LEAGUE, reaction: "fire" })).statusCode).toBe(
      401,
    );
  });

  it("keeps one per manager per note: the same again takes it back, another swaps it", async () => {
    const { store, isaiah, daniel } = await setup();
    const react = (cookie: string, reaction: string) =>
      call(store, "POST", "/api/beta/releases/react", { note: LEAGUE, reaction }, cookie);
    expect(reactionsOf(await react(isaiah, "fire"))).toEqual({ [LEAGUE]: { Isaiah: "fire" } });
    expect(reactionsOf(await react(daniel, "clown"))).toEqual({ [LEAGUE]: { Isaiah: "fire", Daniel: "clown" } });
    expect(reactionsOf(await react(isaiah, "laugh"))).toEqual({ [LEAGUE]: { Isaiah: "laugh", Daniel: "clown" } });
    expect(reactionsOf(await react(daniel, "clown"))).toEqual({ [LEAGUE]: { Isaiah: "laugh" } });
    // Everyone sees them.
    const seen = await call(store, "GET", "/api/beta/releases/reactions", undefined, daniel);
    expect(reactionsOf(seen)).toEqual({ [LEAGUE]: { Isaiah: "laugh" } });
  });

  it("keeps Second Season's apart from the league site's", async () => {
    const { store, isaiah } = await setup();
    await call(store, "POST", "/api/ss/releases/react", { note: SS, reaction: "skull" }, isaiah);
    expect(reactionsOf(await call(store, "GET", "/api/ss/releases/reactions", undefined, isaiah))).toEqual({
      [SS]: { Isaiah: "skull" },
    });
    expect(reactionsOf(await call(store, "GET", "/api/beta/releases/reactions", undefined, isaiah))).toEqual({});
  });

  it("turns down a note that isn't on that site's list, or a reaction that isn't one", async () => {
    const { store, isaiah } = await setup();
    const post = (path: string, body: unknown) => call(store, "POST", path, body, isaiah);
    expect((await post("/api/beta/releases/react", { note: "9.9.9/Nope", reaction: "fire" })).statusCode).toBe(400);
    expect((await post("/api/beta/releases/react", { note: LEAGUE, reaction: "heart" })).statusCode).toBe(400);
    // A Second Season-only note, on the league site's list.
    const v120 = secondReleases.find((r) => r.version === "1.2.0")!;
    const ssOnly = noteKey(
      v120,
      v120.features.find((n) => n.title === "Trade accepted")!,
    );
    expect((await post("/api/beta/releases/react", { note: ssOnly, reaction: "fire" })).statusCode).toBe(400);
    expect(reactionsOf(await call(store, "GET", "/api/beta/releases/reactions", undefined, isaiah))).toEqual({});
  });
});
