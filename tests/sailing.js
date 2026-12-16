import {underway,ports,bounds,seaTarget} from '../dist/sail.js'
import {D,boathouse,walkable,angle,rng} from '../dist/world.js'
import {create,player,tick,action,target,projectKeeper} from '../dist/sim.js'
import {restoreProgress} from '../dist/storage.js'
import assert from 'node:assert/strict'

const dt=1/120
const s=create(),p=s.p,a=s.players[0]
Object.assign(a,{x:boathouse.x,y:boathouse.y})
assert.notEqual(target(s,a)?.type,'shed')
Object.assign(p,{east:true,west:true,tide:2,won:true,pip:1,follows:true})
for(let i=1;i<4;i++)s.players[i]=player(i,p,a)
for(const b of s.players){
 assert.equal(target(s,b).type,'shed')
 action(s,b,'use')
 assert(b.boat&&underway(b.x,b.y))
}
const controls=s.players.map((b,i)=>({x:i%2?.2:-.16,y:1}))
for(let i=0;i<72;i++)tick(s,controls,dt)
assert(s.fox.aboard)
assert.deepEqual(p.visited,[0])
for(let i=0;i<4;i++){
 const b=s.players[i],projected={...b},copy=JSON.stringify(s)
 projectKeeper(s,projected,{x:1,y:1,dash:true})
 assert.equal(JSON.stringify(s),copy)
 tick(s,{[i]:{x:1,y:1,dash:true}},dt)
 assert.equal(b.x,projected.x)
 assert.equal(b.y,projected.y)
 assert(b.boost)
}
for(const b of s.players.slice(1)){
 action(s,b,'home')
 assert(!b.boat&&walkable(b.x,b.y,2))
}
for(const h of ports.slice(1)){
 let landed=0
 for(let i=0;i<1440;i++){
   const dir=i*Math.PI/720
   let r=h.r
   for(;r<h.r+100;r++){
     const x=h.x+r*Math.cos(dir),y=h.y+r*Math.sin(dir)
     if(!underway(x,y))continue
     const landing=seaTarget({x,y,boat:true})
     assert.equal(landing?.zone,h.zone)
     assert(walkable(landing.x,landing.y,2))
     const back=seaTarget(landing)
     assert(back&&underway(back.x,back.y))
     landed++;break
   }
 }
 assert.equal(landed,1440)
}
function drive(b,h){
 for(let i=0;i<4200;i++){
   const dest=target(s,b)
   if(dest?.zone===h.zone){action(s,b,'use');tick(s,{},dt);return}
   let dir=angle(b,h)
   // Give Widow’s Strand and Lantern Reach some sea room.
   if(b.y<681&&b.y>330&&h.zone&&b.x>-149&&b.x<135)dir=Math.PI/2
   tick(s,{[b.id]:{x:Math.cos(dir),y:Math.sin(dir),dash:!b.roll}},dt)
   assert(underway(b.x,b.y))
   s.events.length=0
 }
 throw Error('Could not reach '+h.name+' at '+[b.x,b.y])
}
for(const h of ports.slice(1)){
 action(s,a,h.key)
 assert.equal(a.course,h.zone)
 drive(a,h)
 assert(!a.boat&&a.zone===h.zone)
 assert(p.visited.includes(h.zone))
 assert(!s.fox.aboard)
 action(s,a,'home')
 Object.assign(a,{x:boathouse.x,y:boathouse.y})
 action(s,a,'use')
 assert(a.boat)
}
const rand=rng(590)
for(let i=0;i<3200;i++){
 let dx=rand()*2-1,dy=rand()*2-1
 for(let j=0;j<7;j++){
   tick(s,[{x:dx,y:dy,dash:rand()<.04,flare:rand()<.02,hit:rand()<.06}],dt)
   assert(a.boat&&underway(a.x,a.y))
 }
 s.events.length=0
}
p.works=2
action(s,a,'passage19')
assert.equal(a.zone,19)
assert(!a.boat&&walkable(a.x,a.y,2))
assert.deepEqual(restoreProgress(p).visited,p.visited)
console.log('Four boats, prediction, 7200 shore transfers, signal mast and 22400 helm inputs passed')
