import { betAnswer, getActions, getChanges, logAccount, sealActions } from "./actions";
import { betaAction, getBeta, tick } from "./beta";
import { getPrefs, savePrefs } from "./prefs";
import { closePoll, deleteChat, editChat, getChat, getChatArchive, postChat, reactChat, votePoll } from "./beta-chat";
import { getReleaseReactions, reactRelease } from "./release-reactions";
import { getProjections } from "./beta-projections";
import { getInjuries, getPlayerNews } from "./beta-news";
import { getPlayerProfile } from "./beta-profile";
import { getSeasonStats, getVsPosition } from "./beta-stats";
import { acceptBet, cancelBet, counterBet, type ClosedCheck, listBets, placeBet, settleBet } from "./bets";
import { COMMISSIONER } from "../../src/content/managers";
import {
  type AuthResult,
  type AuthStore,
  SESSION_SECONDS,
  changePassword,
  checkReset,
  currentUser,
  login,
  logout,
  me,
  normalizeEmail,
  resetLink,
  resetPassword,
  signup,
} from "./core";
import { createDynamoStore } from "./dynamo";
import { deleteSuggestion, listSuggestions, submitSuggestion } from "./suggestions";
import { betProblem, getLeague, leagueAlerts, leagueTick } from "./league";
import { pushKey, subscribe } from "./notify";
import { getSuperlatives, reveal, vote } from "./superlatives";
import { getSecond, getSecondProjections, reward, secondAction, secondStore, secondTick } from "./second";
import { getUsage, pingUsage } from "./usage";
import { getHighlights, highlightsTick } from "./highlights";
import { getWeather, weatherTick } from "./weather";
import { releaseAlert } from "./release-alert";
import { watchLive } from "./watch";
import { listPhotos, photoResponse, removePhoto, savePhoto } from "./photos";
import { MAX_AGE_MS, MAX_GUESTS } from "./beta-push";

// Lambda Function URL handler (payload format v2) behind CloudFront at /api/auth/*.
// Same origin as the site, so the session cookie is a plain first-party cookie.

export const COOKIE_NAME = "ff_session";

export interface HttpEvent {
  rawPath: string;
  cookies?: string[];
  headers?: Record<string, string | undefined>;
  body?: string;
  isBase64Encoded?: boolean;
  requestContext: { http: { method: string } };
}

/** What a request gets back (a Function URL response). */
export interface HttpResponse {
  statusCode: number;
  headers: Record<string, string>;
  cookies?: string[];
  body: string;
  /** The body is base64 bytes (a picture). */
  isBase64Encoded?: boolean;
}

const json = (status: number, body: unknown, cookies?: string[]): HttpResponse => ({
  statusCode: status,
  headers: { "content-type": "application/json", "cache-control": "no-store" },
  ...(cookies ? { cookies } : {}),
  body: JSON.stringify(body),
});

function sessionCookie(token: string | null | undefined): string[] | undefined {
  if (token === undefined) return undefined;
  const attrs = "Path=/; HttpOnly; Secure; SameSite=Lax";
  return [
    token === null
      ? `${COOKIE_NAME}=; ${attrs}; Max-Age=0`
      : `${COOKIE_NAME}=${token}; ${attrs}; Max-Age=${SESSION_SECONDS}`,
  ];
}

function tokenFrom(event: Pick<HttpEvent, "cookies" | "headers">): string | undefined {
  // API Gateway WebSocket events keep the header's case ("Cookie"); Function URLs lower-case it.
  const header = event.headers?.cookie ?? event.headers?.Cookie;
  const pairs = [...(event.cookies ?? []), ...(header?.split(/;\s*/) ?? [])];
  return pairs.find((c) => c.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1) || undefined;
}

