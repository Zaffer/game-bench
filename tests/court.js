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
