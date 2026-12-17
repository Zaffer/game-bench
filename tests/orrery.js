import {create,action,player,fresh,tick,target,objective} from '../dist/sim.js'
import {drums,dial,D,walkable} from '../dist/world.js'
import {readSky,remaining,alignedSky,skyStatus} from '../dist/orrery.js'
import {restoreProgress} from '../dist/storage.js'
import {known} from '../dist/tokens.js'
import {sail} from '../dist/sail.js'
import assert from 'node:assert/strict'

const game=(crew=1,p={})=>{
 const s=create({...fresh(),won:true,west:true,east:true,tide:2,depth:1,...p})
 for(let i=1;i<crew;i++)s.players[i]=player(i,s.p)
 for(const [i,a] of s.players.entries())reach(a,drums[i%3])
 return s
}
function reach(a,f){
 Object.assign(a,{x:f.x,y:f.y+26,zone:21})
 assert(walkable(a.x,a.y,2))
}
function use(s,f,id=0){
 const a=s.players[id]
 reach(a,f)
 const item=target(s,a)
 assert.equal(item?.id,f.id)
 assert.equal(item?.type,f.type)
 action(s,a,'use')
}
function best(s,reverse=false){
 const sky=s.p.sky
 const order=reverse?[2,1,0]:[0,1,2]
 const counts=remaining(sky)
 for(const i of order){
   for(let j=0;j<counts[i];j++)use(s,drums[i],i%s.players.length)
 }
 assert(alignedSky(sky))
 assert(known(s.p,1))
 assert.equal(target(s,s.players[0])?.type==='drum',false)
 assert(objective(s).includes('turns'))
}
const s=game()
use(s,dial)
assert(!known(s.p,1))
assert.deepEqual(remaining(s.p.sky),[2,3,2])
assert.equal(s.p.sky.par,7)
const encode=(a,b,c)=>a*16+b*4+c
const shortest=Array(64).fill(Infinity)
for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++){
 const k=encode((4-a)%4,(4+a-b)%4,(4+b-c)%4)
 shortest[k]=Math.min(shortest[k],a+b+c)
}
for(let n=0;n<64;n++){
 const p=game(3)
 p.p.sky.face=[n>>4,(n>>2)%4,n%4]
 assert.equal(remaining(p.p.sky).reduce((a,b)=>a+b),shortest[n])
 if(!n)continue
 best(p,!!(n&1))
 assert.equal(p.p.sky.turns,shortest[n])
 assert.equal(p.events.filter(e=>e.type==='treasure').length,1)
}
const t=game(3)
tick(t,t.players.map(()=>({use:true})),1/120)
assert.deepEqual(t.p.sky.face,[3,3,1])
const r=game(3,restoreProgress(t.p))
assert.deepEqual(t.p.sky,r.p.sky)
best(r)
assert(r.p.sky.wind>119)
let clean=0
for(let i=0;i<500;i++){
 r.t+=3
 use(r,dial)
 assert(!alignedSky(r.p.sky))
 const a=r.p.sky.par
 assert(a>0&&a<10)
 if(i%2)for(let j=0;j<4;j++){
   if(alignedSky(r.p.sky))break
   use(r,drums[2])
 }
 const before=r.p.scrap
 best(r)
 assert.equal(r.p.scrap-before,i%2?1:4)
 if(a===r.p.sky.turns)clean++
 const saved=restoreProgress(r.p)
 assert.deepEqual(saved.sky,r.p.sky)
 assert(skyStatus(saved).complete)
}
assert.equal(clean,250)
assert.equal(r.events.filter(e=>e.type==='treasure').length,1)
const old=restoreProgress({version:1,open:[],won:true,relics:2})
assert(alignedSky(old.sky))
assert.deepEqual(readSky(null,{round:5,wind:16,turns:'foo',face:[0,'2',{}]}),readSky())
function speed(wind,race){
 const s=game(),a=s.players[0]
 Object.assign(a,{x:0,y:900,vx:0,vy:0,boat:true,zone:0,lap:race?0:null})
 s.p.sky.wind=wind
 for(let i=0;i<120;i++)sail(s,a,{y:1},1/120)
 return a.y-900
}
assert.equal(speed(120,true),speed(0,true))
assert(speed(120,false)-speed(0,false)>40)
console.log('64 dial states including 63 unique minimum wins, 500 further readings, 3 players turning together, save migration, wind and race exclusion passed')
