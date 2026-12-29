import { MANAGER_NAMES, type AuthResult, type AuthStore } from "./core";
import type { HttpResponse } from "./handler";

// Managers' own profile pictures, put up from Edit profile. The page shrinks a picture to a 256-pixel
// square JPEG before sending it, so each is a few dozen KB and fits in one DynamoDB item.
// GET /api/photos lists whose there are, by version; GET /api/photos/<manager>/<version>.jpg is the
// picture itself, which a browser can keep for good, since a new picture gets a new address.

/** A 256-pixel JPEG is far under this; it's the most a picture may be once decoded. */
export const MAX_PHOTO_BYTES = 200_000;

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });

export async function listPhotos(store: AuthStore): Promise<AuthResult> {
  return { status: 200, body: { photos: await store.getPhotos() } };
}

/** Saves the manager's picture, sent as a JPEG data URL. */
export async function savePhoto(store: AuthStore, manager: string, image: unknown, now = Date.now()): Promise<AuthResult> {
  const m = typeof image === "string" ? /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(image) : null;
  if (!m) return fail(400, "That picture couldn't be read. Try a JPEG or PNG.");
  const bytes = Buffer.from(m[1], "base64");
  // Every JPEG starts FF D8 FF.
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)
    return fail(400, "That picture couldn't be read. Try a JPEG or PNG.");
  if (bytes.length > MAX_PHOTO_BYTES) return fail(413, "That picture is too big.");
  // Never the same version twice, so a browser never shows an old picture at a new one's address.
  const version = Math.max(now, ((await store.getPhotos())[manager] ?? 0) + 1);
  await store.putPhoto(manager, { image: bytes.toString("base64"), version });
  return { status: 200, body: { photos: await store.getPhotos() } };
}

/** Takes the manager's picture down, back to the league's photo of them (or their team logo). */
export async function removePhoto(store: AuthStore, manager: string): Promise<AuthResult> {
  await store.putPhoto(manager, null);
  return { status: 200, body: { photos: await store.getPhotos() } };
}

/** The picture at /api/photos/<manager>/<version>.jpg, as the HTTP response; null if there's no such picture. */
export async function photoResponse(store: AuthStore, path: string): Promise<HttpResponse | null> {
  const m = /^\/api\/photos\/([^/]+)\/(\d+)\.jpg$/.exec(path);
  if (!m) return null;
  let manager: string;
  try {
    manager = decodeURIComponent(m[1]);
  } catch {
    return null;
  }
  if (!MANAGER_NAMES.includes(manager)) return null;
  const photo = await store.getPhoto(manager);
  if (!photo) return null;
  return {
    statusCode: 200,
    headers: {
      "content-type": "image/jpeg",
      // An older version's address shows the newest picture, but only briefly; the newest's is kept for good.
      "cache-control":
        String(photo.version) === m[2] ? "public, max-age=31536000, immutable" : "public, max-age=60",
    },
    isBase64Encoded: true,
    body: photo.image,
  };
}
