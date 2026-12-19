// WRECKLIGHT service worker — cache-first with a versioned cache. Only touches caches prefixed "wrecklight:".
const VERSION = 'face67ea45';
const CACHE = 'wrecklight:static:' + VERSION;
const FILES = ["./","./atlas0.png","./atlas1.png","./atlas2.png","./atlas3.png","./fonts/pixelify-400.woff2","./fonts/pixelify-700.woff2","./fonts/silkscreen-400.woff2","./game.css","./game.js","./game.json","./icon-192.png","./icon-512.png","./icon-maskable.png","./index.html","./manifest.webmanifest"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('wrecklight:') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin || !url.pathname.startsWith(new URL('./', location.href).pathname)) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit;
    try { const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res; } catch (err) { const idx = await c.match('./'); if (idx && req.mode === 'navigate') return idx; throw err; }
  }));
});
