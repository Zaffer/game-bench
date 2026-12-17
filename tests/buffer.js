import assert from 'node:assert/strict'
import {create,tick,action,projectKeeper} from '../dist/sim.js'
import {Predictor,Seat} from '../dist/net.js'
import {D} from '../dist/world.js'
const dt=1/120
function press(s,i){tick(s,[i],dt)}
const aim=-1.24
let missed=0,mismatched=0
for(const input of [{hit:true},{flare:true},{hit:true,flare:true}]){
 for(let frame=0;frame<=18;frame++){
   const s=create();s.mobs=[]
   const ghost=structuredClone(s)
   const client=new Predictor(),seat=new Seat()
   const predicted=[]
   for(let j=0;j<80;j++){
     const command={dash:!j,x:+!j,...(j===frame?{...input,aim}:{})}
     const row=client.push(command,(j+1)/.12,p=>seat.receive(p))
     predicted.push(...projectKeeper(ghost,ghost.players[0],row))
     press(s,seat.tick())
     if(j%6===0)client.reconcile(structuredClone(s),0,seat.ack)
   }
   const a=s.players[0]
   const swings=s.events.filter(e=>e.type==='swing')
   const casts=s.events.filter(e=>e.type==='cast')
   if(swings.length!==+!!input.hit||casts.length!==+!!input.flare)missed++
   else{
     assert(Math.abs(a.face-aim)<.002)
     for(const e of [...swings,...casts])assert(e.x>=55,'Action before landing')
   }
   if(D(a,ghost.players[0])>.01||['swing','cast','dash'].some(k=>predicted.filter(e=>e.type===k).length!==s.events.filter(e=>e.type===k).length))mismatched++
 }
}
console.log('Of 57 tap sequences,',missed,'misses,',mismatched,'prediction differences')
assert.equal(missed,0)
assert.equal(mismatched,0)

// Teleporting cancels movement and an unspent strike.
const jump=create()
press(jump,{dash:true,hit:true,flare:true})
assert(jump.players[0].landing)
action(jump,jump.players[0],'home')
for(let i=0;i<35;i++)press(jump,{})
assert(!jump.events.some(e=>e.type==='swing'||e.type==='cast'))
// Contacts in the projected world may only change the predicting keeper.
const b={...jump.players[0],id:1,x:2}
jump.players.push(b)
const m=jump.mobs[0]
Object.assign(m,{x:0,y:30,state:'rest'})
const before=JSON.stringify([jump.p,b,jump.mobs])
projectKeeper(jump,jump.players[0],{x:1})
assert.equal(JSON.stringify([jump.p,b,jump.mobs]),before)
