const CACHE = "blockcity-v1";
self.addEventListener("install", (e) => {
  e.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.pathname.includes("/api/") || url.pathname.includes("/download")) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
