// Shows price alerts as browser notifications. It does nothing else: no caching, no offline mode.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "Steam Value Checker", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(String(d.title || "Steam Value Checker").slice(0, 120), {
    body: String(d.body || "").slice(0, 240),
    icon: "/icon-192.png", badge: "/icon-192.png",
    // A tag only groups repeats of the same thing; renotify makes the replacement pop up instead of swapping in silently.
    tag: d.tag || undefined, renotify: Boolean(d.tag), data: { url: typeof d.url === "string" ? d.url : "/" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  let u = null;
  try { u = new URL(e.notification.data && e.notification.data.url || "/notifications", self.location.origin); } catch (err) { /* open the inbox */ }
  if (!u || !/^https?:$/.test(u.protocol)) u = new URL("/notifications", self.location.origin);
  // A store page or other site opens in a new tab; a page of the dashboard reuses an open dashboard tab.
  if (u.origin !== self.location.origin) { e.waitUntil(self.clients.openWindow(u.href)); return; }
  const url = u.pathname + u.search + u.hash;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.location.origin) && "focus" in c) return c.focus().then(w => (w || c).navigate(url)).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});
