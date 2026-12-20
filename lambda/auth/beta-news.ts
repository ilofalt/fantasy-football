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
  return cached("injuries", async () => {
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
  }, INJURY_TTL_MS);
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

const ATHLETE = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/athletes";

/**
 * Whether a news item is about this player. ESPN tags a player on every article that mentions him
 * anywhere, so his feed mixes his own Rotowire blurbs with ESPN stories about someone else ("Jaxon
 * Smith-Njigba is the most common player on fantasy playoff teams" in Matthew Golden's news, for one
 * passing mention). Rotowire blurbs are always about him; any other story counts only if its headline
 * names him: his full name, or his last name when the story itself uses his full name (so "Smith
 * flop" is Geno Smith's news only if the story is about Geno Smith).
 */
export function aboutPlayer(item: Loose, name: string): boolean {
  if (item.type === "Rotowire") return true;
  const full = nameKey(name);
  if (!full) return false;
  // As a whole word, possessive or not ("Golden's" reads "goldens" once the apostrophe is gone).
  const word = (w: string) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?\\b`);
  const headline = nameKey(plain(item.headline ?? item.title));
  if (word(full).test(headline)) return true;
  const story = nameKey(plain(item.story ?? item.description ?? ""));
  return word(full.split(" ").at(-1)!).test(headline) && word(full).test(story);
}

/** A player's name by his ESPN id, to sort out which stories are about him. Empty if ESPN didn't say. */
const playerName = (espnId: string) =>
  cached(`name:${espnId}`, async () => String((await getJson(`${ATHLETE}/${espnId}`)).athlete?.displayName ?? ""), 24 * 60 * 60 * 1000).catch(() => "");

/** Recent news for one player, by his ESPN id: only items about him (see aboutPlayer). */
export async function getPlayerNews(espnId: string): Promise<AuthResult> {
  if (!/^\d{1,10}$/.test(espnId)) return { status: 400, body: { error: "Unknown player." } };
  try {
    const news = await cached(`news:${espnId}`, async () => {
      const [data, name] = await Promise.all([getJson(`${FANTASY}?playerId=${espnId}`), playerName(espnId)]);
      const feed: Loose[] = data.feed ?? data.articles ?? data.news ?? [];
      // Without his name, only the Rotowire blurbs are sure to be about him.
      return feed
        .filter((i) => aboutPlayer(i, name))
        .slice(0, 8)
        .map(
          (i): NewsItem => ({
            headline: plain(i.headline ?? i.title).slice(0, 200),
            body: plain(i.story ?? i.description ?? i.summary).slice(0, 1200),
            published: String(i.published ?? i.lastModified ?? ""),
            link: i.links?.web?.href ?? null,
          }),
        );
    });
    return { status: 200, body: { news } };
  } catch {
    return { status: 200, body: { news: [], unavailable: true } };
  }
}
