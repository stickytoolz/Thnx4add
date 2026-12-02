// thnx4add service worker: shows phone notifications (new comments, adds, mail, chat).
// It does not cache pages, so site updates still show up right away.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// The red number on the Home Screen icon: +1 for each notification, cleared when the app opens.
const BADGE_CACHE = "t4a-badge";
async function badgeCount(change) {
  const cache = await caches.open(BADGE_CACHE);
  const old = await cache.match("/__badge");
  const n = change === null ? 0 : Math.max(0, (old ? Number(await old.text()) || 0 : 0) + change);
  await cache.put("/__badge", new Response(String(n)));
  // only set the number here (on a new notification); the open app clears it itself
  // (iPhone/iPad Home Screen apps only: that's where the red number lives)
  const ua = self.navigator.userAgent;
  const apple = /iPhone|iPad|iPod|Macintosh/.test(ua) && /AppleWebKit/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Android/.test(ua);
  if (apple && change !== null && n > 0) {
    try { await self.navigator.setAppBadge?.(n); } catch (err) { /* badges not supported here */ }
  }
  return n;
}

self.addEventListener("message", (e) => {
  if (e.data && e.data.clearBadge) e.waitUntil(badgeCount(null));
});

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (err) { m = { body: e.data && e.data.text() }; }
  e.waitUntil(badgeCount(1).then(() => self.registration.showNotification(m.title || "thnx4add", {
    body: m.body || "Something new is waiting for you.",
    icon: "apple-touch-icon.png",
    badge: "apple-touch-icon.png",
    tag: m.tag || "thnx4add",
    renotify: true,
    data: { url: m.url || "#/home" },
  })));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const hash = (e.notification.data && e.notification.data.url) || "#/home";
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if ("focus" in c) {
        await c.focus();
        c.postMessage({ goto: hash });
        return;
      }
    }
    await self.clients.openWindow("./" + hash);
  })());
});

// Always check thnx4add's own files for a newer version, so updates show up right away
// (even in the Home Screen app). Unchanged files come back as a tiny "still the same" reply.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(new Request(req.url, { cache: "no-cache", credentials: "same-origin" })).catch(() => fetch(req))
  );
});
