import assert from 'node:assert/strict'
import {create,tick,player} from '../dist/sim.js'
import {shelled,peal,stopped} from '../dist/resonance.js'
import {raid} from './packs.js'
function actors(n){
 const s=create(),a=s.players[0]
 for(let j=1;j<n;j++)s.players[j]=player(j,s.p,{x:j===3?202:56*j,y:70})
 Object.assign(a,{x:0,y:32})
 const crab=s.mobs.find(m=>m.kind==='crab'),hound=s.mobs.find(m=>m.kind==='hound')
 Object.assign(crab,{x:0,y:0,zone:0,homeX:0,homeY:0,face:Math.PI*.5,action:'claw',state:'wind',total:.54,timer:.18})
 Object.assign(hound,{x:92,y:0,zone:0,homeX:92,homeY:0,state:'rest',timer:1,total:1})
 s.mobs=[crab,hound]
 s.bolts=[{x:-72,y:6,vx:24,vy:0,n:20,time:1,side:false}]
 const advance=(n=1,inputs=[])=>{while(n-->0)tick(s,inputs,1/120)}
 return {s,a,crab,hound,advance}
}
for(let n=1;n<=4;n++){
 const {s,crab,hound,advance}=actors(n)
 advance(12,[{hit:true}])
 assert(crab.state==='stun')
 assert(s.rings?.length===1)
 assert(s.players[0].empower>0&&!s.players[1]?.empower)
 assert(s.bolts.length===1)
 const before=hound.hp
 advance(38)
 assert(!s.rings.length)
 assert(hound.hp<before&&hound.state==='stun')
 assert.equal(hound.hp,before-28)
 assert(s.players.slice(0,3).every(p=>p.empower>0))
 assert(!s.players[3]?.empower)
 assert(!s.bolts.length)
 advance(13,s.players.map(()=>({hit:true})))
 assert.equal(s.events.filter(e=>e.type==='crescent').length,Math.min(n,3))
}
{
 const {s,crab,advance}=actors(1)
 assert(shelled(crab)&&stopped(crab,-Math.PI*.5)&&!stopped(crab,Math.PI*.5))
 crab.timer=.5
 advance(15,[{hit:true}])
 assert.equal(crab.max-crab.hp,3)
 assert(s.events.some(e=>e.type==='block'))
 assert.equal(crab.y,0)
 assert(!s.rings)
}
{
 const {s,crab,advance}=actors(1)
 crab.timer=.5
 Object.assign(s.players[0],{y:-36})
 advance(13,[{hit:true}])
 assert.equal(crab.max-crab.hp,15)
 assert(!s.events.some(e=>e.type==='block'))
}
{
 const {s,advance}=actors(3)
 Object.assign(s.players[1],{down:5,hp:0})
 s.players[2]=null
 peal(s,s.players[0],0,0,null)
 advance(45)
 assert(!s.players[1].empower)
}
const results=[]
for(let mode of ['pursue','counter']){
 const rows=[]
 for(const z of [1,2,3,4,5,9,10,11,12,14,15,16])for(let a of [1,3,5,7])rows.push(raid(z,mode,2,a,17,2,true))
 assert(rows.every(v=>v.clear&&!v.drops))
 const avg=k=>rows.reduce((n,r)=>n+r[k],0)/rows.length
 results.push({mode,time:avg('time'),damage:avg('damage')})
}
assert(results[0].damage>results[1].damage*2)
assert(results[0].time>results[1].time*1.22)
console.log('Parry chain and rear angle passed',results)
