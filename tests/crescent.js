import assert from 'node:assert/strict'
import {tick,create,projectKeeper} from '../dist/sim.js'
import {shining} from '../dist/crescent.js'
function get(){
 const s=create(),a=s.players[0]
 s.mobs=[]
 const beat=(n,keys={})=>{for(let i=0;i<n;i++)tick(s,[keys],1/120)}
 return {s,a,beat}
}
function two(f){
 f.beat(42,{hit:true})
 f.beat(38)
 assert(shining(f.a))
}
{
 const {s,a,beat}=get()
 beat(420,{hit:true})
 assert(!s.cuts)
 assert(s.events.filter(e=>e.type==='swing').length>10)
}
for(let wait=0;wait<115;wait++){
 const {s,a,beat}=get()
 beat(42,{hit:true})
 beat(wait)
 const expected=a.combo===2&&a.chain>1/120&&a.chain<=.5+1/120
 beat(1,{hit:true})
 beat(11)
 assert.equal(!!s.cuts,expected)
}
for(let j=0;j<32;j++){
 const f=get(),{s,a,beat}=f
 two(f)
 const angle=j*Math.PI/16
 const dx=Math.cos(angle),dy=Math.sin(angle)
 const pos=(u,v=0)=>({x:a.x+dx*u-dy*v,y:a.y+dy*u+dx*v})
 const origin=create().mobs[0]
 s.mobs=[[-72,0],[90,6],[130,23],[120,65],[204,0]].map(([u,v],i)=>{
   const p=pos(u,v)
   return {...origin,...p,id:i+1,state:'stun',timer:5,homeX:p.x,homeY:p.y}
 })
 s.bolts=[-3,69].map(v=>({...pos(120,v),vx:0,vy:0,n:15,time:1,side:false}))
 beat(1,{hit:true,aim:angle})
 beat(74)
 assert.equal(s.cuts.length,0)
 assert.equal(s.events.filter(e=>e.type==='crescent').length,1)
 assert.equal(s.bolts.length,1)
 assert.deepEqual(s.mobs.map(m=>m.max-m.hp),[0,38,38,0,0])
}
{
 const f=get(),{s,a,beat}=f
 two(f)
 const a2=structuredClone(a)
 projectKeeper(s,a2,{hit:true})
 for(let i=0;i<10;i++)projectKeeper(s,a2,{})
 assert(!s.cuts)
 beat(80)
 assert(!shining(a))
}
{
 const {s,a,beat}=get()
 s.bolts.push({x:0,y:31,time:1,vx:0,vy:-60,n:17,side:false})
 beat(4,{dash:true})
 assert(a.perfect)
 beat(38,{hit:true})
 assert(s.cuts.length===1&&!a.empower)
}
console.log('Held combos, all 115 timing offsets, 32 wave headings, expiry, deflection, preview, dodge and repeat-hit checks passed')
