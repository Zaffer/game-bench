import {create,player,tick,action,target,fresh,maxHP,objective} from '../dist/sim.js'
import {mother} from '../dist/sanctuary.js'
import {known,worn,discover} from '../dist/tokens.js'
import {beds,pearl,mill,drums,angle,D} from '../dist/world.js'
import {restoreProgress} from '../dist/storage.js'
import assert from 'node:assert/strict'
const dt=1/120
const game=(overrides={})=>create({...fresh(),tide:2,east:true,west:true,won:true,depth:1,...overrides})
for(let crew=1;crew<=4;crew++){
 const s=game(),a=s.players[0],p=s.p
 Object.assign(a,{x:1560,y:1740})
 for(let i=1;i<crew;i++)s.players[i]=player(i,p,a)
 tick(s,{},dt)
 function step(t,inputs){
   for(let i=0;i<t*120;i++)tick(s,inputs,dt)
 }
 function go(b,point,reach){
   for(let i=0;i<800&&D(b,point)>reach;i++){
     const dir=angle(b,point)
     tick(s,{[b.id]:{x:Math.cos(dir),y:Math.sin(dir)}},dt)
   }
   assert(D(b,point)<=reach+1)
 }
 const b=s.beach.pups[0]
 go(a,b,31)
 step(.3,[{hit:true}])
 assert(b.flee>0)
 assert(b.trust===0)
 step(1.5,[])
 for(const pup of s.beach.pups){
   const friend=s.players[pup.id%crew]
   const k=s.p.seals
   if(!pup.happy){
     if(pup.trust<1)go(friend,pup,44)
     step(1.6,[])
     assert.equal(pup.trust,1)
     if(!pup.happy&&s.beach.pups.every(b=>b.happy||b.lead!=null)){
       for(const c of s.players)assert.ok(objective(s,c).includes('south shore'))
     }
     if(!pup.happy)go(s.players[pup.lead],mother,61)
     step(1.8,[])
   }
   assert(p.seals&1<<pup.id)
   assert.equal(restoreProgress(p).seals,p.seals)
 }
 assert(known(p,2))
 assert.equal(p.seals,7)
 assert(objective(s,a).includes('together'))
 for(let j=0;j<4;j++)assert.equal(worn(restoreProgress(p),j).key,'lagoon')
 for(const c of s.players)Object.assign(c,{x:1560,y:1750})
 a.hp=39
 tick(s,[{heal:true}],dt)
 assert(s.players.every(c=>c.ward===20))
 console.log('Seal family with',crew,'keepers',Math.ceil(s.t)+'s')
}
const s=game(),p=s.p,a=s.players[0]
for(const f of [...beds,mill]){Object.assign(a,{x:f.x,y:f.y+24});action(s,a,'use')}
for(let i=0;i<1930;i++)tick(s,{},dt)
for(const f of [...beds,pearl]){Object.assign(a,{x:f.x,y:f.y+24});action(s,a,'use')}
assert.equal(worn(p,0).key,'pearl')
s.players[1]=player(1,p,{x:0,y:0})
a.hp=53
s.bolts.push({x:a.x,y:a.y,vx:0,vy:0,time:1,side:false,n:40})
tick(s,[{dash:true}],dt)
assert.equal(a.hp,63)
for(const [i,d] of drums.entries()){
 Object.assign(a,{x:d.x,y:d.y+26,dash:0,roll:0})
 for(let j=0;j<[2,3,2][i];j++)action(s,a,'use')
}
action(s,a,'equipdial')
assert.equal(worn(p,0).key,'dial')
assert.equal(worn(p,1).key,'pearl')
a.mp=100
tick(s,[{dash:true}],dt)
for(let i=0;i<28;i++)tick(s,{},dt)
assert(a.primed)
tick(s,[{flare:true}],dt)
assert.equal(a.mp,84)
assert.equal(a.primed,false)
console.log('Crew finds, personal equipment, flask guard, dash heal and free charge passed')
