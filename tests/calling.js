import {create,fresh,tick,player,action,projectKeeper} from '../dist/sim.js'
import {heart,beginCall,lights,lamp,lit,flash,tones} from '../dist/calling.js'
import {walkable,D} from '../dist/world.js'
import assert from 'node:assert/strict'
function stage(n,depth=0){
 const s=create({...fresh(),east:true,west:true,tide:2,won:!!depth,depth,coat:3,glass:3,arms:3})
 const a=s.players[0]=player(0,s.p,{x:0,y:-1460})
 action(s,a,'use')
 const m=s.mobs.find(b=>b.kind==='warden')
 m.freed=2;m.hp=Math.floor(m.max*.31)
 for(let i=1;i<n;i++)s.players[i]=player(i,s.p,{x:i*30,y:-1460})
 beginCall(s,m)
 return s
}
function run(s,dt=1/120,inputs=[]){
 let counter=0
 for(let i=0;i<dt*120;i++){
   if(s.call&&flash(s.call))counter++
   tick(s,inputs,1/120)
 }
 return counter
}
for(let depth of [0,2,5,9])for(let n of [1,2,4]){
 const s=stage(n,depth)
 for(const l of lights){
   for(let j=0;j<32;j++){
     const t=j*Math.PI/16
     assert(walkable(l.x+Math.sin(t)*s.call.radius,l.y+Math.cos(t)*s.call.radius,2,6))
   }
 }
 // All attacks against her armour must end here, even at maximum level.
 run(s,4.5,s.players.map(()=>({hit:true,flare:true})))
 assert.equal(s.call.index,0)
 assert(s.players.every(b=>b.hp<160))
 assert(!s.p.won||s.p.depth===depth)
 s.events=[]
 for(const [i,note] of tones.entries()){
   const c=s.call
   assert.equal(c.index,i)
   assert.equal(lamp(c).note,note)
   // Move one keeper into the light. Test different keepers in sequence.
   const a=s.players[i%n]
   Object.assign(a,{x:lamp(c).x,y:lamp(c).y})
   assert(lit(c,a))
   const clone=structuredClone(s)
   clone.players[a.id].cast=0
   clone.players[a.id].mp=100
   clone.players[a.id].flaring=false
   projectKeeper(clone,clone.players[a.id],{flare:true})
   assert.deepEqual(clone.call,c)
   const before=s.players.map(b=>b.hp)
   const counter=run(s,c.left+.012)
   assert(counter>=22&&counter<=24)
   assert(!s.call||s.players.every((b,j)=>b.hp===before[j]))
 }
 assert(s.p.won&&s.p.depth===depth+1&&!s.call&&!s.trial)
 assert.equal(s.p.kills,0)
 assert.equal(s.events.filter(e=>e.type==='win').length,1)
 assert.deepEqual(s.events.filter(e=>e.type.startsWith('crystal')).map(e=>Number(e.type.slice(7))),tones)
}
const s=stage(2)
const [a,b]=s.players
Object.assign(a,lamp(s.call))
run(s,.02,[{flare:true}])
assert(s.call.secured)
assert(s.call.left<1.6)
Object.assign(a,heart)
run(s,1.64)
assert.equal(s.call.index,1)
Object.assign(b,lamp(s.call))
b.hp=0;b.down=8
run(s,2.75)
assert.equal(s.call.index,1)
assert(a.hp<160)
Object.assign(a,{x:0,y:10})
run(s)
assert(!s.call&&!s.trial)
console.log('All rings walkable, four notes, parry timing, immunity, failed beats, early flare, team coverage, prediction, down and retreat passed')
