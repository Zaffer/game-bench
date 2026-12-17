import assert from 'node:assert/strict'
import {create,player,tick,action,objective,target,projectKeeper} from '../dist/sim.js'
import {restoreProgress} from '../dist/storage.js'
import {grates,hammer,walkable} from '../dist/world.js'
import {foundryStatus} from '../dist/foundry.js'
import {cutStep,crest} from '../dist/crescent.js'
const dt=1/120
function yard(n=1,monsters=false){
 const s=create()
 Object.assign(s.p,{tide:2,west:true,east:true,visited:[0,11]})
 s.mobs=s.mobs.filter(m=>monsters&&m.zone===11)
 for(let j=0;j<n;j++)s.players[j]=player(j,s.p,{x:hammer.x,y:hammer.y+48,zone:11})
 return s
}
const stand=(s,i,j=0)=>Object.assign(s.players[j],grates[i])
function step(s,n=1,cmd=[]){
 for(let j=0;j<n;j++)tick(s,cmd,dt)
}
function work(s){
 const a=s.players[0]
 assert.equal(target(s,a).name,'Temper blades')
 action(s,a,'use')
 assert.equal(foundryStatus(s).mode,'tempering')
}
for(let g of grates)for(let j=0;j<30;j++){
 const x=g.x+40*Math.cos(j),y=g.y+40*Math.sin(j)
 assert.equal(walkable(x,y,2),true)
}
{
 const s=yard(1,true)
 const a=s.players[0]
 assert.equal(target(s,a).name,'Fire the vents')
 step(s)
 assert.ok(!s.press)
 const m=s.mobs[0]
 Object.assign(m,grates[1],{state:'stun',timer:4})
 step(s)
 assert.equal(foundryStatus(s).mode,'vent')
 for(const m of s.mobs)Object.assign(m,{state:'stun',timer:4})
 stand(s,1)
 step(s,117)
 assert.equal(a.hp,100)
 assert.equal(m.hp,m.max)
 step(s,4)
 assert.equal(a.hp,83)
 assert.ok(m.hp<m.max*.58&&m.state==='stun')
 assert.equal(s.p.steel,0)
}
{
 const s=yard(2,true),[a,b]=s.players
 stand(s,0);stand(s,2,1)
 const m=s.mobs.find(m=>m.kind==='wisp')
 Object.assign(m,grates[0],{hp:36});for(const m of s.mobs)Object.assign(m,{state:'stun',timer:4})
 step(s,115)
 step(s,15,[{dash:true,x:1},{dash:true,y:1}])
 assert.equal(a.hp,100)
 assert.equal(b.hp,100)
 assert.ok(a.perfect&&b.perfect)
 assert.ok(!s.mobs.includes(m))
 assert.equal(s.p.kills,1)
}
{
 const s=yard()
 work(s)
 stand(s,0)
 step(s,780,[{hit:true}])
 assert.equal(s.p.steel,0)
 assert.equal(s.players[0].hp,100)
 Object.assign(s.players[0],{x:0,y:26})
 step(s)
 assert.ok(!s.press)
}
for(let n of [1,2,3,4]){
 const s=yard(n)
 work(s)
 for(let j=0;j<n;j++)stand(s,j%3,j)
 step(s,196)
 assert.ok(foundryStatus(s).gold)
 const preview=structuredClone(s.players[0])
 projectKeeper(s,preview,{hit:true})
 assert.equal(s.press.ready,0)
 step(s,1,s.players.map(()=>({hit:true})))
 assert.equal(s.press.ready,[0,1,3,7,7][n])
 assert.equal(s.p.steel,0)
 step(s,45)
 assert.equal(s.p.steel,[0,1,3,7,7][n])
 const restored=restoreProgress(s.p)
 assert.equal(s.p.steel,restored.steel)
 assert.ok(!create(restored).mobs.some(m=>m.zone===11))
 if(n<3){
   for(let i=n;i<3;i++){
     stand(s,i)
     while(!foundryStatus(s).gold)step(s)
     step(s,1,[{hit:true}])
     step(s,38)
   }
 }
 assert.equal(s.p.steel,7)
 assert.ok(s.players.every(a=>a.empower>0))
 assert.equal(s.players[0].hp,100)
 assert.ok(objective(s).includes('returns'))
 step(s,220)
 assert.ok(!s.press)
 const a=s.players[0]
 Object.assign(a,{x:hammer.x,y:hammer.y+44,zone:11})
 assert.equal(target(s,a).name,'Test the blade')
 action(s,a,'use')
 assert.ok(a.empower)
 step(s,14,[{hit:true}])
 assert.ok(s.cuts.length)
}
for(let k=0;k<40;k++){
 const s=yard(),a=s.players[0]
 const ang=k*Math.PI/20,dx=Math.cos(ang),dy=Math.sin(ang)
 const xy=(u,v=0)=>({x:dx*u-dy*v,y:dy*u+dx*v})
 s.p.steel=7
 Object.assign(a,xy(0),{face:ang})
 crest(s,a)
 const m={id:3,hp:300,...xy(100)},n={id:6,hp:300,...xy(41,79)}
 s.mobs=[m,n]
 const score=[]
 const step=()=>cutStep(s,dt,()=>true,()=>8,(s,m,n)=>score.push([m.id,n]),()=>{})
 for(let j=0;j<55;j++)step()
 assert.deepEqual(score,[[3,38]])
 const bolt={...xy(56,67),time:1}
 s.bolts=[bolt]
 Object.assign(a,xy(0,104))
 for(let j=0;j<108;j++)step()
 assert.deepEqual(score,[[3,38],[3,22],[6,22]])
 assert.equal(bolt.time,0)
 assert.equal(s.cuts.length,0)
}
for(let leave of ['wait','sail','disconnect','travel','down']){
 const s=yard(),a=s.players[0]
 s.p.steel=7
 Object.assign(a,{x:0,y:0,face:0})
 const m={id:3,hp:300,x:90,y:0}
 s.mobs=[m]
 const score=[]
 const step=()=>cutStep(s,dt,()=>true,()=>8,(s,m,n)=>score.push([m.id,n]),()=>{})
 crest(s,a)
 for(let j=0;j<55;j++)step()
 if(leave==='sail')a.boat=true
 if(leave==='travel')a.x=-2000
 if(leave==='disconnect')s.players[0]=null
 if(leave==='down')a.down=12
 for(let j=0;j<100;j++)step()
 assert.deepEqual(score,leave==='wait'?[[3,38],[3,22]]:[[3,38]])
 assert.equal(s.cuts.length,0)
}
console.log('Foundry valves, heat, pack damage, evasion, prediction, 1–4 simultaneous keepers, save, returning arcs, projectile interception, departure passed')
