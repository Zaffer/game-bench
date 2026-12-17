import assert from 'node:assert/strict'
import {create,player,action,tick,target} from '../dist/sim.js'
import {projects,destinations,harbours,teaOf} from '../dist/works.js'
import {restoreProgress} from '../dist/storage.js'
import {board,garden,islands,walkable} from '../dist/world.js'
const s=create(),p=s.p,a=s.players[0]
p.scrap=30
for(const w of projects)action(s,a,w.key)
assert.equal(p.works,0)
Object.assign(a,{x:board.x,y:board.y+29})
assert.equal(target(s,a).type,'board')
for(const w of projects){action(s,a,w.key);action(s,a,w.key)}
assert.equal(p.works,7)
assert.equal(p.scrap,0)
p.fish=1;a.hp=20
action(s,a,'meal')
assert.equal(a.ward,32)
assert.equal(a.hp,100)
p.fish=1
action(s,a,'meal')
assert.equal(p.fish,1,'A full crew should keep the last fish')
a.inv=0
s.bolts.push({...a,side:false,n:18,time:.25,vx:0,vy:0})
tick(s,{},1/120)
assert.equal(a.ward,14)
assert.equal(a.hp,100)
a.inv=0
s.bolts.push({...a,side:false,n:21,time:.25,vx:0,vy:0})
tick(s,{},1/120)
assert.equal(a.ward,0)
assert.equal(a.hp,93)
const b=s.players[1]=player(1,p,{x:garden.x-30,y:garden.y})
assert.equal(target(s,b).type,'garden')
for(let i=0;i<3;i++){
 b.hp=65;b.drink=0;b.mp=0
 action(s,b,'tea'+i)
 tick(s,[{},{heal:true}],1/120)
 assert.equal(teaOf(p,0),0)
 assert.equal(teaOf(p,1),i)
 if(i===0)assert.equal(b.mp,100)
 if(i===1)assert.ok(b.haste)
 if(i===2)assert.ok(s.events.some(e=>e.type==='frost'))
}
assert.equal(destinations(p).length,0)
p.visited=islands.map((_,i)=>i)
p.west=p.east=true;p.tide=2
assert.equal(destinations(p).length,harbours.length)
for(const h of harbours){
 action(s,a,h.key);action(s,b,h.key)
 assert.equal(a.zone,h.zone)
 assert.equal(b.zone,h.zone)
 assert.ok(walkable(b.x,b.y,p.tide))
 assert.ok(a.x!==b.x||a.y!==b.y)
}
const restored=restoreProgress(p)
assert.equal(restored.works,7)
assert.equal(teaOf(restored,1),2)
console.log('Repairs, costs, guard, personal infusions, island travel and saved unlocks passed')
