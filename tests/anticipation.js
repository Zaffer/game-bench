import {create,tick} from '../dist/sim.js'
import {D,angle} from '../dist/world.js'
import assert from 'node:assert/strict'
function stage(kind,dist=140){
 const s=create(),a=s.players[0],m=s.mobs.find(m=>m.kind===kind)
 s.mobs=[m]
 Object.assign(a,{x:0,y:92,mp:99})
 Object.assign(m,{x:0,y:a.y-dist,homeX:0,homeY:a.y-dist,zone:0,state:'hunt',timer:.1,face:Math.PI/2})
 function skip(n=1,input={}){
   while(n-->0)tick(s,[input],1/120)
 }
 return {s,m,a,skip}
}
for(const kind of ['heron','hound']){
 const {s,m,a,skip}=stage(kind)
 skip(3,{flare:true})
 assert.equal(m.state,'sidestep')
 skip(47)
 assert(Math.abs(m.x)>27)
 assert.equal(m.hp,m.max)
 skip(27)
 skip(1,{flare:true,aim:angle(a,m)})
 skip(114)
 assert(m.hp<m.max)
 const short=stage(kind,34)
 short.skip(1,{flare:true})
 short.skip(30)
 assert(short.m.hp<short.m.max)
 assert(!short.m.dodgeAt)
}
for(const parry of [false,true]){
 const {s,m,a,skip}=stage('crab')
 skip(1,{flare:true})
 skip(70)
 assert.equal(m.state,'cover')
 assert.equal(m.hp,m.max)
 const b=s.bolts[0]
 assert(!b.side&&b.returned)
 while(D(a,b)>36&&b.time>0)skip()
 skip(1,{hit:parry})
 skip(94)
 if(parry){
   assert.equal(a.hp,100)
   assert(m.hp<m.max)
   assert(s.events.some(e=>e.type==='parry'))
 }else assert.equal(a.hp,88)
}
{
 const {s,a,m,skip}=stage('crab')
 skip(1,{flare:true})
 skip(26)
 Object.assign(a,{x:0,y:m.y-39,cast:0})
 skip(1,{flare:true})
 skip(18)
 assert.equal(m.max-m.hp,28)
}
console.log('Long shots readable, short shots land, sidesteps cool down, rear fire lands and a reflected flare can be returned')
