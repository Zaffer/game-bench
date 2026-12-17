const cacheName='brinewake:58'
const files=['./','./index.html','./main.js','./garden.js','./orrery.js','./celestial.js','./sluices.js','./blooms.js','./tides.js','./miniatures.js','./cards.css','./tearoom.js','./cardtable.js','./satchel.js','./wharf.js','./forge.js','./storage.js','./style.css','./world.js','./sim.js','./hammer.js','./foundry.js','./steam.js','./fencing.js','./plum.js','./verse.js','./loom.js','./atelier.js','./salvage.js','./cabin.js','./collection.js','./anchor.js','./sail.js','./regatta.js','./buoys.js','./tokens.js','./watch.js','./tempest.js','./weather.js','./nacre.js','./moths.js','./sanctuary.js','./seals.js','./southern.png','./vessels.js','./sea.js','./packs.js','./terrain.js','./combat.js','./crescent.js','./impact.js','./court.js','./reel.js','./resonance.js','./hearth.js','./captain.js','./apparition.js','./dory.js','./calling.js','./edda.js','./warnings.js','./raster.js','./tiles.js','./narrows.js','./render.js','./breeze.js','./actors.js','./icons.js','./panels.js','./input.js','./bindings.js','./sound.js','./rtc.js','./net.js','./pip.js','./mine.js','./fishing.js','./hud.js','./charts.js','./gullhaven.js','./ferry.js','./works.js','./landfall.png','./story.js','./vignettes.js','./game.json','./coast.png','./harbour.png','./outposts.png','./icon192.png','./icon512.png','./Cinzel.ttf','./Barlow.ttf','./manifest.webmanifest']
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('brinewake:')&&k!==cacheName)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return
 event.respondWith(caches.open(cacheName).then(async c=>(await c.match(event.request,{ignoreSearch:true}))||fetch(event.request)))
})
