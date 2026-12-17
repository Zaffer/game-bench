import {fresh,player,create,tick,action,target,party,objective} from '../dist/sim.js'
import {ray,rod,spireReach,spires,center} from '../dist/tempest.js'
import {restoreProgress} from '../dist/storage.js'
import {D,angle} from '../dist/world.js'
import {worn} from '../dist/tokens.js'
import assert from 'node:assert/strict'
function trial(seats=1,gear=2,tactic='bait',squalls=0){
 const p={...fresh(),tide:2,east:true,west:true,won:true,lantern:true,depth:1,glass:gear,coat:gear,arms:gear,squalls}
 const s=create(p),a=s.players[0]
 Object.assign(a,{x:0,y:3155,zone:20})
 for(let i=1;i<seats;i++)s.players[i]=player(i,p,a)
 assert.equal(target(s,a).type,'shrine')
 action(s,a,'use')
 assert(s.storm)
 const state={time:0,marks:0,health:0,hurt:0}
 let states=[]
 function play(b){
   const m=ray(s)
   const r=rod(m,b)
   let move=[],stick,run=0,dash=false,hit=true,flare=true
   if(!m)return{}
   if(tactic==='bait'||tactic==='stand'||tactic==='run'){
     hit=flare=!m.charged
     const spot=m.charged?r:m.state==='fall'?m.end:m
     if(!spot)throw Error('no target')
     if(m.state==='strike'&&D(m.focus,b)<66&&tactic!=='stand'){
       stick=angle(b,center);dash=tactic==='bait'&&m.timer<.42
       run=1
     }else if(m.state==='spin'&&tactic==='bait'){
       stick=angle(b,m);run=Number(D(b,m)>22)
     }else if(D(b,spot)>(m.charged?34:47)){
       stick=angle(b,spot);run=1
       dash=m.charged&&D(b,spot)>118&&m.state!=='strike'
     }
   }else if(tactic==='pursuit'){
     if(D(b,m)>52){stick=angle(b,m);run=1}
   }
   return {x:run?Math.cos(stick):0,y:run?Math.sin(stick):0,hit,flare,heal:b.hp<66,dash}
 }
 const boss=ray(s)
 while(s.storm&&s.t<144){
   tick(s,party(s).map(play),1/120)
   if(boss.state!==states.at(-1)?.[0])states.push([boss.state,Math.round(s.t*10)/10,Math.round(boss.hp),Math.round(a.hp)])
   state.marks+=s.events.filter(e=>e.type==='snap').length
   state.hurt+=s.events.filter(e=>e.type==='hurt').length
   s.events.length=0
 }
 state.health=Math.round(boss.hp)
 state.time=Math.round(s.t)
 state.win=p.squalls===squalls+1
 if(state.win){
   assert.equal(state.marks,3)
   assert.equal(p.squalls,restoreProgress(p).squalls)
   if(!squalls)assert.equal(worn(p,0).key,'shrine')
   assert.equal(s.bolts.filter(b=>D(b,center)<600&&!b.side).length,0)
 }
 if(process.argv.includes('detail')&&seats===1&&gear===1&&tactic==='bait')console.log(states)
 return state
}
for(const tactic of ['stationary','pursuit','stand','bait','run']){
 const data=[]
 for(const seats of [1,2,4])for(const gear of [0,1,3])data.push(trial(seats,gear,tactic))
 assert.equal(data.filter(r=>r.win).length,['bait','run'].includes(tactic)?9:0)
 if(tactic==='stand')assert.ok(data.every(r=>r.marks===0))
 console.log(tactic,data.filter(s=>s.win).length,'/',data.length, data.map(s=>s.win?s.time+'s':s.health+'hp').join(' '), 'hits taken',data.map(s=>s.hurt).join(' '))
}

// The keeper drawing the bolt decides whether it grounds. Companions in
// the blast can still get hurt. A timed dash through impact also works.
for(const trick of ['brace','leave','roll']){
 const s=create({...fresh(),tide:2,west:true,east:true,won:true,depth:1})
 const a=s.players[0]
 Object.assign(a,{x:0,y:3155,zone:20})
 const b=s.players[1]=player(1,s.p,a)
 action(s,a,'use')
 const m=ray(s)
 Object.assign(m,{state:'strike',timer:.005,total:.86,focus:{...spires[0]},victim:a.id})
 Object.assign(b,spires[0])
 Object.assign(a,spires[0],{x:spires[0].x+(trick==='leave'?85:0),mp:0})
 tick(s,[{dash:trick==='roll'},{}],1/120)
 assert.ok(b.hp<100)
 if(trick==='brace'){
   assert.equal(m.bits,0)
   assert.equal(a.mp,100)
   assert.equal(m.state,'swoop')
 }else{
   assert.equal(m.bits,1)
   assert.equal(m.state,'fall')
   assert.equal(a.hp,100)
   if(trick==='roll')assert.ok(a.perfect)
 }
}
