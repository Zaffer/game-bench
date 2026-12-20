/* Gloamwick service worker.
 * The origin is shared with other games: this worker only ever touches Cache Storage entries whose name
 * starts with "gloamwick:" and only answers requests inside its own (relative) scope.
 * tools/build.ts stamps 57c7bed13e9609fb (content hash of the build) and the precache list.
 */
'use strict';
const PREFIX = 'gloamwick:';
const BUILD_ID = '57c7bed13e9609fb';
const CACHE = PREFIX + BUILD_ID;
/** Scope-relative URLs of the app shell + assets (injected at build time). */
const PRECACHE = ["./assets/atlas.json","./assets/atlas.png","./assets/fonts/pixelify-sans-latin-400-normal.woff2","./assets/fonts/pixelify-sans-latin-600-normal.woff2","./assets/fonts/pixelify-sans-latin-700-normal.woff2","./assets/fonts/silkscreen-latin-400-normal.woff2","./assets/fonts/silkscreen-latin-700-normal.woff2","./assets/fonts/vt323-latin-400-normal.woff2","./game.js","./icons/favicon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.webmanifest","./ui.css"];
/** Must be cached or the install fails; everything else is best-effort and filled in lazily. */
const CORE = ['./index.html', './game.js'];
const NETWORK_TIMEOUT_MS = 4000;

const SCOPE = self.registration.scope;                       // e.g. https://host/games/gloamwick/
const abs = (rel) => new URL(rel, SCOPE).href;
const INDEX_URL = abs('./index.html');
const ASSETS_URL = abs('./assets/');

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const list = PRECACHE.filter((u) => u !== '__PRECACHE__');
    const urls = list.length ? list : CORE;
    await Promise.all(urls.map(async (rel) => {
      try {
        // cache:'reload' bypasses the HTTP cache so a new build never precaches stale files
        const res = await fetch(new Request(abs(rel), { cache: 'reload' }));
        if (!res.ok) throw new Error(rel + ' -> HTTP ' + res.status);
        await cache.put(abs(rel), res);
      } catch (err) {
        if (CORE.includes(rel)) throw err;
        console.warn('[gloamwick/sw] precache skipped:', rel, String(err));
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    // ONLY our own, older caches. Never anything belonging to another game on this origin.
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function putInCache(request, response) {
  if (!response || !response.ok || response.type !== 'basic') return;
  try { const cache = await caches.open(CACHE); await cache.put(request, response); } catch (_) { /* quota: carry on uncached */ }
}

async function fromCache(request, isIndex) {
  const cache = await caches.open(CACHE);
  if (isIndex) return cache.match(INDEX_URL);              // "./", "./index.html", "./index.html?agent=1" ...
  return cache.match(request, { ignoreSearch: true });
}

/** Assets are immutable within a build: answer from the cache, fall back to the network once. */
async function cacheFirst(request) {
  const hit = await fromCache(request, false);
  if (hit) return hit;
  const res = await fetch(request);
  putInCache(request, res.clone());
  return res;
}

/** Shell (index.html, game.js, css, manifest): fresh when online so updates arrive, cached when not. */
async function networkFirst(request, isIndex) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), NETWORK_TIMEOUT_MS);
  try {
    const res = await fetch(request, { cache: 'no-cache', signal: ctl.signal });
    clearTimeout(timer);
    if (res.type === 'opaqueredirect') return res;
    if (res.ok) { putInCache(isIndex ? INDEX_URL : request, res.clone()); return res; }
    return (await fromCache(request, isIndex)) || res;
  } catch (err) {
    clearTimeout(timer);
    const hit = await fromCache(request, isIndex);
    if (hit) return hit;
    if (ctl.signal.aborted) return fetch(request);   // slow, not offline, and nothing cached: wait it out
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // other origins: not ours
  if (!url.href.startsWith(SCOPE)) return;                   // other games / the site root: not ours
  if (req.headers.has('range')) return;
  const bare = url.origin + url.pathname;
  const isIndex = bare === SCOPE || bare === INDEX_URL;
  if (!isIndex && req.mode !== 'navigate' && url.href.startsWith(ASSETS_URL)) event.respondWith(cacheFirst(req));
  else event.respondWith(networkFirst(req, isIndex));
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'gloamwick:skipWaiting') self.skipWaiting();
  else if (data.type === 'gloamwick:version' && event.ports && event.ports[0]) event.ports[0].postMessage({ build: BUILD_ID, cache: CACHE });
});
