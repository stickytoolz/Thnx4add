// thnx4add service worker: shows phone notifications (new comments, adds, mail, chat).
// It does not cache pages, so site updates still show up right away.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (err) { m = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(m.title || "thnx4add", {
    body: m.body || "Something new is waiting for you.",
    icon: "apple-touch-icon.png",
    badge: "apple-touch-icon.png",
    tag: m.tag || "thnx4add",
    renotify: true,
    data: { url: m.url || "#/home" },
  }));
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
