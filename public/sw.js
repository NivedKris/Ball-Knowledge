/* Ball Knowledge service worker: offline play and fast repeat loads.
 * - App code (/_next/static), icons, fonts, players, audio: cache first (they're versioned or never change).
 * - Player data (/data/*.json): stale-while-revalidate, so a new dataset arrives on the next visit.
 * - Pages and in-app navigations: network first, cached copy when offline.
 * - Live football (/api/live/*): always network, never cached here (the server caches it).
 * Bump VERSION to drop old caches. */
const VERSION = "bk-v1";
const STATIC = `${VERSION}-static`;
const DATA = `${VERSION}-data`;
const PAGES = `${VERSION}-pages`;
const MEDIA = `${VERSION}-media`;
const PRECACHE = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const cacheFirst = async (req, name) => {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(name)).put(req, res.clone());
  return res;
};

const staleWhileRevalidate = async (req, name) => {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || fresh;
};

const networkFirst = async (req, name) => {
  const cache = await caches.open(name);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || (await cache.match("/")) || Response.error();
  }
};

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // video, CDNs: the browser's own cache handles them
  const p = url.pathname;
  if (p.startsWith("/api/")) return; // live data and share cards: always fresh
  if (req.headers.has("range")) return; // media seeking
  if (p.startsWith("/_next/static/") || p.startsWith("/icons/") || p.startsWith("/players/") || p.startsWith("/flags/") || p.startsWith("/crests/") || p.startsWith("/audio/"))
    return event.respondWith(cacheFirst(req, STATIC));
  if (p.startsWith("/_next/image")) return event.respondWith(cacheFirst(req, MEDIA));
  if (p.startsWith("/data/")) return event.respondWith(staleWhileRevalidate(req, DATA));
  if (req.mode === "navigate" || req.headers.get("RSC") === "1") return event.respondWith(networkFirst(req, PAGES));
});
