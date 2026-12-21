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

// Notifications (off until NOTIFICATIONS_ENABLED in src/lib/notify/config.ts is true: nothing is sent before that).
self.addEventListener("push", (event) => {
  let note = {};
  try {
    note = event.data ? event.data.json() : {};
  } catch {}
  if (!note.title) return;
  event.waitUntil(self.registration.showNotification(note.title, { body: note.body, icon: "/icons/icon-192.png", data: { url: note.url || "/beta.html" } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data.url;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((pages) => {
      const open = pages.find((p) => new URL(p.url).pathname.startsWith("/beta"));
      return open ? open.navigate(url).then((p) => p && p.focus()) : self.clients.openWindow(url);
    }),
  );
});
