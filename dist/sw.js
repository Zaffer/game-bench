const CACHE_PREFIX = 'cinderwake:';
const CACHE_NAME = 'cinderwake:cache-daa156b1';

const PRECACHE_URLS = [
  './',
  './index.html',
  './game.json',
  './manifest.webmanifest',
  './AGENTS.md',
  './icon-192.png',
  './icon-512.png',
  './assets/index-BMocn7iW.css',
  './assets/index-CzInN5qE.js',
  './assets/net-JJHPZ_AZ.js',
  './assets/three-BeLeNxYZ.js',
  './portraits/archon.webp',
  './portraits/lyra.webp',
  './portraits/maren.webp',
  './portraits/orin.webp',
  './portraits/pippin.webp',
  './portraits/sera.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(PRECACHE_URLS).catch((err) => {
        console.warn('[Cinderwake SW] Precache warning:', err);
      })
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Strictly scope all reads/writes to our own cinderwake: cache!
  // Network-first for HTML documents (prevents stale chunk hash mismatch after updates)
  if (req.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .open(CACHE_NAME)
            .then((c) => c.match(req, { ignoreSearch: true }).then((m) => m || c.match('./index.html')))
        )
    );
    return;
  }

  // Cache-first with background refresh for hashed assets & portraits
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              cache.put(req, res.clone());
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    )
  );
});
