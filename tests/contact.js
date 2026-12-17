// Walk into the Angler's space, including from the far side of its silhouette.
import {fresh,player,create,tick,action} from '../dist/sim.js'
import {angle,D} from '../dist/world.js'
import assert from 'node:assert/strict'
for(const seats of [1,2,4]){
 let samples=0,tight=0,squashed=0,inside=0,worst=100
 for(let q=0;q<16;q++){
   const p={...fresh(),tide:2,west:true,east:true,arms:1,glass:1,gems:3,beams:[3,0,2,3]}
   const s=create(p)
   s.players=Array.from({length:seats},(_,i)=>player(i,p,{x:0,y:-4742}))
   action(s,s.players[0],'use')
   const m=s.mobs.find(b=>b.kind==='maw')
   assert(m)
   for(let k=0;k<180;k++)tick(s,[],1/120)
   for(const a of s.players){
    const theta=.3927*q+.33*a.id
    Object.assign(a,{x:m.x+55*Math.cos(theta),y:m.y+55*Math.sin(theta),inv:15})
   }
   for(let i=0;i<720;i++){
    const moves=s.players.map(a=>{const dir=angle(a,m);return{x:Math.cos(dir),y:Math.sin(dir),hit:true}})
    tick(s,moves,1/120)
    s.events=[]
    if(!s.angler)break
    if(i<90||m.state==='submerge'||m.state==='rush')continue
    for(let a of s.players){
     samples++
     if(D(a,m)<27)tight++
     if(D(a,m)<15)inside++
     worst=Math.min(worst,D(a,m))
     if(s.players.some(b=>a!==b&&D(a,b)<18))squashed++
    }
   }
 }
 assert(samples>7000&&tight===0&&inside===0&&squashed===0)
 console.log({seats,samples,tight,inside,squashed,worst:worst.toFixed(1)})
}
