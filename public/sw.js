// Service worker for the installed (Home Screen) app.
// Network-first for everything same-origin so scores and write-ups are never
// stale; the cache is only a fallback when the phone is offline.
// /api/* (login, bets, suggestions) is never cached.
const CACHE = "ff-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  // Which version is live (AppUpdate.tsx): never an old answer.
  if (url.pathname === "/version.json") return;

  event.respondWith(
    // A page is always checked with the server: an old copy would ask for code files that are gone.
    fetch(req, req.mode === "navigate" ? { cache: "no-cache" } : undefined)
      .then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === "navigate") {
          const home = await caches.match("/");
          if (home) return home;
        }
        return Response.error();
      }),
  );
});

/**
 * Asks the site, if it's open on screen, to play a note's sound (NotificationSound.tsx). True once it has:
 * the notification is then shown silently, so there's one sound, not two. No answer in time (the page
 * is busy, sounds are off, or the phone hasn't let it play yet) leaves the phone's own sound.
 */
async function playedOnPage(sound, url, title) {
  const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const page = pages.find((p) => p.focused) || pages.find((p) => p.visibilityState === "visible");
  if (!page) return false;
  return new Promise((done) => {
    const line = new MessageChannel();
    line.port1.onmessage = (e) => done(e.data === true);
    setTimeout(() => done(false), 1000);
    page.postMessage({ type: "ff-sound", sound, url, title }, [line.port2]);
  });
}

// Notifications (src/lib/notify/config.ts says which ones are on).
self.addEventListener("push", (event) => {
  let note = {};
  try {
    note = event.data ? event.data.json() : {};
  } catch {}
  if (!note.title) return;
  event.waitUntil(
    playedOnPage(note.sound || "ding", note.url, note.title)
      .catch(() => false)
      .then((played) =>
        self.registration.showNotification(note.title, {
          body: note.body,
          icon: "/icons/icon-192.png",
          silent: played,
          data: { url: note.url || "/" },
        }),
      ),
  );
});

/** The same link, saying it was opened from a notification, so nothing pops up over it (ReleaseNotes.tsx). */
function fromNotification(url) {
  const u = new URL(url, self.location.origin);
  u.searchParams.set("from", "notification");
  return u.pathname + u.search + u.hash;
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data.url;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((pages) => {
      // Reuse the page if that site is already open (the league site and the beta are separate pages).
      const beta = (u) => new URL(u, self.location.origin).pathname.startsWith("/beta");
      const open = pages.find((p) => beta(p.url) === beta(url));
      if (!open) return self.clients.openWindow(fromNotification(url));
      // Already on that page: only the part after the # changes, so it doesn't load again.
      const page = (u) => new URL(u, self.location.origin).href.split("#")[0];
      return open
        .navigate(page(open.url) === page(url) ? url : fromNotification(url))
        .then((p) => (p || open).focus())
        .catch(() => self.clients.openWindow(fromNotification(url)));
    }),
  );
});