function parseBody(event: HttpEvent): Record<string, unknown> | null {
  if (!event.body) return {};
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export async function route(store: AuthStore, event: HttpEvent): Promise<HttpResponse> {
  const method = event.requestContext.http.method;
  const path = event.rawPath.replace(/\/+$/, "");
  const token = tokenFrom(event);
  const respond = (r: AuthResult) => json(r.status, r.body, sessionCookie(r.token));

  if (method === "GET" && path === "/api/auth/me") return respond(await me(store, token));

  // Managers' own profile pictures: anyone can see them, like the league's photos of them.
  if (method === "GET" && path === "/api/photos") return respond(await listPhotos(store));
  if (method === "GET" && path.startsWith("/api/photos/"))
    return (await photoResponse(store, path)) ?? json(404, { error: "No such picture." });

  // A player's bio, stats, game log and news from ESPN, for the league site's player card. Public
  // ESPN data, nothing from the league, so it needs no login (the beta's own routes below do).
  const playerRoute = method === "GET" ? /^\/api\/players\/(\d{1,10}|def-[A-Z]{2,3})(\/news)?$/.exec(path) : null;
  if (playerRoute)
    return respond(playerRoute[2] ? await getPlayerNews(playerRoute[1]) : await getPlayerProfile(playerRoute[1]));
  // Every NFL player's season stats in the league's scoring, for the league site's player comparison.
  // Also public ESPN data (the beta's grid reads the same numbers from /api/beta/stats).
  if (method === "GET" && path === "/api/stats") return respond(await getSeasonStats());
  // Game-day weather for My Team and Matchups on the beta, the league site and Second Season. Public forecasts.
  if (method === "GET" && path === "/api/weather") return respond(await getWeather(store));

  // The league site's finished weeks and next week's matchups. The same scores the page shows everyone.
  if (method === "GET" && path === "/api/league") return respond(await getLeague(store));

  if (path === "/api/bets" || path.startsWith("/api/bets/")) {
    const user = await currentUser(store, token);
    if (!user) return json(401, { error: "Log in to use the SportsBook." });
    if (method === "GET" && path === "/api/bets") return respond(await listBets(store));
  }

  if (path === "/api/beta" || path.startsWith("/api/beta/")) {
    const user = await currentUser(store, token);
    if (!user) return json(401, { error: "Log in to use the beta." });
    if (method === "GET" && path === "/api/beta/state") return respond(await getBeta(store, user.manager));
    // Only ever the log of whoever is asking.
    if (method === "GET" && path === "/api/beta/actions") return respond(await getActions(store, user.manager));
    if (method === "GET" && path === "/api/beta/changes") return respond(await getChanges(store, user.manager));
    if (method === "GET" && path === "/api/beta/projections") return respond(await getProjections(store));
    if (method === "GET" && path === "/api/beta/chat") return respond(await getChat(store));
    if (method === "GET" && path === "/api/beta/releases/reactions") return respond(await getReleaseReactions(store));
    if (method === "GET" && path.startsWith("/api/beta/chat/archive/"))
      return respond(await getChatArchive(store, path.slice("/api/beta/chat/archive/".length)));
    if (method === "GET" && path === "/api/beta/injuries") return respond(await getInjuries());
    if (method === "GET" && path === "/api/beta/stats") return respond(await getSeasonStats());
    if (method === "GET" && path === "/api/beta/vs-position") return respond(await getVsPosition());
    if (method === "GET" && path.startsWith("/api/beta/player/"))
      return respond(await getPlayerProfile(path.slice("/api/beta/player/".length)));
    if (method === "GET" && path.startsWith("/api/beta/highlights/"))
      return respond(await getHighlights(store, path.slice("/api/beta/highlights/".length)));
    if (method === "GET" && path === "/api/beta/weather") return respond(await getWeather(store));
    if (method === "GET" && path.startsWith("/api/beta/news/"))
      return respond(await getPlayerNews(path.slice("/api/beta/news/".length)));
  }

  // Second Season: the beta's routes over its own league and chat. Injuries, stats and news are the beta's.
  if (path.startsWith("/api/ss/")) {
    const user = await currentUser(store, token);
    if (!user) return json(401, { error: "Log in to play Second Season." });
    if (method === "GET" && path === "/api/ss/state") return respond(await getSecond(store, user.manager));
    if (method === "GET" && path === "/api/ss/actions")
      return respond(await getActions(secondStore(store), user.manager));
    if (method === "GET" && path === "/api/ss/changes")
      return respond(await getChanges(secondStore(store), user.manager));
    if (method === "GET" && path === "/api/ss/projections") return respond(await getSecondProjections(store));
    if (method === "GET" && path === "/api/ss/chat") return respond(await getChat(secondStore(store)));
    if (method === "GET" && path === "/api/ss/releases/reactions")
      return respond(await getReleaseReactions(secondStore(store)));
    if (method === "GET" && path.startsWith("/api/ss/chat/archive/"))
      return respond(await getChatArchive(secondStore(store), path.slice("/api/ss/chat/archive/".length)));
  }

  if (path.startsWith("/api/push/")) {
    const user = await currentUser(store, token);
    if (!user) return json(401, { error: "Log in to turn on notifications." });
    if (method === "GET" && path === "/api/push/key") return respond(await pushKey(store));
  }

  if (path === "/api/suggestions" || path.startsWith("/api/suggestions/")) {
    const user = await currentUser(store, token);
    if (!user) return json(401, { error: "Log in to use the suggestion box." });
    if (method === "GET" && path === "/api/suggestions") return respond(await listSuggestions(store, user.manager));
  }

  if (path === "/api/superlatives" || path.startsWith("/api/superlatives/")) {
    const user = await currentUser(store, token);
    if (!user) return json(401, { error: "Log in to vote on superlatives." });
    if (method === "GET" && path === "/api/superlatives") return respond(await getSuperlatives(store, user.manager));
  }

  // Settings that follow a manager between devices (watch lists, what they've read).
  if (path === "/api/prefs") {
    const user = await currentUser(store, token);
    if (!user) return json(401, { error: "Log in to save your settings." });
    if (method === "GET") return respond(await getPrefs(store, user.manager));
  }

  // Usage: any page can count itself (logged in or not); only the commissioner reads the report.
  if (method === "GET" && path === "/api/usage") {
    const user = await currentUser(store, token);
    if (!user) return json(401, { error: "Log in to see usage." });
    return respond(await getUsage(store, user.manager));
  }

  if (method === "POST") {
    // Browsers can't send JSON cross-site without a preflight, which blocks forged form posts.
    if (!event.headers?.["content-type"]?.startsWith("application/json")) {
      return json(415, { error: "Expected JSON." });
    }
    const body = parseBody(event);
    if (!body) return json(400, { error: "Invalid request." });

    // Account activity goes in the action log, by who it happened to (never the password or the link).
    const agent = event.headers?.["user-agent"];
    const signedIn = (r: AuthResult) => (r.status === 200 ? (r.body.user as { manager: string }).manager : null);
    if (path === "/api/auth/signup") {
      const r = await signup(store, body);
      const who = signedIn(r);
      if (who) await logAccount(store, who, "signup", agent);
      else if (r.status === 409 && typeof body.manager === "string" && (await store.emailOf(body.manager)))
        await logAccount(store, body.manager, "signup-taken", agent);
      return respond(r);
    }
    if (path === "/api/auth/login") {
      const r = await login(store, body);
      const who = signedIn(r);
      const tried = who ? null : await store.getUser(normalizeEmail(body.email));
      if (who) await logAccount(store, who, "login", agent);
      else if (tried) await logAccount(store, tried.manager, "wrong-password", agent);
      return respond(r);
    }
    // Password reset links: the commissioner makes one; whoever has it can check it and set a new password.
    if (path === "/api/auth/reset/check") return respond(await checkReset(store, body.token));
    if (path === "/api/auth/reset") {
      const r = await resetPassword(store, body);
      const who = signedIn(r);
      if (who) await logAccount(store, who, "reset", agent);
      return respond(r);
    }
    if (path === "/api/auth/reset-link") {
      const user = await currentUser(store, token);
      if (!user) return json(401, { error: "Log in first." });
      const r = await resetLink(store, user.manager, body.manager);
      if (r.status === 200) await logAccount(store, body.manager as string, "reset-link");
      return respond(r);
    }
    // A logged-in manager's new password, with their current one.
    if (path === "/api/auth/password") {
      const user = await currentUser(store, token);
      if (!user) return json(401, { error: "Log in first." });
      const r = await changePassword(store, user, body);
      if (r.status === 200) await logAccount(store, user.manager, "password", agent);
      return respond(r);
    }
    if (path === "/api/photos" || path === "/api/photos/remove") {
      const user = await currentUser(store, token);
      if (!user) return json(401, { error: "Log in to change your picture." });
      const r =
        path === "/api/photos"
          ? await savePhoto(store, user.manager, body.image)
          : await removePhoto(store, user.manager);
      if (r.status === 200)
        await logAccount(store, user.manager, path === "/api/photos" ? "photo" : "photo-removed", agent);
      return respond(r);
    }
    if (path === "/api/auth/logout") {
      const user = await currentUser(store, token);
      const r = await logout(store, token);
      if (user) await logAccount(store, user.manager, "logout", agent);
      return respond(r);
    }
    if (path === "/api/usage")
      return respond(await pingUsage(store, (await currentUser(store, token))?.manager ?? null, body));

    if (path.startsWith("/api/bets")) {
      const user = (await currentUser(store, token))!; // checked above
      const closed: ClosedCheck = (bet) => betProblem(store, bet);
      const answer = async (tried: string, r: AuthResult) => respond(await betAnswer(store, user.manager, tried, r));
      const dollars = typeof body.amount === "number" ? ` at $${body.amount}` : "";
      if (path === "/api/bets")
        return answer(`put up a side bet${dollars}`, await placeBet(store, user.manager, body, closed));
      const [, , , id, action] = path.split("/");
      if (action === "accept")
        return answer("take a side bet", await acceptBet(store, user.manager, id, body.seen, closed));
      if (action === "counter")
        return answer(`counter a side bet${dollars}`, await counterBet(store, user.manager, id, body, closed));
      if (action === "cancel") return answer("cancel a side bet", await cancelBet(store, user.manager, id));
      if (action === "settle") return answer("settle a side bet", await settleBet(store, user.manager, id, body));
    }

    if (path.startsWith("/api/beta/")) {
      const user = (await currentUser(store, token))!; // checked above
      if (path === "/api/beta/chat") return respond(await postChat(store, user.manager, body));
      if (path === "/api/beta/chat/react") return respond(await reactChat(store, user.manager, body.id, body.reaction));
      if (path === "/api/beta/releases/react") return respond(await reactRelease(store, user.manager, body));
      if (path === "/api/beta/chat/edit") return respond(await editChat(store, user.manager, body.id, body.text));
      if (path === "/api/beta/chat/vote") return respond(await votePoll(store, user.manager, body.id, body.choice));
      if (path === "/api/beta/chat/close-poll")
        return respond(await closePoll(store, user.manager, body.id, user.manager === COMMISSIONER));
      if (path === "/api/beta/chat/delete")
        return respond(await deleteChat(store, user.manager, body.id, user.manager === COMMISSIONER));
      return respond(await betaAction(store, user.manager, path.slice("/api/beta/".length), body));
    }

    if (path.startsWith("/api/ss/")) {
      const user = (await currentUser(store, token))!; // checked above
      const ss = secondStore(store);
      if (path === "/api/ss/chat") {
        const posted = await postChat(ss, user.manager, body);
        if (posted.status === 200) await reward(store, user.manager, "chat");
        return respond(posted);
      }
      if (path === "/api/ss/chat/react") return respond(await reactChat(ss, user.manager, body.id, body.reaction));
      if (path === "/api/ss/releases/react") return respond(await reactRelease(ss, user.manager, body));
      if (path === "/api/ss/chat/edit") return respond(await editChat(ss, user.manager, body.id, body.text));
      if (path === "/api/ss/chat/vote") return respond(await votePoll(ss, user.manager, body.id, body.choice));
      if (path === "/api/ss/chat/close-poll")
        return respond(await closePoll(ss, user.manager, body.id, user.manager === COMMISSIONER));
      if (path === "/api/ss/chat/delete")
        return respond(await deleteChat(ss, user.manager, body.id, user.manager === COMMISSIONER));
      return respond(await secondAction(store, user.manager, path.slice("/api/ss/".length), body));
    }

    if (path === "/api/push/subscribe")
      return respond(await subscribe(store, (await currentUser(store, token))!.manager, body));
    if (path === "/api/prefs") return respond(await savePrefs(store, (await currentUser(store, token))!.manager, body)); // checked above

    if (path.startsWith("/api/suggestions")) {
      const user = (await currentUser(store, token))!; // checked above
      if (path === "/api/suggestions") {
        const sent = await submitSuggestion(store, user.manager, body);
        if (sent.status < 300) await reward(store, user.manager, "suggest");
        return respond(sent);
      }
      const [, , , id, action] = path.split("/");
      if (action === "delete") return respond(await deleteSuggestion(store, user.manager, id));
    }

    if (path.startsWith("/api/superlatives")) {
      const user = (await currentUser(store, token))!; // checked above
      if (path === "/api/superlatives/vote") return respond(await vote(store, user.manager, body));
      if (path === "/api/superlatives/reveal") return respond(await reveal(store, user.manager, body));
    }
  }

  return json(404, { error: "Not found." });
}

/** A page's WebSocket (API Gateway, at /ws on the site): connecting, leaving, or a keep-alive ping. */
export interface SocketEvent {
  headers?: Record<string, string | undefined>;
  requestContext: { eventType: "CONNECT" | "DISCONNECT" | "MESSAGE"; connectionId: string };
}

/**
 * Logged-in managers get everything (see beta-push.ts); anyone else only live scores, and only so many of
 * them at once (MAX_GUESTS), since every live score change is a message to each. Messages from the page
 * are just keep-alive pings.
 */
export async function socket(store: AuthStore, event: SocketEvent, now = Date.now()) {
  const { eventType, connectionId } = event.requestContext;
  if (eventType === "CONNECT") {
    const user = await currentUser(store, tokenFrom(event));
    if (!user) {
      const { sockets } = await store.getSockets();
      if (sockets.filter((s) => !s.manager && now - s.at < MAX_AGE_MS).length >= MAX_GUESTS) return { statusCode: 429 };
    }
    await store.addSocket({ id: connectionId, manager: user?.manager ?? "", at: now });
  } else if (eventType === "DISCONNECT") {
    await store.removeSocket(connectionId);
  }
  return { statusCode: 200 };
}

/** The every-minute EventBridge rule sends this. */
export interface TickEvent {
  beta: "tick";
}

let store: AuthStore | undefined;

/**
 * Every 5 minutes, so a copy of this function stays loaded and a page's request doesn't wait for one to
 * start (about half a second). It does nothing else.
 */
export interface WarmEvent {
  warm: true;
}

export const handler = (event: HttpEvent | SocketEvent | TickEvent | WarmEvent) => {
  store ??= createDynamoStore(process.env.TABLE!);
  if ("warm" in event) return Promise.resolve();
  // Each part runs even if another fails.
  if ("beta" in event) {
    const s = store;
    return (
      Promise.allSettled([
        tick(s),
        leagueTick(s),
        leagueAlerts(s),
        secondTick(s),
        watchLive(),
        highlightsTick(s),
        weatherTick(s),
        releaseAlert(s),
      ])
        // Last, so this minute's moves are sealed this minute.
        .then(async (done) => [...done, ...(await Promise.allSettled([sealActions(s)]))])
        .then((done) => done.forEach((d) => d.status === "rejected" && console.error("tick failed", d.reason)))
    );
  }
  if ("eventType" in event.requestContext) return socket(store, event as SocketEvent);
  return route(store, event as HttpEvent);
};
