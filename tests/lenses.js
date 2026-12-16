import {create,player,tick,action,target,party,maxHP} from '../dist/sim.js'
import {features,lamps,pool,shaft,ore,exitShaft,walkable} from '../dist/world.js'
import {links,readBeams} from '../dist/mine.js'
import assert from 'node:assert/strict'
let s=create(),a=s.players[0]
function use(f,offset=28,x=0){
 a.x=f.x+x;a.y=f.y+offset
 assert.equal(target(s,a)?.type,f.type)
 action(s,a,'use')
}
use(shaft,41)
assert.ok(a.y<-3100&&walkable(a.x,a.y,0))
use(ore[1],23)
assert.ok(s.p.gems===2)
use(ore[0],23)
assert.ok(s.p.gems===3)
a.x=31;a.y=-4396
for(let i=0;i<80;i++)tick(s,[{y:-1,dash:i===0}],1/120)
assert.ok(a.y>=-4414)
assert.deepEqual(readBeams({aims:[3,0,1,2]}),[3,0,2,3])
assert.deepEqual(readBeams({aims:[3,0,1,3]}),[3,0,3,3])
use(lamps[0],0,25)
assert.equal(links(s.p),0)
use(lamps[0],0,25)
assert.equal(links(s.p),0)
for(const [count,i] of [3,0,1,2].entries()){
 use(lamps[i],i===1||i===2?0:29,[0,-32,32,0][i])
 assert.equal(links(s.p),count+1)
 const saved=JSON.stringify(s.p)
 s=create(JSON.parse(saved));a=s.players[0]
 assert.equal(links(s.p),count+1)
}
a.x=34;a.y=-4396
for(let i=0;i<80;i++)tick(s,[{y:-1,dash:i===0}],1/120)
assert.ok(a.y<-4414)
use(pool,45)
assert.ok(s.angler)
const enemy=s.mobs.find(m=>m.kind==='maw')
// Last hit after the second dive, with its shell open. See angler.js for full fights.
Object.assign(enemy,{hp:1,dives:2,state:'stun',timer:1})
for(let i=0;i<60;i++)tick(s,[{flare:true}],1/120)
assert.ok(!s.angler&&s.p.prism)
s=create(JSON.parse(JSON.stringify(s.p)));a=s.players[0]
tick(s,[{flare:true}],1/120)
assert.equal(s.bolts.length,3)
use(exitShaft,-46)
assert.ok(a.y>-400&&walkable(a.x,a.y,0))
console.log('Cave traversal, gate, five save checks, gems and storm lens passed.')
