import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  TransactWriteCommand,
  type TransactWriteCommandInput,
  UpdateCommand,
  type UpdateCommandInput,
} from "@aws-sdk/lib-dynamodb";
import type { Bet } from "../../src/lib/bets/types";
import type { ActionEntry } from "../../src/lib/beta/actions";
import type { ChatMessage } from "../../src/lib/beta/chat";
import type { BetaState } from "../../src/lib/beta/types";
import type { Results } from "../../src/lib/season/auto";
import { seasonOf } from "../../src/lib/season/config";
import { PREF_KEYS, type Prefs } from "../../src/lib/prefs/types";
import type { Suggestion } from "../../src/lib/suggestions/types";
import type { Picks } from "../../src/lib/superlatives/types";
import type { ActionLog } from "./actions";
import type { AuthStore, PushState, Session, StoredChat, UsageDay, User } from "./core";
import type { SavedClip } from "./highlights";
import type { WeatherFile } from "../../src/lib/beta/weather";
import { SOCKETS, socketStore } from "./sockets";

/** The season the action log began, and how many of a manager's entries a season keeps in the app (S3 has them all). */
const ACTIONS_SINCE = 2026;
const MAX_ACTIONS = 3000;
/** A league's gzipped state past this many bytes logs a warning: DynamoDB refuses an item over 400 KB. */
export const STATE_WARN_BYTES = 300_000;

const newKey = (log: ActionLog) => `ACTIONS#${log}#NEW`;
const actionPage = (log: ActionLog, manager: string, season: number) => `ACTIONS#${log}#${season}#${manager}`;

/** A stored bet item back to a Bet (drops the key). */
function toBet(item: Record<string, unknown>): Bet {
  const bet = { ...item };
  delete bet.pk;
  return bet as unknown as Bet;
}

const toSuggestion = (item: Record<string, unknown>): Suggestion => ({
  id: item.id as string,
  text: item.text as string,
  from: item.from as string,
  createdAt: item.createdAt as number,
});

