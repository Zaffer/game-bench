// Offline-first PWA Service Worker for Ashen Crown (Shared-Origin Safe: strictly scoped to "ashen-crown:" caches)
const CACHE_PREFIX = 'ashen-crown:';
const CACHE_NAME = 'ashen-crown:cache-v2';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './game.json',
  './css/style.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './src/main.js',
  './src/core/math.js',
  './src/core/audio.js',
  './src/core/input.js',
  './src/core/save.js',
  './src/core/agent.js',
  './src/gfx/sprites.js',
  './src/gfx/renderer.js',
  './src/data/items.js',
  './src/data/skills.js',
  './src/data/enemies.js',
  './src/data/quests.js',
  './src/data/pets.js',
  './src/data/cards.js',
  './src/world/worldgen.js',
  './src/world/riftgen.js',
  './src/systems/combat.js',
  './src/systems/progression.js',
  './src/systems/activities.js',
  './src/systems/homestead.js',
  './src/systems/petSystem.js',
  './src/systems/cardGame.js',
  './src/systems/multiplayer.js',
  './src/ui/hud.js',
  './src/ui/modals.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  // Shared origin safety: ONLY delete caches owned by "ashen-crown:"
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // Only intercept requests within this game's relative scope
  if (!url.href.startsWith(self.registration.scope)) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
