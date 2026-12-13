// Service worker: offline cache for Lanternfall. Only touches caches prefixed with "lanternfall:".
const CACHE = 'lanternfall:c9f25c4fc4';
const FILES = [
  './',
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/lantern.woff2",
  "./game.json",
  "./index.html",
  "./lib/trystero.min.js",
  "./manifest.webmanifest",
  "./src/actors.js",
  "./src/agent.js",
  "./src/audio.js",
  "./src/bosses.js",
  "./src/buildings.js",
  "./src/cards.js",
  "./src/combat.js",
  "./src/ending.js",
  "./src/entity.js",
  "./src/farm.js",
  "./src/fx.js",
  "./src/game.js",
  "./src/gfx.js",
  "./src/input.js",
  "./src/items.js",
  "./src/level.js",
  "./src/main.js",
  "./src/menus.js",
  "./src/mobs.js",
  "./src/net.js",
  "./src/objects.js",
  "./src/overworld.js",
  "./src/pets.js",
  "./src/player.js",
  "./src/render.js",
  "./src/rift.js",
  "./src/save.js",
  "./src/shops.js",
  "./src/siege.js",
  "./src/skills.js",
  "./src/spawns.js",
  "./src/state.js",
  "./src/story.js",
  "./src/terrain.js",
  "./src/title.js",
  "./src/ui.js",
  "./src/util.js",
  "./style.css",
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
