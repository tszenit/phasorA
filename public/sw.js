/* Offline shell. Pages: network first. Hashed files: cache first. The chat API is never cached. */
const CACHE = "phasora-2";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.add("./"))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  const save = (key, response) => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
    return response;
  };
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).then((r) => save("./", r)).catch(() => caches.match("./").then((r) => r ?? Response.error())));
  else if (url.pathname.includes("/assets/")) e.respondWith(caches.match(e.request).then((r) => r ?? fetch(e.request).then((x) => save(e.request, x))));
});
