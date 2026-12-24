// Keeps every part of the island that has been seen, so that the game also works in the back of a car.
//
// A file whose address tells its version (assets/name-hash.js, models/hero.mdl?v=hash) never changes: it is taken
// from the drawer first. The page itself is always asked for, so that a new version is found at once; without a net
// the last one is used. Old versions are thrown out by the game (src/core/offline.js).
const DRAWER = "pote-og-magi";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || e.request.headers.has("range")) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  e.respondWith(url.searchParams.has("v") || url.pathname.includes("/assets/") ? once(e) : latest(e, url.origin + url.pathname));
});

async function once(e) {
  const drawer = await caches.open(DRAWER),
    hit = await drawer.match(e.request.url);
  if (hit) return hit;
  const r = await fetch(e.request);
  if (r.status === 200) e.waitUntil(drawer.put(e.request.url, r.clone()).catch(() => {})); // no room: never mind
  return r;
}
async function latest(e, key) {
  const drawer = await caches.open(DRAWER),
    slow = new Promise((ok) => setTimeout(ok, 5000)),
    r = await Promise.race([fetch(e.request), slow]).catch(() => {});
  if (r?.status === 200) {
    e.waitUntil(drawer.put(key, r.clone()).catch(() => {}));
    return r;
  }
  // The page has only one place in the drawer, whatever was written after its address
  const hit = (await drawer.match(key)) ?? (e.request.mode === "navigate" ? await drawer.match(self.registration.scope) : null);
  return hit ?? r ?? fetch(e.request);
}
