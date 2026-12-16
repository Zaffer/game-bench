import {fresh,create,tick,objective,party} from '../dist/sim.js'
import {restoreProgress,options} from '../dist/storage.js'
import {features,braziers,rng,islands} from '../dist/world.js'
import {species} from '../dist/fishing.js'
import assert from 'node:assert/strict'
const random=rng(1745123)
const record={...fresh(),time:270.21,east:true,west:true,won:true,depth:67,tide:2,arms:3,coat:3,glass:3,gems:3,watch:3,pip:7,trick:2,rune:1,follows:true,prism:true,memorial:true,beams:[3,0,2,3],charms:{1:2,2:1,3:2},
 open:features.filter(f=>f.type==='chest').map(f=>f.id),visited:islands.map((_,i)=>i),
 fires:braziers.map(f=>f.id),records:Object.fromEntries(species.map(f=>[f.id,f.high])),
 picked:Object.fromEntries(features.filter(f=>f.type==='herb').map(f=>[f.id,371.82]))}
const bytes=JSON.stringify(record).length*2
assert(bytes<490000)
assert.deepEqual(restoreProgress(JSON.parse(JSON.stringify(record))),record)
assert.equal(restoreProgress(null),null)
assert.equal(restoreProgress({version:2,open:[]}),null)
assert.equal(restoreProgress({version:1,open:[]}).herbs,2)
const strange=[Infinity,NaN,undefined,null,false,true,0,2,-1,1e200,'9',{},'unknown',[],{1:{}},['x',-4,{},null],[1,2,2,3]]
function noise(){
 return strange[Math.floor(random()*strange.length)]
}
for(let n=0;n<500;n++){
 const o={...record}
 for(const key of Object.keys(o))if(random()<.52)o[key]=noise()
 o.version=1;o.open=Array.isArray(o.open)?o.open:[]
 const p=restoreProgress(o)
 assert(p&&p.open.length<=9)
 const s=create(p)
 tick(s,[],1/120)
 assert(objective(s).length>0)
 assert(party(s)[0].hp>=100)
 assert(JSON.stringify(p).length<3000)
 const settings=options({zoom:noise(),sfx:noise(),music:noise(),mute:noise()})
 assert(settings.zoom>=.84&&settings.zoom<=1.2&&settings.music>=0&&settings.music<=1&&settings.sfx>=0&&settings.sfx<=1)
}
console.log('Progress round trip',bytes,'bytes at full inventory and 500 damaged save simulations passed')
