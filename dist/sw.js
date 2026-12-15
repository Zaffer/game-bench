const key='emberwake-vale:06bbf1097523', files=["192.png","512.png","atlas.js","atlas.png","cinzel-license.txt","cinzel.woff2","game.js","game.json","ground.js","index.html","jersey-10-license.txt","jersey-10.woff2","main.js","manifest.webmanifest","render.js","style.css","ui.js","world.js"]
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('emberwake-vale:')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 const name=e.request.url.slice(self.registration.scope.length).split('?')[0]||'index.html'
 if(files.includes(name))e.respondWith(caches.open(key).then(async c=>await c.match(name)||fetch(e.request)))
})
