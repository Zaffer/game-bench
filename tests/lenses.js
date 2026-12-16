import {create,player,tick,action,target,party,maxHP} from '../dist/sim.js'
import {features,lamps,pool,shaft,ore,exitShaft,walkable} from '../dist/world.js'
import {links} from '../dist/mine.js'
import assert from 'node:assert/strict'
let s=create(),a=s.players[0]
function use(f,offset=28){
 a.x=f.x;a.y=f.y+offset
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
for(let i=0;i<4;i++){
 for(let j=0;j<[2,1,2,3][i];j++)use(lamps[i])
 assert.equal(links(s.p),i+1)
 const saved=JSON.stringify(s.p)
 s=create(JSON.parse(saved));a=s.players[0]
 assert.equal(links(s.p),i+1)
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
