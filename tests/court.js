import assert from 'node:assert/strict'
import {pins,takeStrain,undertow} from '../dist/court.js'
import {walkable,D} from '../dist/world.js'
import {echo} from './echoes.js'
for(let depth of [0,1,3,6]){
 for(const p of pins){
   assert(walkable(p.x,p.y,2,11))
   assert(walkable(p.foot.x,p.foot.y,2,11))
   assert(D(p,p.foot)>220)
   const s={trial:1,p:{depth}}
   takeStrain(s,{...p},p)
   const hits=new Set()
   const actors=[{x:0,y:p.y},{x:0,y:p.y+88}]
   for(let i=0;i<6*120;i++){
     undertow(s,actors,1/120,(_,b)=>hits.add(actors.indexOf(b)),()=>{})
     if(depth>=2&&i>120*2.5)actors[0].y=p.y-96
   }
   assert.deepEqual([...hits],[1],'Expected the marked gap to protect one keeper')
   assert.equal(s.sweeps.length,0)
 }
}
for(const style of ['mash','follow','cut','counter']){
 for(const num of [1,4])for(const depth of [0,2]){
   const result=echo({style,num,depth,taps:6,limit:40})
   assert.equal(result.win,['cut','counter'].includes(style),JSON.stringify({style,num,depth,result}))
 }
}
console.log('Wall gaps, pin visibility, active and stationary play with 1 and 4 keepers passed')

// Neither release can be triggered by the previous swing while the links
// are still being hauled. Keep a player on the pin, holding attack.
import {create,action,tick,fresh,player,mooring} from '../dist/sim.js'
assert(D(pins[0].foot,pins[1])>145)
for(const freed of [0,1]){
 const s=create({...fresh(),west:true,east:true,tide:2})
 s.players[0]=player(0,s.p,{x:0,y:-1464})
 action(s,s.players[0],'use')
 const boss=s.mobs.find(m=>m.kind==='warden')
 boss.freed=freed
 const pin=pins[freed]
 takeStrain(s,boss,pin)
 Object.assign(s.players[0],{x:pin.x,y:pin.y})
 for(let j=0;j<112;j++){
   tick(s,[{hit:true}],1/120)
   assert.equal(mooring(s),pin)
 }
 for(let j=0;j<75;j++)tick(s,[{hit:true}],1/120)
 assert.equal(boss.freed,freed+1)
}
