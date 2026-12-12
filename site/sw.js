// The rank page has no service worker. This file is here because a game used to be served from
// the root of the site with its service worker at this address: browsers that still have that
// one fetch this file as its update, and it removes itself. Game files cached by it are kept,
// since the game (now in its own folder) uses the same cache.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.registration.unregister()));
