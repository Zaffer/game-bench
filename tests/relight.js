import {create,fresh,action,player,tick,maxHP,maxHeal,target} from '../dist/sim.js'
import {links,reach} from '../dist/mine.js'
import {D,walkable,pool,shaft,features,ore} from '../dist/world.js'
import {options} from '../dist/storage.js'
import assert from 'node:assert/strict'
function ready(num=1){
 const s=create({...fresh(),beams:[3,0,2,3],gems:3})
 s.mobs=[]
 for(let i=0;i<num;i++)s.players[i]=player(i,s.p,{x:i*18,y:-4720})
 action(s,s.players[0],'use')
 assert(s.angler)
 return s
}
function sleep(s,n=280){
 for(let j=0;j<n;j++)tick(s,[],1/120)
}
for(let num of [1,2,3,4]){
 const s=ready(num)
 for(const a of s.players)Object.assign(a,{hp:0,vials:0,down:12})
 sleep(s)
 assert(!s.angler&&!s.mobs.length)
 for(const a of s.players){
   assert.equal(a.zone,16)
   assert.equal(a.hp,maxHP(s.p))
   assert.equal(a.vials,maxHeal(s.p))
   assert.equal(a.down,0)
   for(let y=a.y;y>=-4467;y--)assert(walkable(a.x,y,0,11))
 }
 assert.equal(links(s.p),4)
 s.players[0].y=-4710
 action(s,s.players[0],'use')
 assert(s.angler)
}
{
 const s=ready(2),[a,b]=s.players
 Object.assign(b,{x:92,y:108,inv:2,mp:37,vials:1})
 Object.assign(a,{hp:0,vials:0,down:12})
 sleep(s)
 assert(!s.angler)
 assert.equal(a.zone,16)
 assert.equal(b.x,92);assert.equal(b.y,108);assert.equal(b.vials,1)
 assert.equal(a.vials,maxHeal(s.p))
}
{
 const s=ready(2),[a,b]=s.players
 Object.assign(b,{inv:20})
 Object.assign(a,{hp:0,vials:1,down:12})
 sleep(s,1450)
 assert(s.angler)
 assert.equal(a.zone,16)
 assert.equal(a.vials,1)
 assert.equal(a.hp,Math.ceil(maxHP(s.p)*.6))
}
{
 const s=ready(1),a=s.players[0]
 s.angler=false;s.mobs=[];s.p.gems=0
 for(const f of [shaft,...ore,...features.filter(f=>f.type==='chest'),pool]){
   const radius=reach[f.type]
   a.x=f.x;a.y=f.y+radius-1
   assert.equal(target(s,a)?.id,f.id,f.name)
   a.y+=3
   assert.notEqual(target(s,a)?.id,f.id)
 }
 for(let d=0;d<360;d++){
    const x=99*Math.cos(Math.PI*d/180),y=pool.y+99*Math.sin(Math.PI*d/180)
    Object.assign(a,{x,y})
    action(s,a,'use')
    assert(s.angler)
    s.angler=false;s.mobs=[]
 }
}
assert.equal(options({guide:false}).guide,false)
assert.equal(options({}).guide,true)
assert.equal(options({guide:0}).guide,true)
console.log('Lens gate retries after party losses, separate adventures, active fights and all 360 lure angles passed.')
import {braziers} from '../dist/world.js'
for(const count of [0,1,2]){
 const s=create({...fresh(),watch:count===2?3:2,fires:braziers.slice(0,count).map(f=>f.id)})
 const bell=features[3]
 for(let j=0;j<4;j++)s.players[j]=player(j,s.p,bell)
 action(s,s.players[0],'use')
 for(let a of s.players)Object.assign(a,{down:12,hp:0})
 sleep(s)
 for(let a of s.players){
   assert.equal(a.zone,count?2:0)
   assert.equal(a.hp,maxHP(s.p))
   assert(walkable(a.x,a.y,0,10))
   if(count)assert(braziers.some(b=>D(b,a)<50))
 }
}
console.log('Four-keeper failures with zero, one or two lit bowls passed.')
