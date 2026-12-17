import assert from 'node:assert/strict'
import {create,player,fresh,tick,projectKeeper} from '../dist/sim.js'
import {entries,page} from '../dist/story.js'
import {coast} from '../dist/world.js'
import {restoreProgress} from '../dist/storage.js'
function passage(side,ward=false){
 const s=create()
 s.mobs=[]
 s.players=[
   player(0,s.p,{x:132*side,y:-123}),player(1,s.p,{x:85*side,y:-172}),
   player(2,s.p,{x:-415*side,y:-281}),player(3,s.p,{x:83*side,y:-97})
 ]
 if(ward)s.p.guards[3]=s.players[3].ward=32
 const step=(n,inputs=[])=>{
   for(let j=0;j<n;j++){
     tick(s,inputs,1/120)
     const d=s.dory
     if(d){
       assert(d.side===side)
       for(let dx of [-34,0,34])assert(coast(d.x+dx,d.y,0)<0)
     }
   }
 }
 return {s,step}
}
for(let side of [1,-1]){
 for(let answer of [true,false]){
   const {s,step}=passage(side,true)
   step(137)
   assert(s.dory&&!s.dory.answer)
   assert(!s.p.sighting)
   assert(s.events.some(e=>e.type==='lookout'))
   const predicted={...s.players[1]}
   projectKeeper(s,predicted,{flare:true})
   assert(!s.dory.answer)
   step(2,[{},{}, {flare:true}])
   assert(!s.dory.answer)
   if(answer){
     step(12,[{flare:true},{flare:true}])
     assert.deepEqual([24,24,0,32],s.p.guards)
     assert(s.dory.answer)
   }
   step(630)
   assert(!s.dory)
   assert.equal(s.events.filter(e=>e.type==='reply').length,1)
   const saved=restoreProgress(JSON.parse(JSON.stringify(s.p)))
   assert.equal(saved.sighting,answer?2:1)
   assert(entries(saved).includes('The empty coat'))
   assert.equal(page(saved,'The empty coat').includes('warm.'),answer)
   assert.equal(s.events.filter(e=>e.type==='lookout').length,answer?2:1)
 }
 const {s,step}=passage(side)
 step(605,[{flare:true}])
 assert(s.p.sighting===1)
 assert.equal(s.p.guards[0],0)
 s.p.sighting=0;s.p.west=true;s.p.tide=1
 step(5)
 assert(!s.dory)
}
assert(!entries(fresh()).includes('The empty coat'))
console.log('Dory stays afloat on both routes, answers once and records either choice. Remote prediction and repeated fire cannot answer.')