// One table, string key `pk`:
//   USER#<email>      the account
//   MANAGER#<name>    claims a manager so two accounts can't share one
//   SESSION#<hash>    a login session; `ttl` lets DynamoDB expire it
//   BET#<id>          a side bet (a handful per week, so listing is a small scan)
//   SUGGESTION#<id>   a suggestion-box entry (also few enough to scan)
//   BALLOT#<manager>  a manager's superlative votes, `picks` = award id → manager
//   CONFIG#superlatives  `revealed`: whether everyone can see the results
//   RELEASES#REACTIONS#<league|ss>  reactions to release notes: `by_<manager>` = note → reaction, one attribute each
//   BETA#STATE        the Yahoo-replacement beta's league state (gzipped JSON in `stateGz`, or plain JSON in `state` from
//                     before that, without its box scores) and a `version`
//                     for safe saves; `boxRevs` = week → fingerprint of that week's box scores item
//   BETA#BOXES#<week> one finished week's box scores (JSON in `boxes`, and its `rev`), apart so the state stays small
//   LEAGUE#RESULTS   finished weeks' scores for the league site (JSON in `results`)
//   HIGHLIGHTS#<season>  the NFL's YouTube clips by player, for the beta's player card (JSON in `clips`)
//   PUSH#STATE        notification keys and subscriptions (JSON in `push`)
//   BETA#CHAT         the league chat (JSON list in `messages`, newest last, capped) and a `version`; `archive` = season →
//                     { pages, count } of the messages that moved out to:
//   BETA#CHAT#ARCHIVE#<season>#<page>  older messages, one season's, oldest first (JSON in `messages`)
//   SS#STATE, SS#BOXES#<week>, SS#CHAT, SS#CHAT#ARCHIVE#...  the same for Second Season (/ss.html)
//   PREFS#<manager>   settings that follow a manager between devices: one attribute per key in src/lib/prefs/types.ts
//   RESET#<hash>      a one-time password reset link (email, manager, `ttl`)
//   USAGE#<day>#<site>#<manager>  page loads (`visits`) and minutes in view (`minutes`) that day ("" manager = not logged in)
//   ACTIONS#<log>#NEW  action log entries not sealed yet (JSON strings in `entries`); <log> is BETA, SS, BETS or ACCOUNT
//   ACTIONS#<log>#<season>#<manager>  his action log (gzipped JSON in `entries`) and a `version`
//   BETA#SOCKETS      open pages: `sockets` = connection id → {manager ("" if not logged in), at}; `seen` = fingerprints
//                     last sent (sockets.ts reads it for the scoreboard Lambda too)
export function createDynamoStore(
  table: string,
  client = DynamoDBDocumentClient.from(new DynamoDBClient({})),
): AuthStore {
  const sockets = socketStore(table, client);
  async function scan(prefix: string) {
    const items: Record<string, unknown>[] = [];
    let key: Record<string, unknown> | undefined;
    do {
      const page = await client.send(
        new ScanCommand({
          TableName: table,
          FilterExpression: "begins_with(pk, :p)",
          ExpressionAttributeValues: { ":p": prefix },
          ExclusiveStartKey: key,
        }),
      );
      items.push(...(page.Items ?? []));
      key = page.LastEvaluatedKey;
    } while (key);
    return items;
  }

  // What this Lambda last read, kept between requests (see getLeague and getChat below).
  /** Box scores this Lambda has read or saved: `<prefix>#<week>` → its fingerprint and JSON. */
  const boxCache = new Map<string, { rev: string; json: string }>();
  /** The version and fingerprints of the state each league last had here, so a save knows what changed. */
  const lastRead = new Map<string, { version: number; revs: Record<string, string> }>();
  const fingerprint = (json: string) => createHash("sha256").update(json).digest("base64url").slice(0, 16);
  type ArchiveIndex = Record<string, { pages: number; count: number }>;
  /** The archive index this Lambda last read for each chat, with the chat's version then. */
  const chatRead = new Map<string, { version: number; archive: ArchiveIndex }>();

  return {
    async createUser(user) {
      try {
        await client.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Put: {
                  TableName: table,
                  Item: { pk: `USER#${user.email}`, ...user },
                  ConditionExpression: "attribute_not_exists(pk)",
                },
              },
              {
                Put: {
                  TableName: table,
                  Item: { pk: `MANAGER#${user.manager}`, email: user.email },
                  ConditionExpression: "attribute_not_exists(pk)",
                },
              },
            ],
          }),
        );
        return "ok";
      } catch (err) {
        const reasons = (err as { CancellationReasons?: { Code?: string }[] }).CancellationReasons;
        if (reasons?.[0]?.Code === "ConditionalCheckFailed") return "email-taken";
        if (reasons?.[1]?.Code === "ConditionalCheckFailed") return "manager-taken";
        throw err;
      }
    },

    async emailOf(manager) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `MANAGER#${manager}` } }));
      return typeof Item?.email === "string" ? Item.email : null;
    },

    async getUser(email) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `USER#${email}` } }));
      return Item ? ({ email: Item.email, manager: Item.manager, passwordHash: Item.passwordHash } as User) : null;
    },

    async putSession(tokenHash, session) {
      await client.send(
        new PutCommand({
          TableName: table,
          Item: { pk: `SESSION#${tokenHash}`, ...session, ttl: session.expiresAt },
        }),
      );
    },

    async getSession(tokenHash) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `SESSION#${tokenHash}` } }));
      return Item ? ({ email: Item.email, manager: Item.manager, expiresAt: Item.expiresAt } as Session) : null;
    },

    async deleteSession(tokenHash) {
      await client.send(new DeleteCommand({ TableName: table, Key: { pk: `SESSION#${tokenHash}` } }));
    },

    async listBets() {
      return (await scan("BET#")).map(toBet);
    },

    async getBet(id) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `BET#${id}` } }));
      return Item ? toBet(Item) : null;
    },

    async createBet(bet, actions = []) {
      await commit([{ Put: { TableName: table, Item: { pk: `BET#${bet.id}`, ...bet } } }], "BETS", actions);
    },

    async updateBet(id, from, patch, expectAmount, actions = []) {
      const keys = Object.keys(patch);
      return commit(
        [
          {
            Update: {
              TableName: table,
              Key: { pk: `BET#${id}` },
              UpdateExpression: `SET ${keys.map((k, i) => `#k${i} = :v${i}`).join(", ")}`,
              ConditionExpression:
                expectAmount === undefined ? "#status = :from" : "#status = :from AND #amount = :expected",
              ExpressionAttributeNames: {
                "#status": "status",
                ...(expectAmount === undefined ? {} : { "#amount": "amount" }),
                ...Object.fromEntries(keys.map((k, i) => [`#k${i}`, k])),
              },
              ExpressionAttributeValues: {
                ":from": from,
                ...(expectAmount === undefined ? {} : { ":expected": expectAmount }),
                ...Object.fromEntries(keys.map((k, i) => [`:v${i}`, (patch as Record<string, unknown>)[k]])),
              },
            },
          },
        ],
        "BETS",
        actions,
      );
    },

    async listSuggestions() {
      return (await scan("SUGGESTION#")).map(toSuggestion);
    },

    async createSuggestion(suggestion) {
      await client.send(
        new PutCommand({ TableName: table, Item: { pk: `SUGGESTION#${suggestion.id}`, ...suggestion } }),
      );
    },

    async deleteSuggestion(id) {
      await client.send(new DeleteCommand({ TableName: table, Key: { pk: `SUGGESTION#${id}` } }));
    },

    async listBallots() {
      return (await scan("BALLOT#")).map((item) => ({
        manager: item.manager as string,
        picks: (item.picks ?? {}) as Picks,
      }));
    },

    async getBallot(manager) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `BALLOT#${manager}` } }));
      return Item ? ((Item.picks ?? {}) as Picks) : null;
    },

    async putBallot(manager, picks) {
      await client.send(new PutCommand({ TableName: table, Item: { pk: `BALLOT#${manager}`, manager, picks } }));
    },

    async getSuperlativesRevealed() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "CONFIG#superlatives" } }));
      return Item?.revealed === true;
    },

    async setSuperlativesRevealed(revealed) {
      await client.send(new PutCommand({ TableName: table, Item: { pk: "CONFIG#superlatives", revealed } }));
    },

    async getReleaseReactions(site) {
      const { Item } = await client.send(
        new GetCommand({ TableName: table, Key: { pk: `RELEASES#REACTIONS#${site}` } }),
      );
      const out: Record<string, Record<string, string>> = {};
      for (const [k, v] of Object.entries(Item ?? {}))
        if (k.startsWith("by_") && v && typeof v === "object") out[k.slice(3)] = v as Record<string, string>;
      return out;
    },

    async putReleaseReactions(site, manager, notes) {
      // His own attribute only, so someone else's reaction saved at the same moment stays.
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: `RELEASES#REACTIONS#${site}` },
          UpdateExpression: "SET #m = :n",
          ExpressionAttributeNames: { "#m": `by_${manager}` },
          ExpressionAttributeValues: { ":n": notes },
        }),
      );
    },

    getBeta: () => getLeague("BETA"),
    putBeta: (state, expectedVersion, actions) => putLeague("BETA", state, expectedVersion, actions),
    getSecond: () => getLeague("SS"),
    putSecond: (state, expectedVersion, actions) => putLeague("SS", state, expectedVersion, actions),

    async addActions(log, entries) {
      if (entries.length) await commit([], log, entries);
    },
    async getActions(log, manager) {
      // The new ones first: if they're filed in between, they're in both, not in neither.
      const fresh = (await newActions(log)).filter((e) => e.manager === manager);
      const seasons = [];
      for (let y = ACTIONS_SINCE; y <= seasonOf(Date.now()); y++) seasons.push(y);
      const filed = (await Promise.all(seasons.map((y) => getActionPage(log, manager, y)))).flatMap((p) => p.entries);
      const have = new Set(filed.map((e) => e.id));
      return [...filed, ...fresh.filter((e) => !have.has(e.id))];
    },
    newActions,
    async fileActions(log, sealed) {
      const pages = new Map<string, { manager: string; season: number; entries: ActionEntry[] }>();
      for (const e of sealed) {
        const season = seasonOf(e.at);
        const key = `${e.manager}#${season}`;
        if (!pages.has(key)) pages.set(key, { manager: e.manager, season, entries: [] });
        pages.get(key)!.entries.push(e);
      }
      const puts = await Promise.all(
        [...pages.values()].map(async ({ manager, season, entries }) => {
          const was = await getActionPage(log, manager, season);
          return {
            Put: {
              TableName: table,
              Item: {
                pk: actionPage(log, manager, season),
                version: was.version + 1,
                entries: gzipSync(JSON.stringify([...was.entries, ...entries].slice(-MAX_ACTIONS))).toString("base64"),
              },
              ConditionExpression: was.version === 0 ? "attribute_not_exists(pk)" : "version = :v",
              ...(was.version === 0 ? {} : { ExpressionAttributeValues: { ":v": was.version } }),
            },
          };
        }),
      );
      // Off the new list in the same transaction, and only if they're still the first on it.
      // If one of these isn't so anymore, nothing moves and the next minute tries again.
      await commit(
        [
          ...puts,
          {
            Update: {
              TableName: table,
              Key: { pk: newKey(log) },
              UpdateExpression: `REMOVE ${sealed.map((_, i) => `entries[${i}]`).join(", ")}`,
              ConditionExpression: "entries[0] = :first",
              ExpressionAttributeValues: { ":first": JSON.stringify(sealed[0]) },
            },
          },
        ],
        log,
        [],
      );
    },

    async getResults() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "LEAGUE#RESULTS" } }));
      return Item ? (JSON.parse(Item.results as string) as Results) : {};
    },

    async putResults(results) {
      await client.send(
        new PutCommand({ TableName: table, Item: { pk: "LEAGUE#RESULTS", results: JSON.stringify(results) } }),
      );
    },

    async getHighlights(season) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `HIGHLIGHTS#${season}` } }));
      return Item ? (JSON.parse(Item.clips as string) as SavedClip[]) : null;
    },

    async putHighlights(season, clips) {
      await client.send(
        new PutCommand({ TableName: table, Item: { pk: `HIGHLIGHTS#${season}`, clips: JSON.stringify(clips) } }),
      );
    },

    async getWeather() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "WEATHER" } }));
      return Item ? (JSON.parse(Item.weather as string) as WeatherFile) : null;
    },

    async putWeather(weather) {
      await client.send(
        new PutCommand({ TableName: table, Item: { pk: "WEATHER", weather: JSON.stringify(weather) } }),
      );
    },

    async getPush() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "PUSH#STATE" } }));
      return Item ? (JSON.parse(Item.push as string) as PushState) : { subs: {} };
    },

    async putPush(push) {
      await client.send(new PutCommand({ TableName: table, Item: { pk: "PUSH#STATE", push: JSON.stringify(push) } }));
    },

    getChat: () => getChat("BETA#CHAT"),
    putChat: (messages, expectedVersion, archive) => putChat("BETA#CHAT", messages, expectedVersion, archive),
    getChatArchive: (season) => getChatArchive("BETA#CHAT", season),
    getSecondChat: () => getChat("SS#CHAT"),
    putSecondChat: (messages, expectedVersion, archive) => putChat("SS#CHAT", messages, expectedVersion, archive),
    getSecondChatArchive: (season) => getChatArchive("SS#CHAT", season),

    async addSocket({ id, manager, at }) {
      await ensureSockets();
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: SOCKETS,
          UpdateExpression: "SET sockets.#id = :v",
          ExpressionAttributeNames: { "#id": id },
          ExpressionAttributeValues: { ":v": { manager, at } },
        }),
      );
    },

    removeSocket: sockets.removeSocket,
    getSockets: sockets.getSockets,

    async addUsage(manager, site, day, visits, minutes, at) {
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: `USAGE#${day}#${site}#${manager}` },
          UpdateExpression: "ADD visits :v, minutes :m SET manager = :who, site = :site, #day = :day, lastAt = :at",
          ExpressionAttributeNames: { "#day": "day" },
          ExpressionAttributeValues: {
            ":v": visits,
            ":m": minutes,
            ":who": manager,
            ":site": site,
            ":day": day,
            ":at": at,
          },
        }),
      );
    },

    async listUsage() {
      return (await scan("USAGE#")).map((i): UsageDay => ({
        manager: i.manager as string,
        site: i.site as UsageDay["site"],
        day: i.day as string,
        visits: Number(i.visits ?? 0),
        minutes: Number(i.minutes ?? 0),
        lastAt: Number(i.lastAt ?? 0),
      }));
    },

    async listAccounts() {
      return (await scan("USER#")).map((i) => ({ email: i.email as string, manager: i.manager as string }));
    },

    async listSessions() {
      return (await scan("SESSION#")).map((i): Session => ({
        email: i.email as string,
        manager: i.manager as string,
        expiresAt: Number(i.expiresAt),
      }));
    },

    async deleteSessionsFor(email) {
      const mine = (await scan("SESSION#")).filter((i) => i.email === email);
      for (const i of mine) await client.send(new DeleteCommand({ TableName: table, Key: { pk: i.pk as string } }));
    },

    async setPassword(email, passwordHash) {
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: `USER#${email}` },
          UpdateExpression: "SET passwordHash = :h",
          ConditionExpression: "attribute_exists(pk)",
          ExpressionAttributeValues: { ":h": passwordHash },
        }),
      );
    },

    async putReset(tokenHash, reset) {
      await client.send(
        new PutCommand({ TableName: table, Item: { pk: `RESET#${tokenHash}`, ...reset, ttl: reset.expiresAt } }),
      );
    },

    async getReset(tokenHash) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `RESET#${tokenHash}` } }));
      return Item
        ? { email: Item.email as string, manager: Item.manager as string, expiresAt: Number(Item.expiresAt) }
        : null;
    },

    async deleteReset(tokenHash) {
      await client.send(new DeleteCommand({ TableName: table, Key: { pk: `RESET#${tokenHash}` } }));
    },

    // Each picture has an item of its own (PHOTO#manager); PHOTOS lists their versions, one attribute
    // per manager, so the page can ask for everyone's in one small read.
    async getPhotos() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "PHOTOS" } }));
      const versions: Record<string, number> = {};
      for (const [k, v] of Object.entries(Item ?? {})) if (k !== "pk") versions[k] = Number(v);
      return versions;
    },

    async getPhoto(manager) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `PHOTO#${manager}` } }));
      return Item ? { image: Item.image as string, version: Number(Item.version) } : null;
    },

    async putPhoto(manager, photo) {
      const key = { pk: `PHOTO#${manager}` };
      const list = { TableName: table, Key: { pk: "PHOTOS" }, ExpressionAttributeNames: { "#m": manager } };
      await client.send(
        new TransactWriteCommand({
          TransactItems: photo
            ? [
                { Put: { TableName: table, Item: { ...key, ...photo } } },
                {
                  Update: {
                    ...list,
                    UpdateExpression: "SET #m = :v",
                    ExpressionAttributeValues: { ":v": photo.version },
                  },
                },
              ]
            : [{ Delete: { TableName: table, Key: key } }, { Update: { ...list, UpdateExpression: "REMOVE #m" } }],
        }),
      );
    },

    async getPrefs(manager) {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: `PREFS#${manager}` } }));
      const prefs: Prefs = {};
      for (const k of PREF_KEYS)
        if (typeof Item?.[k] === "string") (prefs as Record<string, unknown>)[k] = JSON.parse(Item[k] as string);
      return prefs;
    },

    async putPrefs(manager, patch) {
      const keys = PREF_KEYS.filter((k) => patch[k] !== undefined);
      if (!keys.length) return;
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: `PREFS#${manager}` },
          UpdateExpression: `SET ${keys.map((_, i) => `#k${i} = :v${i}`).join(", ")}`,
          ExpressionAttributeNames: Object.fromEntries(keys.map((k, i) => [`#k${i}`, k])),
          ExpressionAttributeValues: Object.fromEntries(keys.map((k, i) => [`:v${i}`, JSON.stringify(patch[k])])),
        }),
      );
    },

    async setSeen(key, value) {
      await ensureSockets();
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: SOCKETS,
          UpdateExpression: "SET seen.#k = :v",
          ExpressionAttributeNames: { "#k": key },
          ExpressionAttributeValues: { ":v": value },
        }),
      );
    },
  };

  // --- League state (the beta's and Second Season's) -------------------------------------------------
  // A season of box scores is about 17 KB a week, so they'd take a whole league state past DynamoDB's
  // 400 KB item limit. Each finished week's box scores get an item of their own; the state item lists
  // their fingerprints, so a read loads only weeks this Lambda doesn't already have, and a save writes
  // only weeks that changed. The state and any changed weeks are saved together in one transaction.
  // The rest of the state is gzipped (`stateGz`, base64), about a tenth of its size; one saved before that
  // is plain JSON in `state`, read the same way until it's next saved.

  async function getLeague(prefix: string): Promise<{ state: BetaState; version: number } | null> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { Item } = await client.send(
        new GetCommand({ TableName: table, Key: { pk: `${prefix}#STATE` }, ConsistentRead: true }),
      );
      if (!Item) return null;
      const state = JSON.parse(
        typeof Item.stateGz === "string"
          ? gunzipSync(Buffer.from(Item.stateGz, "base64")).toString()
          : (Item.state as string),
      ) as BetaState;
      const version = Item.version as number;
      const revs = Item.boxRevs as Record<string, string> | undefined;
      // Saved before box scores had items of their own: they're still inside the state.
      if (!revs) {
        lastRead.set(prefix, { version, revs: {} });
        return { state, version };
      }
      const need = Object.entries(revs).filter(([week, rev]) => boxCache.get(`${prefix}#${week}`)?.rev !== rev);
      const items = await Promise.all(
        need.map(([week]) =>
          client.send(
            new GetCommand({ TableName: table, Key: { pk: `${prefix}#BOXES#${week}` }, ConsistentRead: true }),
          ),
        ),
      );
      // A save landed between reading the state and its weeks: read it all again.
      if (items.some(({ Item: box }, i) => !box || box.rev !== need[i][1])) continue;
      items.forEach(({ Item: box }, i) =>
        boxCache.set(`${prefix}#${need[i][0]}`, { rev: need[i][1], json: box!.boxes as string }),
      );
      if (Object.keys(revs).length)
        state.boxes = Object.fromEntries(
          Object.keys(revs).map((week) => [week, JSON.parse(boxCache.get(`${prefix}#${week}`)!.json)]),
        );
      lastRead.set(prefix, { version, revs });
      return { state, version };
    }
    throw new Error(`${prefix}: the box scores kept changing while they were read`);
  }

  // --- The action log (lambda/auth/actions.ts) -------------------------------------------------------
  // New entries wait in one item per log, as JSON strings, until they're sealed and filed.

  function appendActions(log: ActionLog, entries: ActionEntry[]) {
    return {
      TableName: table,
      Key: { pk: newKey(log) },
      UpdateExpression: "SET entries = list_append(if_not_exists(entries, :none), :new)",
      ExpressionAttributeValues: { ":none": [], ":new": entries.map((e) => JSON.stringify(e)) },
    };
  }

  async function newActions(log: ActionLog): Promise<ActionEntry[]> {
    const { Item } = await client.send(
      new GetCommand({ TableName: table, Key: { pk: newKey(log) }, ConsistentRead: true }),
    );
    return ((Item?.entries ?? []) as string[]).map((e) => JSON.parse(e) as ActionEntry);
  }

  async function getActionPage(log: ActionLog, manager: string, season: number) {
    const { Item } = await client.send(
      new GetCommand({ TableName: table, Key: { pk: actionPage(log, manager, season) }, ConsistentRead: true }),
    );
    return {
      version: (Item?.version as number | undefined) ?? 0,
      entries: Item
        ? (JSON.parse(gunzipSync(Buffer.from(Item.entries as string, "base64")).toString()) as ActionEntry[])
        : [],
    };
  }

  type Write = NonNullable<TransactWriteCommandInput["TransactItems"]>[number];

  /**
   * Makes the writes and logs their actions, all or nothing. False if a condition failed (someone saved
   * first). Two saves at the same instant can collide on the log's item: that's tried again.
   */
  async function commit(writes: Write[], log: ActionLog, actions: ActionEntry[]): Promise<boolean> {
    let items: Write[] = actions.length ? [...writes, { Update: appendActions(log, actions) }] : writes;
    for (let attempt = 0; ; attempt++) {
      try {
        if (items.length > 1) await client.send(new TransactWriteCommand({ TransactItems: items }));
        else if (items[0].Put) await client.send(new PutCommand(items[0].Put));
        else await client.send(new UpdateCommand(items[0].Update as UpdateCommandInput));
        return true;
      } catch (err) {
        if (conditionFailed(err)) return false;
        if (items !== writes && logFull(err)) {
          // Nothing's been sealed for a long time and the item is full. The league goes on; the entries are here.
          console.error("tick failed: the action log is full", JSON.stringify(actions));
          items = writes;
        } else if (attempt < 5 && conflicted(err))
          await new Promise((r) => setTimeout(r, 20 * 2 ** attempt * (0.5 + Math.random())));
        else throw err;
      }
    }
  }

  async function putLeague(
    prefix: "BETA" | "SS",
    state: BetaState,
    expectedVersion: number,
    actions: ActionEntry[] = [],
  ): Promise<boolean> {
    const { boxes = {}, ...rest } = state;
    const read = lastRead.get(prefix);
    // What's stored now, if this Lambda read this very version; otherwise every week is written.
    const known = read?.version === expectedVersion ? read.revs : null;
    const revs: Record<string, string> = {};
    const json: Record<string, string> = {};
    for (const [week, b] of Object.entries(boxes)) {
      json[week] = JSON.stringify(b);
      revs[week] = fingerprint(json[week]);
    }
    const changed = Object.keys(revs).filter((week) => known?.[week] !== revs[week]);
    const removed = known ? Object.keys(known).filter((week) => !(week in revs)) : [];
    const stateGz = gzipSync(JSON.stringify(rest)).toString("base64");
    // Getting near the item limit: logged so the tick's alarm (infra/alerts.tf) emails before saves start failing.
    if (stateGz.length > STATE_WARN_BYTES)
      console.error(
        `tick failed: the ${prefix} league's saved state is ${Math.round(stateGz.length / 1024)} KB of DynamoDB's 400 KB`,
      );
    const put = {
      TableName: table,
      Item: { pk: `${prefix}#STATE`, version: expectedVersion + 1, stateGz, boxRevs: revs },
      ConditionExpression: expectedVersion === 0 ? "attribute_not_exists(pk)" : "version = :v",
      ...(expectedVersion === 0 ? {} : { ExpressionAttributeValues: { ":v": expectedVersion } }),
    };
    const saved = await commit(
      [
        { Put: put },
        ...changed.map((week) => ({
          Put: { TableName: table, Item: { pk: `${prefix}#BOXES#${week}`, rev: revs[week], boxes: json[week] } },
        })),
        ...removed.map((week) => ({ Delete: { TableName: table, Key: { pk: `${prefix}#BOXES#${week}` } } })),
      ],
      prefix,
      actions,
    );
    if (!saved) return false;
    lastRead.set(prefix, { version: expectedVersion + 1, revs });
    for (const week of Object.keys(revs)) boxCache.set(`${prefix}#${week}`, { rev: revs[week], json: json[week] });
    return true;
  }

  // --- Chat --------------------------------------------------------------------------------------------
  // The chat item keeps the newest messages. Older ones move out in batches to archive items, one
  // season's at a time, which only grow by new pages: `<pk>#ARCHIVE#<season>#<page>`.

  async function getChat(pk: string): Promise<StoredChat> {
    const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk }, ConsistentRead: true }));
    if (!Item) {
      chatRead.set(pk, { version: 0, archive: {} });
      return { messages: [], version: 0 };
    }
    const archive = (Item.archive ?? {}) as ArchiveIndex;
    chatRead.set(pk, { version: Item.version as number, archive });
    const archived = Object.fromEntries(Object.entries(archive).map(([season, a]) => [season, a.count]));
    return {
      messages: JSON.parse(Item.messages as string) as ChatMessage[],
      version: Item.version as number,
      ...(Object.keys(archived).length ? { archived } : {}),
    };
  }

  async function putChat(
    pk: string,
    messages: ChatMessage[],
    expectedVersion: number,
    archive: ChatMessage[] = [],
  ): Promise<boolean> {
    // The archive index goes back with the messages, so it has to be this version's.
    let index = chatRead.get(pk);
    if (index?.version !== expectedVersion) {
      await getChat(pk);
      index = chatRead.get(pk);
      if (index?.version !== expectedVersion) return false;
    }
    const next: ArchiveIndex = { ...(index?.archive ?? {}) };
    const pages: { season: string; page: number; messages: ChatMessage[] }[] = [];
    const bySeason = new Map<string, ChatMessage[]>();
    for (const m of archive) {
      const season = String(seasonOf(m.at));
      bySeason.set(season, [...(bySeason.get(season) ?? []), m]);
    }
    for (const [season, list] of bySeason) {
      const was = next[season] ?? { pages: 0, count: 0 };
      next[season] = { pages: was.pages + 1, count: was.count + list.length };
      pages.push({ season, page: was.pages + 1, messages: list });
    }
    const put = {
      TableName: table,
      Item: {
        pk,
        version: expectedVersion + 1,
        messages: JSON.stringify(messages),
        ...(Object.keys(next).length ? { archive: next } : {}),
      },
      ConditionExpression: expectedVersion === 0 ? "attribute_not_exists(pk)" : "version = :v",
      ...(expectedVersion === 0 ? {} : { ExpressionAttributeValues: { ":v": expectedVersion } }),
    };
    try {
      if (!pages.length) await client.send(new PutCommand(put));
      else
        await client.send(
          new TransactWriteCommand({
            TransactItems: [
              { Put: put },
              ...pages.map((p) => ({
                Put: {
                  TableName: table,
                  Item: { pk: `${pk}#ARCHIVE#${p.season}#${p.page}`, messages: JSON.stringify(p.messages) },
                  ConditionExpression: "attribute_not_exists(pk)",
                },
              })),
            ],
          }),
        );
    } catch (err) {
      if (conditionFailed(err)) return false;
      throw err;
    }
    chatRead.set(pk, { version: expectedVersion + 1, archive: next });
    return true;
  }

  async function getChatArchive(pk: string, season: number): Promise<ChatMessage[]> {
    const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk } }));
    const pages = ((Item?.archive ?? {}) as ArchiveIndex)[String(season)]?.pages ?? 0;
    const items = await Promise.all(
      Array.from({ length: pages }, (_, i) =>
        client.send(new GetCommand({ TableName: table, Key: { pk: `${pk}#ARCHIVE#${season}#${i + 1}` } })),
      ),
    );
    return items.flatMap(({ Item: page }) => (page ? (JSON.parse(page.messages as string) as ChatMessage[]) : []));
  }

  /** The sockets item needs its two maps before a nested SET or REMOVE can work on them. */
  async function ensureSockets() {
    await client.send(
      new UpdateCommand({
        TableName: table,
        Key: SOCKETS,
        UpdateExpression: "SET sockets = if_not_exists(sockets, :e), seen = if_not_exists(seen, :e)",
        ExpressionAttributeValues: { ":e": {} },
      }),
    );
  }
}

/** A conditional write that lost to another save: on its own, or as part of a transaction. */
function conditionFailed(err: unknown): boolean {
  const e = err as { name?: string; CancellationReasons?: { Code?: string }[] };
  if (e.name === "ConditionalCheckFailedException") return true;
  return (
    e.name === "TransactionCanceledException" &&
    !!e.CancellationReasons?.some((r) => r.Code === "ConditionalCheckFailed")
  );
}

const reasonsOf = (err: unknown) =>
  (err as { CancellationReasons?: { Code?: string }[] }).CancellationReasons?.map((r) => r.Code) ?? [];
/** Two writes to the same item at the same instant. */
const conflicted = (err: unknown) =>
  (err as { name?: string }).name === "TransactionConflictException" || reasonsOf(err).includes("TransactionConflict");
/** The log's own write was turned down: it's the last one in the transaction. */
const logFull = (err: unknown) => reasonsOf(err).at(-1) === "ValidationError";
