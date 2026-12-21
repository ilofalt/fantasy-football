import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import type { Bet } from "../../src/lib/bets/types";
import type { ChatMessage } from "../../src/lib/beta/chat";
import type { BetaState } from "../../src/lib/beta/types";
import type { Results } from "../../src/lib/season/auto";
import type { Suggestion } from "../../src/lib/suggestions/types";
import type { Picks } from "../../src/lib/superlatives/types";
import type { AuthStore, PushState, Session, Socket, UsageDay, User } from "./core";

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
//   BETA#STATE        the Yahoo-replacement beta's whole league state (JSON in `state`) and a `version` for safe saves
//   LEAGUE#RESULTS   finished weeks' scores for the league site (JSON in `results`)
//   PUSH#STATE        notification keys and subscriptions (JSON in `push`)
//   BETA#CHAT         the beta's league chat (JSON list in `messages`, newest last, capped) and a `version`
//   SS#STATE, SS#CHAT  the same two for Second Season (/ss.html)
//   USAGE#<day>#<site>#<manager>  page loads (`visits`) and minutes in view (`minutes`) that day ("" manager = not logged in)
//   BETA#SOCKETS      open beta pages: `sockets` = connection id → {manager, at}; `seen` = fingerprints last sent
export function createDynamoStore(table: string, client = DynamoDBDocumentClient.from(new DynamoDBClient({}))): AuthStore {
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
        })
      );
      items.push(...(page.Items ?? []));
      key = page.LastEvaluatedKey;
    } while (key);
    return items;
  }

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
          })
        );
        return "ok";
      } catch (err) {
        const reasons = (err as { CancellationReasons?: { Code?: string }[] }).CancellationReasons;
        if (reasons?.[0]?.Code === "ConditionalCheckFailed") return "email-taken";
        if (reasons?.[1]?.Code === "ConditionalCheckFailed") return "manager-taken";
        throw err;
      }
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
        })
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

    async createBet(bet) {
      await client.send(new PutCommand({ TableName: table, Item: { pk: `BET#${bet.id}`, ...bet } }));
    },

    async updateBet(id, from, patch, expectAmount) {
      const keys = Object.keys(patch);
      try {
        await client.send(
          new UpdateCommand({
            TableName: table,
            Key: { pk: `BET#${id}` },
            UpdateExpression: `SET ${keys.map((k, i) => `#k${i} = :v${i}`).join(", ")}`,
            ConditionExpression: expectAmount === undefined ? "#status = :from" : "#status = :from AND #amount = :expected",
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
          })
        );
        return true;
      } catch (err) {
        if ((err as { name?: string }).name === "ConditionalCheckFailedException") return false;
        throw err;
      }
    },

    async listSuggestions() {
      return (await scan("SUGGESTION#")).map(toSuggestion);
    },

    async createSuggestion(suggestion) {
      await client.send(new PutCommand({ TableName: table, Item: { pk: `SUGGESTION#${suggestion.id}`, ...suggestion } }));
    },

    async deleteSuggestion(id) {
      await client.send(new DeleteCommand({ TableName: table, Key: { pk: `SUGGESTION#${id}` } }));
    },

    async listBallots() {
      return (await scan("BALLOT#")).map((item) => ({ manager: item.manager as string, picks: (item.picks ?? {}) as Picks }));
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

    async getBeta() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "BETA#STATE" } }));
      return Item ? { state: JSON.parse(Item.state as string) as BetaState, version: Item.version as number } : null;
    },

    async putBeta(state, expectedVersion) {
      try {
        await client.send(
          new PutCommand({
            TableName: table,
            Item: { pk: "BETA#STATE", version: expectedVersion + 1, state: JSON.stringify(state) },
            ConditionExpression: expectedVersion === 0 ? "attribute_not_exists(pk)" : "version = :v",
            ...(expectedVersion === 0 ? {} : { ExpressionAttributeValues: { ":v": expectedVersion } }),
          })
        );
        return true;
      } catch (err) {
        if ((err as { name?: string }).name === "ConditionalCheckFailedException") return false;
        throw err;
      }
    },

    async getSecond() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "SS#STATE" } }));
      return Item ? { state: JSON.parse(Item.state as string) as BetaState, version: Item.version as number } : null;
    },

    async putSecond(state, expectedVersion) {
      try {
        await client.send(
          new PutCommand({
            TableName: table,
            Item: { pk: "SS#STATE", version: expectedVersion + 1, state: JSON.stringify(state) },
            ConditionExpression: expectedVersion === 0 ? "attribute_not_exists(pk)" : "version = :v",
            ...(expectedVersion === 0 ? {} : { ExpressionAttributeValues: { ":v": expectedVersion } }),
          })
        );
        return true;
      } catch (err) {
        if ((err as { name?: string }).name === "ConditionalCheckFailedException") return false;
        throw err;
      }
    },

    async getResults() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "LEAGUE#RESULTS" } }));
      return Item ? (JSON.parse(Item.results as string) as Results) : {};
    },

    async putResults(results) {
      await client.send(new PutCommand({ TableName: table, Item: { pk: "LEAGUE#RESULTS", results: JSON.stringify(results) } }));
    },

    async getPush() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "PUSH#STATE" } }));
      return Item ? (JSON.parse(Item.push as string) as PushState) : { subs: {} };
    },

    async putPush(push) {
      await client.send(new PutCommand({ TableName: table, Item: { pk: "PUSH#STATE", push: JSON.stringify(push) } }));
    },

    async getChat() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "BETA#CHAT" } }));
      return Item ? { messages: JSON.parse(Item.messages as string) as ChatMessage[], version: Item.version as number } : { messages: [], version: 0 };
    },

    async putChat(messages, expectedVersion) {
      try {
        await client.send(
          new PutCommand({
            TableName: table,
            Item: { pk: "BETA#CHAT", version: expectedVersion + 1, messages: JSON.stringify(messages) },
            ConditionExpression: expectedVersion === 0 ? "attribute_not_exists(pk)" : "version = :v",
            ...(expectedVersion === 0 ? {} : { ExpressionAttributeValues: { ":v": expectedVersion } }),
          })
        );
        return true;
      } catch (err) {
        if ((err as { name?: string }).name === "ConditionalCheckFailedException") return false;
        throw err;
      }
    },

    async getSecondChat() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: { pk: "SS#CHAT" } }));
      return Item ? { messages: JSON.parse(Item.messages as string) as ChatMessage[], version: Item.version as number } : { messages: [], version: 0 };
    },

    async putSecondChat(messages, expectedVersion) {
      try {
        await client.send(
          new PutCommand({
            TableName: table,
            Item: { pk: "SS#CHAT", version: expectedVersion + 1, messages: JSON.stringify(messages) },
            ConditionExpression: expectedVersion === 0 ? "attribute_not_exists(pk)" : "version = :v",
            ...(expectedVersion === 0 ? {} : { ExpressionAttributeValues: { ":v": expectedVersion } }),
          })
        );
        return true;
      } catch (err) {
        if ((err as { name?: string }).name === "ConditionalCheckFailedException") return false;
        throw err;
      }
    },

    async addSocket({ id, manager, at }) {
      await ensureSockets();
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: SOCKETS,
          UpdateExpression: "SET sockets.#id = :v",
          ExpressionAttributeNames: { "#id": id },
          ExpressionAttributeValues: { ":v": { manager, at } },
        })
      );
    },

    async removeSocket(id) {
      await ensureSockets();
      await client.send(
        new UpdateCommand({ TableName: table, Key: SOCKETS, UpdateExpression: "REMOVE sockets.#id", ExpressionAttributeNames: { "#id": id } })
      );
    },

    async getSockets() {
      const { Item } = await client.send(new GetCommand({ TableName: table, Key: SOCKETS }));
      const map = (Item?.sockets ?? {}) as Record<string, { manager: string; at: number }>;
      return {
        sockets: Object.entries(map).map(([id, s]): Socket => ({ id, manager: s.manager, at: s.at })),
        seen: (Item?.seen ?? {}) as Record<string, string>,
      };
    },

    async addUsage(manager, site, day, visits, minutes, at) {
      await client.send(
        new UpdateCommand({
          TableName: table,
          Key: { pk: `USAGE#${day}#${site}#${manager}` },
          UpdateExpression: "ADD visits :v, minutes :m SET manager = :who, site = :site, #day = :day, lastAt = :at",
          ExpressionAttributeNames: { "#day": "day" },
          ExpressionAttributeValues: { ":v": visits, ":m": minutes, ":who": manager, ":site": site, ":day": day, ":at": at },
        })
      );
    },

    async listUsage() {
      return (await scan("USAGE#")).map(
        (i): UsageDay => ({
          manager: i.manager as string,
          site: i.site as UsageDay["site"],
          day: i.day as string,
          visits: Number(i.visits ?? 0),
          minutes: Number(i.minutes ?? 0),
          lastAt: Number(i.lastAt ?? 0),
        })
      );
    },

    async listAccounts() {
      return (await scan("USER#")).map((i) => ({ email: i.email as string, manager: i.manager as string }));
    },

    async listSessions() {
      return (await scan("SESSION#")).map((i): Session => ({ email: i.email as string, manager: i.manager as string, expiresAt: Number(i.expiresAt) }));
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
        })
      );
    },
  };

  /** The sockets item needs its two maps before a nested SET or REMOVE can work on them. */
  async function ensureSockets() {
    await client.send(
      new UpdateCommand({
        TableName: table,
        Key: SOCKETS,
        UpdateExpression: "SET sockets = if_not_exists(sockets, :e), seen = if_not_exists(seen, :e)",
        ExpressionAttributeValues: { ":e": {} },
      })
    );
  }
}

const SOCKETS = { pk: "BETA#SOCKETS" };
