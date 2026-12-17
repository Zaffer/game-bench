import {boxes,finds,cabinBits,hasAnchor,salvage} from '../dist/salvage.js'
import {fresh,create,tick,action,active,runeOf,player,target} from '../dist/sim.js'
import {anchorStep,dropAnchor,caught} from '../dist/anchor.js'
import {restoreProgress} from '../dist/storage.js'
import {boostTime} from '../dist/sail.js'
import {D,walkable} from '../dist/world.js'
import assert from 'node:assert/strict'
assert.equal(boxes.length,9)
assert.equal(new Set(finds.map(f=>f.name)).size,9)
for(let bits=0;bits<512;bits++){
 const record={...fresh(),tide:2,east:true,west:true,rune:3,charms:{1:3},
  open:[...boxes.filter((f,i)=>bits&1<<i).flatMap(b=>[b.id,b.id]),-1,0,1,777]}
 const p=restoreProgress(record)
 assert.equal(cabinBits(p),bits)
 assert.equal(hasAnchor(p),bits===511)
 assert.equal(p.rune,bits===511?3:0)
 assert.equal(p.charms[1],bits===511?3:0)
}
const s=create({...fresh(),tide:2,east:true,west:true}),a=s.players[0]
s.players[1]=player(1,s.p)
const {p}=s
for(const [i,box] of boxes.entries()){
 Object.assign(a,{x:box.x,y:box.y+24})
 assert.equal(target(s,a),box)
 action(s,a,'use')
 const before=JSON.stringify(p)
 salvage(s,s.players[1],box)
 assert.equal(JSON.stringify(p),before)
 assert.equal(p.open.length,i+1)
 assert.equal(cabinBits(p),(2<<i)-1)
}
assert.equal(p.herbs,4)
assert.equal(p.scrap,30)
assert.equal(boostTime(p),1.32)
assert.equal(s.events.filter(e=>e.type==='find').length,9)
assert.equal(cabinBits(restoreProgress(p)),511)
const s2=create(restoreProgress(p)),b=s2.players[0]
b.hp=19
tick(s2,[{heal:true}],1/120)
assert.equal(b.hp,77)
assert.equal(b.drink,.42)
for(let i=0;i<3;i++)action(s2,b,'cycle')
assert.equal(runeOf(s2.p,b.id),3)
const [crab,hound]=s2.mobs
s2.mobs=[crab,hound]
Object.assign(crab,{x:59,y:26,homeX:59,homeY:26,state:'stun',timer:11})
Object.assign(hound,{x:55,y:104,homeX:55,homeY:104,state:'stun',timer:11})
s2.p.prism=true
tick(s2,[{flare:true}],1/120)
assert.equal(s2.bolts.filter(b=>b.anchor).length,1)
action(s2,b,'cycle')
assert.equal(runeOf(s2.p,b.id),0)
for(let j=0;j<30;j++)tick(s2,[],1/120)
assert.equal(s2.eddies.length,1)
const q=s2.eddies[0],far=D(hound,q)
dropAnchor(s2,{x:0,y:30,source:0})
assert.equal(s2.eddies.length,1,'One anchor per keeper')
assert.equal(caught(s2,{x:q.x+45,y:q.y}),false)
assert.equal(caught(s2,{x:q.x+41,y:q.y}),true)
s2.bolts=[{x:q.x+4,y:q.y,vx:-140,vy:0,n:22,time:1,side:false}]
tick(s2,[],1/120)
assert.equal(s2.bolts.length,0)
for(let j=0;j<75;j++)tick(s2,[],1/120)
assert(D(hound,q)<far*.6,[D(hound,q),far])
assert(walkable(hound.x,hound.y,2,6))
for(let state of ['wind','haul','rush','dive','submerge']){
 Object.assign(crab,{x:76,y:27,state})
 anchorStep(s2,1/120,active)
 assert.equal(crab.x,76)
}
for(let j=0;j<98;j++)anchorStep(s2,1/120,active)
assert.equal(s2.eddies.length,0)
console.log('All 512 salvage subsets and malformed duplicates, nine finds, unique grants, flare ownership, pull and block passed')
