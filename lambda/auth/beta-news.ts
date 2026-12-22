import type { AuthResult } from "./core";

// Player injuries and news for the beta, from ESPN's public (unofficial) NFL
// data, fetched by the Lambda and cached for a few minutes so a dozen managers
// don't each hit ESPN. If ESPN is down or changes shape, the page just shows
// no tags and "no news".

const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const FANTASY = "https://site.api.espn.com/apis/fantasy/v2/games/ffl/news/players";
const TTL_MS = 10 * 60 * 1000;
/** Injury designations change through the week and matter for lineups, so they're rechecked sooner. */
const INJURY_TTL_MS = 2 * 60 * 1000;

const cache = new Map<string, { at: number; value: unknown }>();

export async function cached<T>(key: string, load: () => Promise<T>, ttl = TTL_MS): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 300) cache.delete(cache.keys().next().value!);
  return value;
}

const good = new Map<string, { at: number; value: unknown }>();
/** How soon to ask again after a failure. */
const RETRY_MS = 60 * 1000;
/** ESPN can also just hang: past this the last good answer is used, inside the Lambda's 10 seconds. */
const PATIENCE_MS = 7_000;

/**
 * Like `cached`, for anything with points or stats in it: when a reload fails, the last good answer
 * stands and it tries again a minute later. Throws only if there has never been a good one.
 */
export async function lastGood<T>(key: string, load: () => Promise<T>, ttl = TTL_MS): Promise<T> {
  const hit = good.get(key);
  // Read again, so it's the last to go when the cache is full.
  if (hit) {
    good.delete(key);
    good.set(key, hit);
  }
  if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const tooSlow = new Promise<never>(
      (_, reject) => (timer = setTimeout(() => reject(new Error("Took too long")), PATIENCE_MS)),
    );
    const value = await Promise.race([load(), tooSlow]);
    good.set(key, { at: Date.now(), value });
    if (good.size > 600) good.delete(good.keys().next().value!);
    return value;
  } catch (err) {
    if (!hit) throw err;
    console.error(`Using the last good ${key}:`, err);
    hit.at = Date.now() - ttl + RETRY_MS;
    return hit.value as T;
  } finally {
    clearTimeout(timer);
  }
}

// ESPN's JSON has no published schema, so its shape is read loosely.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = Record<string, any>;

export async function getJson(url: string): Promise<Loose> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return (await res.json()) as Loose;
}

/** Same name matching as the live scoring: case, accents, punctuation and Jr./III don't matter. */
export const nameKey = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’-]/g, "")
    .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

export interface Injury {
  /** e.g. "Questionable", "Out", "Injured Reserve". */
  status: string;
  /** e.g. "Hamstring". */
  detail: string;
  comment: string;
}

/** The league-wide injury report, keyed by player name. Throws if ESPN can't be reached. */
export function loadInjuries(): Promise<Record<string, Injury>> {
  return cached(
    "injuries",
    async () => {
      const data = await getJson(`${SITE}/injuries`);
      const out: Record<string, Injury> = {};
      for (const team of data.injuries ?? []) {
        for (const i of team.injuries ?? []) {
          const name = i.athlete?.displayName ?? i.athlete?.fullName;
          if (!name || !i.status) continue;
          out[nameKey(name)] = {
            status: String(i.status),
            detail: String(i.details?.type ?? i.type?.description ?? i.details?.detail ?? ""),
            comment: String(i.shortComment ?? "").slice(0, 300),
          };
        }
      }
      return out;
    },
    INJURY_TTL_MS,
  );
}

export async function getInjuries(): Promise<AuthResult> {
  try {
    return { status: 200, body: { injuries: await loadInjuries() } };
  } catch {
    return { status: 200, body: { injuries: {}, unavailable: true } };
  }
}

export interface NewsItem {
  headline: string;
  body: string;
  published: string;
  link: string | null;
}

const plain = (s: unknown) =>
  String(s ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

/**
 * Whether a news item belongs in a player's news: his Rotowire blurbs only (injury reports, practice
 * participation, game recaps), like Yahoo's and Sleeper's player news. ESPN also tags a player on
 * every ESPN story and video that mentions him (rankings, pickups, "most common player on playoff
 * teams"); those aren't news about him, so they're left out.
 */
export const aboutPlayer = (item: Loose): boolean => item.type === "Rotowire";

/** Recent news for one player, by his ESPN id: his injury, practice and game blurbs (see aboutPlayer). */
export async function getPlayerNews(espnId: string): Promise<AuthResult> {
  if (!/^\d{1,10}$/.test(espnId)) return { status: 400, body: { error: "Unknown player." } };
  try {
    const news = await cached(`news:${espnId}`, async () => {
      const data = await getJson(`${FANTASY}?playerId=${espnId}`);
      const feed: Loose[] = data.feed ?? data.articles ?? data.news ?? [];
      return feed
        .filter(aboutPlayer)
        .slice(0, 8)
        .map((i): NewsItem => ({
          headline: plain(i.headline ?? i.title).slice(0, 200),
          body: plain(i.story ?? i.description ?? i.summary).slice(0, 1200),
          published: String(i.published ?? i.lastModified ?? ""),
          link: i.links?.web?.href ?? null,
        }));
    });
    return { status: 200, body: { news } };
  } catch {
    return { status: 200, body: { news: [], unavailable: true } };
  }
}
