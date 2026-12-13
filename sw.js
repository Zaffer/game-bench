const name = 'emberwake:assets-v3'
const assets = [
  './',
  './index.html',
  './style.css',
  './game.js',
  './world.js',
  './trystero.js',
  './manifest.webmanifest',
  './icon192.png',
  './icon.png',
  ...[
    'jersey.woff2',
    'scenery.png',
    'props.png',
    'units.png',
    'skills.png',
    'map.png',
    'bag.png',
    'coin.png',
  ].map((f) => './art/' + f),
]
const urls = new Set(assets.map((f) => new URL(f, self.location.href).href))
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(name)
      .then((c) => c.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith('emberwake:assets-') && k !== name) await caches.delete(k)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !urls.has(event.request.url)) return
  event.respondWith(
    caches.open(name).then(async (c) => (await c.match(event.request)) || fetch(event.request)),
  )
})
