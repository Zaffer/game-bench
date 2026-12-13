'use strict';
const prefix='brasswake:', cacheName=prefix+'offline-252a66410f';
const files=["./", "./index.html", "./style.css", "./game.js", "./duel.js", "./manifest.webmanifest", "./game.json", "./assets/aerie.webp", "./assets/blade.png", "./assets/book.png", "./assets/coin.png", "./assets/compass.png", "./assets/dash.png", "./assets/drone.png", "./assets/fox.png", "./assets/grove.webp", "./assets/icon-192.png", "./assets/icon-512.png", "./assets/mara.png", "./assets/pack.png", "./assets/pip.png", "./assets/pixel.ttf", "./assets/portrait.webp", "./assets/reach.webp", "./assets/shard.png", "./assets/smith.png", "./assets/spark.png", "./assets/tonic.png", "./assets/vendor/trystero-peer.js", "./assets/warden.png", "./assets/wren.png"];
const urls=new Set(files.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',event=>{event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!urls.has(event.request.url))return;
 event.respondWith(caches.open(cacheName).then(cache=>cache.match(event.request)).then(hit=>hit||fetch(event.request)));
});
