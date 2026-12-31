/* Offline app. Pages: network first. Built files: cache first, all of them stored on the first visit. The chat API is never cached. */
/* The build fills in both: the list of files, and a name that changes with them. */
const FILES = [];
const CACHE = "phasora-dev";
self.addEventListener("install", (e) => {
  // The page itself must be stored; a file that fails now is stored the first time it is used
  e.waitUntil(caches.open(CACHE).then((c) => c.add("./").then(() => Promise.allSettled(FILES.map((f) => c.add(f))))));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  // The version before this one stays, so a tab that is still open can load its remaining parts
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).slice(0, -1).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  const save = (key, response) => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
    return response;
  };
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).then((r) => save("./", r)).catch(() => caches.open(CACHE).then((c) => c.match("./")).then((r) => r ?? Response.error())));
  else if (url.pathname.includes("/assets/")) e.respondWith(caches.match(e.request).then((r) => r ?? fetch(e.request).then((x) => save(e.request, x))));
});
