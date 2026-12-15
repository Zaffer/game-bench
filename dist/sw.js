const key='emberwake-vale:da5fb2a5e7a2', files=["192.png","512.png","AGENTS.md","agent.js","atlas.js","atlas.png","audio.js","cinzel-license.txt","cinzel.woff2","depths.js","game.js","game.json","geography.js","ground.js","index.html","jersey-10-license.txt","jersey-10.woff2","locks.js","main.js","manifest.webmanifest","menu.js","net.js","pip.js","predict.js","render.js","stone.js","style.css","terrain-worker.js","tiles.js","ui.js","world.js"]
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('emberwake-vale:')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 const name=e.request.url.slice(self.registration.scope.length).split('?')[0]||'index.html'
 if(files.includes(name))e.respondWith(caches.open(key).then(async c=>await c.match(name)||fetch(e.request)))
})
