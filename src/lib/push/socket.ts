"use client";

// One WebSocket per page (at /ws on the site, infra/beta-push.tf), shared by everything that wants live
// updates: the live scores (src/lib/live/liveStore.ts) and, for a logged-in manager, the league, the chat
// and the injury report (BetaContext). Nothing checks on a timer while it's connected: the server sends a
// message the moment something happens (lambda/auth/beta-push.ts).
//
// It connects once it knows who you are (setPushIdentity), since the server decides at connect time what a
// connection may get, and connects again if that changes (logging in or out). It lets go of the connection
// after a minute out of view, so the league pays only for pages someone is looking at, and connects again
// when you come back. Whenever it connects again, or you come back to a page that may have slept, every
// subscriber catches up on what it missed.

export interface PushMessage {
  type?: string;
  [key: string]: unknown;
}

interface Subscriber {
  onMessage: (message: PushMessage) => void;
  /** Load again whatever might have changed while the page wasn't connected. */
  onCatchUp?: () => void;
}

/** Out of view this long, the connection closes. */
const HIDDEN_CLOSE_MS = 60_000;
/** Back in view after this long, the page catches up even if the connection looks fine (a phone can sleep with it). */
const STALE_MS = 15_000;
/** API Gateway closes a connection after 10 quiet minutes; a tiny ping keeps it open. */
const PING_MS = 9 * 60_000;
/** Without being told who you are by then, it connects as a guest anyway. */
const IDENTITY_WAIT_MS = 3_000;

const subscribers = new Set<Subscriber>();
let ws: WebSocket | null = null;
/** Who the open connection belongs to ("" = nobody logged in); undefined until the page knows. */
let identity: string | undefined;
let connectedAs: string | undefined;
let everOpened = false;
let retries = 0;
let retry: ReturnType<typeof setTimeout> | undefined;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
let identityTimer: ReturnType<typeof setTimeout> | undefined;
let ping: ReturnType<typeof setInterval> | undefined;
let hiddenAt = 0;
let heardAt = 0;

/** The local test servers have no WebSocket endpoint; there pages catch up when you come back to them. */
export const pushAvailable = () =>
  typeof window !== "undefined" && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);

/** Whether a connection is open right now. */
export const pushConnected = () => ws?.readyState === WebSocket.OPEN;

/** When the last message arrived (or the connection opened), ms. */
export const lastHeard = () => heardAt;

const catchUp = () => subscribers.forEach((s) => s.onCatchUp?.());

function connect() {
  if (ws || !subscribers.size || !pushAvailable() || document.visibilityState !== "visible") return;
  if (identity === undefined) {
    identityTimer ??= setTimeout(() => {
      identity ??= "";
      connect();
    }, IDENTITY_WAIT_MS);
    return;
  }
  clearTimeout(retry);
  const sock = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  ws = sock;
  connectedAs = identity;
  let opened = false;
  sock.onopen = () => {
    opened = true;
    heardAt = Date.now();
    // Anything that happened while there was no connection (a reconnect, a phone waking up). The first
    // connection doesn't need it: each subscriber loaded what it shows when it started.
    if (everOpened) catchUp();
    everOpened = true;
    retries = 0;
  };
  sock.onmessage = (e) => {
    heardAt = Date.now();
    let message: PushMessage;
    try {
      message = JSON.parse(String(e.data));
    } catch {
      return;
    }
    subscribers.forEach((s) => s.onMessage(message));
  };
  sock.onclose = () => {
    if (ws !== sock) return; // closed on purpose and already replaced (or let go)
    ws = null;
    if (!subscribers.size) return;
    retries = opened ? 1 : retries + 1; // dropped after working: reconnect soon and catch up
    // Off screen, it connects again when you come back instead.
    if (document.visibilityState === "visible")
      retry = setTimeout(connect, Math.min(30_000, 1_000 * 2 ** (retries - 1)));
  };
}

/** Closes the connection on purpose (no retry). */
function letGo() {
  const sock = ws;
  ws = null;
  sock?.close();
}

/** Drops the connection and makes a new one, which catches up: for a connection that's gone quiet. */
export function reconnectPush() {
  if (!ws) return connect();
  letGo();
  connect();
}

function onVisibility() {
  if (document.visibilityState !== "visible") {
    hiddenAt = Date.now();
    clearTimeout(hideTimer);
    hideTimer = setTimeout(letGo, HIDDEN_CLOSE_MS);
    return;
  }
  clearTimeout(hideTimer);
  const away = hiddenAt ? Date.now() - hiddenAt : 0;
  hiddenAt = 0;
  if (!pushAvailable()) {
    if (away) catchUp();
  } else if (!ws) connect();
  // A phone that slept didn't get to close its connection, which may be dead: start a new one (it catches up).
  else if (away > HIDDEN_CLOSE_MS) reconnectPush();
  else if (away > STALE_MS) catchUp();
}

/**
 * Says who the page belongs to ("" when nobody is logged in). The connection opens once this is known,
 * and opens again as the new person when it changes.
 */
export function setPushIdentity(who: string) {
  if (identity === who) return;
  identity = who;
  clearTimeout(identityTimer);
  identityTimer = undefined;
  if (ws && connectedAs !== who) reconnectPush();
  else connect();
}

/** Starts listening. The connection is shared, and closes when the last subscriber stops. */
export function subscribePush(subscriber: Subscriber): () => void {
  subscribers.add(subscriber);
  if (subscribers.size === 1) {
    document.addEventListener("visibilitychange", onVisibility);
    ping = setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send('{"action":"ping"}'), PING_MS);
    connect();
  }
  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size) return;
    document.removeEventListener("visibilitychange", onVisibility);
    clearInterval(ping);
    clearTimeout(retry);
    clearTimeout(hideTimer);
    letGo();
  };
}
