/** @jest-environment node */
import { MANAGER_NAMES } from "../core";
import { route } from "../handler";
import { createMemoryStore } from "../memory";
import { MAX_PHOTO_BYTES } from "../photos";

// Edit profile's server side: changing your password, and your profile picture.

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

const manager = MANAGER_NAMES[0];
const account = { email: "a@example.com", password: "pw12", manager };

async function signedUp() {
  const store = createMemoryStore();
  const cookie = cookieOf(await route(store, post("/api/auth/signup", account)))!;
  return { store, cookie };
}

/** A tiny JPEG's first bytes, as a data URL. */
const jpeg = (extra = 10) =>
  `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(extra)]).toString("base64")}`;

describe("changing your password", () => {
  it("needs the current password, then logs out everywhere else and keeps you logged in here", async () => {
    const { store, cookie } = await signedUp();
    const other = cookieOf(await route(store, post("/api/auth/login", account)))!;

    const wrong = await route(store, post("/api/auth/password", { current: "nope", password: "newpw" }, cookie));
    expect(wrong.statusCode).toBe(403);
    const short = await route(store, post("/api/auth/password", { current: "pw12", password: "ab" }, cookie));
    expect(short.statusCode).toBe(400);

    const ok = await route(store, post("/api/auth/password", { current: "pw12", password: "newpw" }, cookie));
    expect(ok.statusCode).toBe(200);
    const fresh = cookieOf(ok)!;
    expect(JSON.parse((await route(store, get("/api/auth/me", fresh))).body).user.manager).toBe(manager);
    expect(JSON.parse((await route(store, get("/api/auth/me", other))).body).user).toBeNull();

    expect((await route(store, post("/api/auth/login", account))).statusCode).toBe(401);
    expect((await route(store, post("/api/auth/login", { ...account, password: "newpw" }))).statusCode).toBe(200);
    expect((await store.getActions("ACCOUNT", manager)).map((e) => e.text)).toContain(
      "Changed the password in Edit profile",
    );
  });

  it("is for logged-in managers", async () => {
    const store = createMemoryStore();
    const res = await route(store, post("/api/auth/password", { current: "x", password: "yyyy" }));
    expect(res.statusCode).toBe(401);
  });
});

describe("profile pictures", () => {
  it("puts one up for everyone to see, at an address that changes with each new picture", async () => {
    const { store, cookie } = await signedUp();
    expect(JSON.parse((await route(store, get("/api/photos"))).body).photos).toEqual({});

    const saved = await route(store, post("/api/photos", { image: jpeg() }, cookie));
    expect(saved.statusCode).toBe(200);
    const v1 = JSON.parse(saved.body).photos[manager];
    expect(v1).toBeGreaterThan(0);
    // Not logged in: anyone can see the list and the picture.
    expect(JSON.parse((await route(store, get("/api/photos"))).body).photos).toEqual({ [manager]: v1 });

    const pic = await route(store, get(`/api/photos/${encodeURIComponent(manager)}/${v1}.jpg`));
    expect(pic.statusCode).toBe(200);
    expect(pic.headers["content-type"]).toBe("image/jpeg");
    expect(pic.headers["cache-control"]).toContain("immutable");
    expect(pic.isBase64Encoded).toBe(true);
    expect(`data:image/jpeg;base64,${pic.body}`).toBe(jpeg());

    const again = await route(store, post("/api/photos", { image: jpeg(20) }, cookie));
    const v2 = JSON.parse(again.body).photos[manager];
    expect(v2).toBeGreaterThan(v1);
    // The old address shows the new picture, but isn't kept for good.
    const old = await route(store, get(`/api/photos/${encodeURIComponent(manager)}/${v1}.jpg`));
    expect(old.headers["cache-control"]).not.toContain("immutable");
  });

  it("takes it down", async () => {
    const { store, cookie } = await signedUp();
    const v = JSON.parse((await route(store, post("/api/photos", { image: jpeg() }, cookie))).body).photos[manager];
    const removed = await route(store, post("/api/photos/remove", {}, cookie));
    expect(JSON.parse(removed.body).photos).toEqual({});
    expect((await route(store, get(`/api/photos/${encodeURIComponent(manager)}/${v}.jpg`))).statusCode).toBe(404);
    expect((await store.getActions("ACCOUNT", manager)).map((e) => e.text)).toEqual(
      expect.arrayContaining(["Put up a new profile picture", "Took down the profile picture"]),
    );
  });

  it("takes only a JPEG of a sensible size, from a logged-in manager", async () => {
    const { store, cookie } = await signedUp();
    expect((await route(store, post("/api/photos", { image: jpeg() }))).statusCode).toBe(401);
    const png = `data:image/png;base64,${Buffer.from("not a jpeg").toString("base64")}`;
    expect((await route(store, post("/api/photos", { image: png }, cookie))).statusCode).toBe(400);
    const fake = `data:image/jpeg;base64,${Buffer.from("not a jpeg").toString("base64")}`;
    expect((await route(store, post("/api/photos", { image: fake }, cookie))).statusCode).toBe(400);
    expect((await route(store, post("/api/photos", { image: jpeg(MAX_PHOTO_BYTES) }, cookie))).statusCode).toBe(413);
  });

  it("has no picture at an address for someone who isn't a manager", async () => {
    const store = createMemoryStore();
    expect((await route(store, get("/api/photos/Nobody/1.jpg"))).statusCode).toBe(404);
    expect((await route(store, get("/api/photos/%E0%A4%A/1.jpg"))).statusCode).toBe(404);
  });
});
