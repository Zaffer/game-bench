import {create,action,tick,target,fresh,player,objective,projectKeeper,waypoint} from '../dist/sim.js'
import {beds,pearl,mill,walkable} from '../dist/world.js'
import {plotStatus,readPlot} from '../dist/garden.js'
import {known,worn} from '../dist/tokens.js'
import {restoreProgress} from '../dist/storage.js'
import assert from 'node:assert/strict'

const dt=1/120
function run(s,n,inputs=[]){
 for(let i=0;i<n*120;i++)tick(s,inputs,dt)
}
function arrive(a,f){
 Object.assign(a,{x:f.x,y:f.y+24,zone:22,dash:0,roll:0})
 assert(walkable(a.x,a.y,2))
}
function tap(s,f,key,id=0){
 const a=s.players[id]
 arrive(a,f)
 const obj=target(s,a)
 assert.equal(obj.id,f.id)
 if(key)assert(obj.name.includes(key),obj.name+' does not contain '+key)
 action(s,a,'use')
}
function crew(num,p={}){
 const s=create({...fresh(),tide:2,east:true,west:true,won:true,depth:1,...p})
 for(let i=1;i<num;i++)s.players[i]=player(i,s.p)
 return s
}
for(const fastest of [true,false])for(const n of [1,2,4]){
 let s=crew(n)
 assert.deepEqual(s.p.plot,readPlot())
 tap(s,pearl,'Examine')
 assert(!known(s.p,0))
 const original=s.p.herbs
 for(let i=0;i<3;i++){
   tap(s,beds[i],'Sow',i%n)
   tap(s,beds[i],'Tend',i%n)
 }
 run(s,2)
 assert.deepEqual(s.p.plot.growth,[0,0,0])
 assert.equal(waypoint(s,s.players[0]),mill)
 tap(s,mill,'Start')
 tap(s,mill,'Inspect')
 run(s,2)
 const copy=restoreProgress(JSON.parse(JSON.stringify(s.p)))
 assert.deepEqual(copy.plot,s.p.plot)
 s=crew(n,copy)
 if(fastest){
   arrive(s.players[0],beds[0])
   arrive(s.players[n-1],beds[2])
   const before=JSON.stringify(s)
   projectKeeper(s,{...s.players[n-1]},{flare:true})
   assert.equal(JSON.stringify(s),before)
   run(s,.4,{[n-1]:{flare:true}})
   arrive(s.players[0],beds[0])
   run(s,.6,[{dash:true,x:1}])
   assert.deepEqual([s.p.plot.growth[0],s.p.plot.growth[2]],[1,1])
   assert(s.p.plot.growth[1]<1)
   run(s,3.1)
 }else run(s,14.2)
 assert.deepEqual(s.p.plot.growth,[1,1,1])
 assert(!s.p.plot.flow)
 assert(plotStatus(s.p).beds.every(b=>b.stage==='ripe'))
 for(let i=0;i<3;i++){
   for(const b of s.players)arrive(b,beds[i])
   const inputs=s.players.map(()=>({use:true}))
   tick(s,inputs,dt)
   assert.equal(s.p.herbs,original+i+1)
   assert.equal(s.p.plot.cut,(1<<(i+1))-1)
 }
 assert.equal(waypoint(s,s.players[0]),pearl)
 assert(objective(s).includes('shell'))
 assert(!known(s.p,0))
 tap(s,pearl,'Lift')
 assert(known(s.p,0))
 assert(s.players.every(a=>worn(s.p,a.id).key==='pearl'))
 assert.deepEqual(s.p.plot.doses,[2,2,2,2])
 assert.deepEqual(s.p.plot.growth,[-1,-1,-1])
 assert.equal(restoreProgress(s.p).plot.cut,0)
 const b=s.players[0]
 b.hp=38;b.mp=0
 const m=s.mobs[0]
 m.x=b.x+90;m.y=b.y
 tick(s,[{heal:true}],dt)
 assert.equal(b.mp,100)
 assert(b.haste>7)
 assert(m.slow>3)
 assert.equal(s.p.plot.doses[0],1)
 assert.equal(s.p.plot.doses[1],2)
 assert.deepEqual(s.p.plot,restoreProgress(s.p).plot)
 console.log(n,fastest?'assisted':'patient',s.p.plot.doses)
}
const s=crew(2,{relics:1,equipped:{0:0,1:0}})
tap(s,mill)
run(s,5)
for(const b of beds)tap(s,b,'Sow')
action(s,s.players[0],'home')
run(s,17)
for(const b of beds)tap(s,b,'Harvest',1)
tap(s,pearl,'Brew',1)
assert.equal(s.events.filter(e=>e.type==='treasure').length,0)
assert.deepEqual(s.p.plot.doses,[2,2,2,2])
assert.deepEqual(readPlot({growth:[2,null,Infinity],elapsed:NaN,cut:777,doses:[5,true,'7',-1],flow:1}),readPlot())
console.log('Returning pearl holder can tend the cay, wait away from shore and brew tea')
