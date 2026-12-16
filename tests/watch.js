// Resume the defence from a saved town after each distinct wave.
import {create,action,tick} from '../dist/sim.js'
import {features,braziers} from '../dist/world.js'
import assert from 'node:assert/strict'
function resume(p){
 const s=create(JSON.parse(JSON.stringify(p))),a=s.players[0]
 Object.assign(a,{x:features[3].x,y:features[3].y+48})
 action(s,a,'use')
 return s
}
function finishWave(s){
 for(let i=0;i<200;i++)tick(s,{},1/120)
 assert.ok(s.mobs.some(m=>m.group==='west'))
 s.mobs=s.mobs.filter(m=>m.group!=='west')
 tick(s,{},1/120)
}
let s=create(),a=s.players[0]
s.mobs=s.mobs.filter(m=>m.zone!==2)
Object.assign(a,{x:features[3].x,y:features[3].y+48})
action(s,a,'use')
assert.equal(s.west,1)
finishWave(s)
assert.equal(s.p.watch,2)
a.hp=0;a.down=12
for(let i=0;i<300;i++)tick(s,{},1/120)
assert.equal(s.west,0)
for(const f of braziers){
 s=resume(s.p);a=s.players[0]
 assert.equal(s.west,2)
 Object.assign(a,{x:f.x,y:f.y+23})
 action(s,a,'use')
 assert.ok(s.p.fires.includes(f.id))
}
finishWave(s)
assert.equal(s.p.watch,3)
s=resume(s.p)
assert.equal(s.west,3)
finishWave(s)
assert.ok(s.p.west)
assert.equal(s.p.tide,1)
s=resume(s.p)
assert.equal(s.west,0)
console.log('West wave, fire and siren checkpoints restored')
