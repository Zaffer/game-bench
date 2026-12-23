// Offline play. Only ever touches caches that belong to this game.
const PRE = 'tenderhook:', V = PRE + '__VER__', CORE = __CORE__, REST = __REST__;
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(V); await Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'no-cache' })).catch(() => { }))); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  const page = r.mode === 'navigate' || /\/(index\.html|game\.js|style\.css)?$/.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(V); const key = u.origin + u.pathname;
    if (page) { try { const n = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(no, 3500))]); if (n && n.ok) { c.put(key, n.clone()); return n; } } catch { /* offline or slow */ } return (await c.match(key)) || (await c.match('./index.html')) || fetch(r); }
    const h = await c.match(key); if (h) return h; const n = await fetch(r); if (n.ok && n.status === 200 && n.type === 'basic') c.put(key, n.clone()); return n;
  })());
});
// Once the page is settled it asks for the voices and music too, a few at a time, so the whole game works offline.
self.addEventListener('message', e => { if (e.data !== 'warm') return; e.waitUntil((async () => { const c = await caches.open(V); const q = REST.slice(); const go = async () => { for (let u; (u = q.shift());) { if (!(await c.match(u))) await c.add(u).catch(() => { }); } }; await Promise.all([go(), go()]); })()); });
