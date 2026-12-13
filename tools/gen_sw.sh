#!/bin/sh
# Regenerates sw.js with the current file list and a content hash as the cache version.
cd "$(dirname "$0")/.."
FILES=$(ls index.html style.css manifest.webmanifest game.json src/*.js lib/*.js assets/* | sed 's/.*/  ".\/&",/')
HASH=$(cat index.html style.css src/*.js | sha1sum | cut -c1-10)
cat > sw.js <<SW
// Service worker: offline cache for Lanternfall. Only touches caches prefixed with "lanternfall:".
const CACHE = 'lanternfall:${HASH}';
const FILES = [
  './',
${FILES}
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('lanternfall:') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true }).then((hit) => {
    const net = fetch(req).then((res) => { if (res && res.ok && new URL(req.url).pathname.startsWith(new URL(self.registration.scope).pathname)) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
SW
echo "sw.js written (cache lanternfall:${HASH})"
