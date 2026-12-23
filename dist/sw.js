const version = 'wakefall:6'
const files = [
  './',
  'index.html',
  'game.json',
  'manifest.webmanifest',
  'style.css',
  'main.js',
  'audio.js',
  'draw.js',
  'online.js',
  'flight.js',
  'story.js',
  ...['crypto', 'strategy', 'peer', 'room', 'utils', 'torrent'].map((s) => 'rtc/' + s + '.js'),
  ...[
    'body.woff2',
    'heading.woff2',
    'title.svg',
    'crew.webp',
    'flotilla.webp',
    'hangar.webp',
    'homecoming.webp',
    'cover.webp',
    'orbit.webp',
    'graveyard.webp',
    'eclipse.webp',
    'icon.png',
    'small.png',
  ].map((s) => 'art/' + s),
]
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (let name of await caches.keys())
        if (name.startsWith('wakefall:') && name !== version) await caches.delete(name)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return
  e.respondWith(
    fetch(e.request).catch(
      async () =>
        (await (await caches.open(version)).match(e.request, { ignoreSearch: true })) || Response.error(),
    ),
  )
})
