import assert from 'node:assert/strict'
import {create,action,tick,target,player} from '../dist/sim.js'
import {D,features,walkable} from '../dist/world.js'
const s=create(),p=s.p,a=s.players[0],fox=s.fox
function frames(n,input={}){
 for(let j=0;j<n;j++)tick(s,[input],1/120)
}
a.x=-51;a.y=65
assert.equal(target(s,a).type,'fox')
action(s,a,'use');assert.equal(p.pip,1)
frames(500,{x:-.75,y:-.66})
assert.ok(D(a,fox)<200)
const herb=features.find(f=>f.type==='herb')
a.x=herb.x;a.y=herb.y
frames(200)
assert.ok(p.herbs>2)
const m=s.mobs.find(m=>m.kind==='crab'&&m.hp>0)
a.x=m.x+23;a.y=m.y
m.hp=m.max=m.base=300
frames(200,{hit:true})
assert.ok(p.pip&2)
assert.ok(fox.cool>0)
p.fish=1
action(s,a,'share')
assert.equal(p.trick,2)
assert.equal(p.pip,7);assert.equal(p.fish,0)
a.hp=16
frames(120)
assert.ok(a.hp>16);assert.ok(fox.recover>0)
action(s,a,'lesson0')
assert.equal(p.trick,0)
action(s,a,'recall')
frames(120)
assert.ok(!p.follows&&D(fox,{x:-62,y:72})<18)
const loaded=create(JSON.parse(JSON.stringify(p)))
assert.equal(loaded.p.pip,7);assert.ok(!loaded.p.follows)
const crew=create(),lead=crew.players[0]
lead.x=-51;lead.y=65
action(crew,lead,'use')
crew.p.fish=1
action(crew,lead,'share')
const {mark}=await import('../dist/pip.js')
mark(crew,lead,crew.mobs[0])
assert.equal(crew.p.pip,7)
assert.equal(crew.p.trick,2)
console.log('Pip passed · three lessons, tracking, pounce, rescue, resting and save.')
