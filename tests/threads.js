import {create,tick} from '../dist/sim.js'
import {angle,D} from '../dist/world.js'
import {raid} from './packs.js'
import assert from 'node:assert/strict'
function starting(){
 const s=create(),a=s.players[0]
 const w=s.mobs.find(m=>m.kind==='wisp'),b=s.mobs.find(m=>m.kind==='crab')
 s.mobs=[w,b]
 for(const [i,m] of s.mobs.entries()){
   m.zone=0;m.x=m.homeX=67*(i?1:-1);m.y=m.homeY=55
 }
 a.x=0;a.y=95
 const step=(n=1,input={})=>{for(let j=0;j<n;j++)tick(s,[input],1/120)}
 step(30)
 assert.equal(b.guardedBy,w.id)
 assert.equal(w.tether,b.id)
 assert.equal(s.events.filter(e=>e.type==='weave').length,1)
 return {s,a,w,b,step}
}
{
 const {s,a,w,b,step}=starting()
 a.mp=0
 step(12,{dash:true,y:-1})
 assert(a.mp>25&&a.empower>0)
 assert(s.events.some(e=>e.type==='sever'))
 assert(!w.tether&&!b.guardedBy)
 assert(w.state==='stun'&&b.state==='stun')
 assert.equal(b.hp,b.max-35)
}
{
 const {s,a,w,b,step}=starting()
 w.hp=1
 step(54,{flare:true,aim:angle(a,w)})
 assert(!s.mobs.includes(w)&&b.hp<b.max&&!b.guardedBy)
}
{
 const {s,a,w,b,step}=starting()
 step(500)
 assert(!w.tether&&!b.guardedBy)
 assert(!s.events.some(e=>e.type==='sever'))
}
{
 const {s,a,w,b,step}=starting()
 s.mobs=[b]
 step()
 assert(!b.guardedBy)
}
{
 const s=create(),a=s.players[0],hound=s.mobs.find(m=>m.kind==='hound'),crab=s.mobs.find(m=>m.kind==='crab')
 s.mobs=[hound,crab]
 for(const [i,m] of s.mobs.entries()){
   Object.assign(m,{zone:0,x:i?45:-45,y:72,homeX:0,homeY:45,face:0,timer:.36,total:.36,state:i?'rest':'rush'})
 }
 a.y=125
 for(let j=0;j<32;j++)tick(s,[],1/120)
 assert(s.events.some(e=>e.type==='crash'))
 assert(hound.state==='stun'&&crab.state==='stun'&&crab.hp<crab.max)
}
for(const mode of ['pursue','counter']){
 const cases=[]
 for(let z of [1,3,5,12,16])for(let num of [1,2,4])for(let a of [1,3,5,7])cases.push(raid(z,mode,num,a))
 assert(cases.filter(r=>r.clear).length>=57,'Slow or stuck pack')
 assert(cases.reduce((n,r)=>n+r.simultaneous,0)<cases.reduce((n,r)=>n+r.intents,0)*.25)
}
console.log('Thread cuts, caster loss, expiry, cleanup, charge collision and 120 pack trials passed')
