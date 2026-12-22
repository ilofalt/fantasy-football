import { createHash } from "node:crypto";
import { ApiGatewayManagementApiClient, PostToConnectionCommand } from "@aws-sdk/client-apigatewaymanagementapi";
import type { AuthStore } from "./core";

// Live updates for the beta. Each open beta page keeps a WebSocket to API Gateway (at /ws on the
// site). When something changes, the server sends every open page a short note saying what changed,
// and the page reloads only that piece. Notes never carry league data, so one manager can't see
// another's private view (claims, unsent offers) through them.

export type PushMessage =
  /** The league changed; `version` lets a page skip it if it already has that state. */
  | { type: "beta"; version: number }
  /** ESPN's injury report changed. */
  | { type: "injuries" }
  /** Live scores or kickoffs changed. */
  | { type: "live" }
  /** Someone posted in (or deleted from) the league chat. */
  | { type: "chat" }
  /** The same two, for Second Season's league and chat. */
  | { type: "ss"; version: number }
  | { type: "ss-chat" };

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
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

/**
 * Tells every open beta page what changed. Connections that have gone are forgotten. Never throws:
 * a failed note must not fail the change that caused it (pages also catch up when they reconnect).
 */
export async function broadcast(store: AuthStore, message: PushMessage, now = Date.now()): Promise<void> {
  const send = currentSender();
  if (!send) return;
  try {
    const { sockets } = await store.getSockets();
    const data = JSON.stringify(message);
    await Promise.all(
      sockets.map(async (s) => {
        if (now - s.at > MAX_AGE_MS) return store.removeSocket(s.id);
        try {
          await send(s.id, data);
        } catch (err) {
          const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
          if (e.name === "GoneException" || e.$metadata?.httpStatusCode === 410) await store.removeSocket(s.id);
        }
      }),
    );
  } catch (err) {
    console.error("beta push failed", err);
  }
}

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
