// Wickbound service worker: makes the game playable offline.
// Network-first, so an online player always gets the newest files; the cache is only the fallback.
const CACHE = 'wickbound-v1';
const SLOW_MS = 4000; // on a very slow connection, answer from the cache after this long

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.add('./')).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('wickbound-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Pages are stored without their query string (?continue, ?agent=1 … all serve the same document).
const keyFor = (req) => { if (req.mode !== 'navigate') return req; const u = new URL(req.url); u.search = ''; u.hash = ''; return u.href; };

async function fromNetwork(req, cache) {
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') cache.put(keyFor(req), res.clone()).catch(() => {});
  return res;
}
async function respond(req) {
  const cache = await caches.open(CACHE);
  const net = fromNetwork(req, cache);
  const cached = () => cache.match(keyFor(req));
  let timer;
  const slow = new Promise((r) => { timer = setTimeout(() => r(null), SLOW_MS); });
  try {
    const first = await Promise.race([net, slow]);
    if (first) return first;
    net.catch(() => {});
    return (await cached()) || (await net);
  } catch (err) {
    const hit = await cached();
    if (hit) return hit;
    throw err;
  } finally { clearTimeout(timer); }
}
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(respond(req));
});

// The page reports every file it loaded, so the cache is complete after the very first visit
// without a hand-maintained file list.
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (!Array.isArray(d.cache)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    let ok = 0;
    await Promise.all(d.cache.map(async (u) => {
      try {
        if (new URL(u).origin !== self.location.origin) return;
        if (await cache.match(u)) { ok++; return; }
        const res = await fetch(u);
        if (res.ok) { await cache.put(u, res); ok++; }
      } catch (err) { /* offline or missing: skip */ }
    }));
    if (e.source) e.source.postMessage({ offlineReady: ok === d.cache.length, files: ok });
  })());
});
