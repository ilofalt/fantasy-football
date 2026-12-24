import { createHash } from "node:crypto";
import { ApiGatewayManagementApiClient, PostToConnectionCommand } from "@aws-sdk/client-apigatewaymanagementapi";
import type { ChatPush } from "../../src/lib/beta/chat";
import type { LiveDiff } from "../../src/lib/live/diff";
import type { AuthStore } from "./core";

// Live updates. Each open page keeps a WebSocket to API Gateway (at /ws on the site). When something
// changes, the server sends every open page a message, and the page updates without asking again:
//  - Live scores come whole: what changed since the last file (LiveDiff, from the scoreboard Lambda).
//    They're public, so pages nobody is logged in on get them too.
//  - Chat messages come whole too, to logged-in pages only. Every manager can read the whole chat.
//  - League changes are only a note saying what changed; the page loads its own view, because views
//    differ (claims and unsent offers are private).

export type PushMessage =
  /** The league changed; `version` lets a page skip it if it already has that state. */
  | { type: "beta"; version: number }
  /** ESPN's injury report changed. */
  | { type: "injuries" }
  /** Live scores changed: load the file (a new week, or a change too big to send). */
  | { type: "live" }
  /** Live scores changed: here's what (see src/lib/live/diff.ts). */
  | LiveDiff
  /** The league chat changed (see ChatPush). */
  | ChatPush
  /** Second Season's league. */
  | { type: "ss"; version: number }
  /** A side bet was placed, taken, countered, withdrawn or settled: load the bets. */
  | { type: "bets" };

/** What pages nobody is logged in on may get: the public live scores. */
const PUBLIC = new Set<PushMessage["type"]>(["points", "live"]);

/** Pages nobody is logged in on, at most (each one gets every live score change, and they cost per message). */
export const MAX_GUESTS = 25;

/** API Gateway bills each 32 KB of a message as one; anything bigger goes as a note to load it instead. */
export const MAX_PUSH_BYTES = 30_000;

/** Sends one message to one connection. Throws an error named GoneException when the page has gone. */
export type Sender = (connectionId: string, data: string) => Promise<void>;

let client: ApiGatewayManagementApiClient | undefined;
const awsSender: Sender = async (connectionId, data) => {
  // WS_ENDPOINT is the WebSocket API's management URL: https://<api-id>.execute-api.<region>.amazonaws.com/<stage>
  client ??= new ApiGatewayManagementApiClient({ endpoint: process.env.WS_ENDPOINT });
  await client.send(new PostToConnectionCommand({ ConnectionId: connectionId, Data: data }));
};

let sender: Sender | null = null;
/** Tests (and the local server) swap in their own sender; null turns pushing off. */
export function setSender(s: Sender | null) {
  sender = s;
}
const currentSender = () => sender ?? (process.env.WS_ENDPOINT ? awsSender : null);

/** API Gateway drops connections after two hours, sometimes without telling us. */
export const MAX_AGE_MS = 2 * 60 * 60 * 1000;

/** The part of the store sending needs (the scoreboard Lambda has only this). */
export type SocketStore = Pick<AuthStore, "getSockets" | "removeSocket">;

/**
 * Sends a message to every open page that may have it. Connections that have gone are forgotten. Never
 * throws: a failed message must not fail the change that caused it (pages also catch up when they reconnect).
 */
export async function broadcast(store: SocketStore, message: PushMessage, now = Date.now()): Promise<void> {
  const send = currentSender();
  if (!send) return;
  try {
    const { sockets } = await store.getSockets();
    const data = JSON.stringify(message);
    const open = PUBLIC.has(message.type);
    await Promise.all(
      sockets.map(async (s) => {
        if (now - s.at > MAX_AGE_MS) return store.removeSocket(s.id);
        if (!s.manager && !open) return;
        try {
          await send(s.id, data);
        } catch (err) {
          const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
          if (e.name === "GoneException" || e.$metadata?.httpStatusCode === 410) await store.removeSocket(s.id);
          // Anything else (no permission, API Gateway throttling) would otherwise leave no trace.
          else console.error("push to a page failed", e.name ?? err);
        }
      }),
    );
  } catch (err) {
    console.error("push failed", err);
  }
}

/** Whether a message fits in one: see MAX_PUSH_BYTES. */
export const fits = (message: PushMessage) => Buffer.byteLength(JSON.stringify(message)) <= MAX_PUSH_BYTES;

/** A short fingerprint of some data, to tell whether it changed since the last check. */
export const fingerprint = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("base64url").slice(0, 16);

/**
 * Sends `message` if `value` differs from what open pages were last told about under `key`.
 * The first check after a deploy only records the fingerprint, so it doesn't send a note for nothing.
 */
export async function pushIfChanged(
  store: AuthStore,
  key: string,
  value: unknown,
  message: PushMessage,
  now = Date.now(),
) {
  const { seen } = await store.getSockets();
  const print = fingerprint(value);
  if (seen[key] === print) return false;
  await store.setSeen(key, print);
  if (seen[key] === undefined) return false;
  await broadcast(store, message, now);
  return true;
}
