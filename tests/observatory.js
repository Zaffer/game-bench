import {D,dome,Y} from '../dist/world.js'
import {fresh,create,tick,player,party,action,target} from '../dist/sim.js'
import {columns,sun} from '../dist/watch.js'
import assert from 'node:assert/strict'
import {worn} from '../dist/tokens.js'
const dt=1/120
function run({seats=1,fight=false,kits=[1,1,1,1],gear=0,nights=0,active=false}){
 const s=create({...fresh(),tide:2,won:true,depth:1,east:true,west:true,nights,arms:gear,glass:gear,coat:gear})
 const a=s.players[0]
 Object.assign(a,{x:dome.x,y:dome.y+51,zone:19})
 for(let i=1;i<seats;i++)s.players[i]=player(i,s.p,a)
 assert.equal(target(s,a).type,'dome')
 action(s,a,'stargaze')
 const hp=[]
 const place=(b,p)=>{b.x=p.x;b.y=p.y}
 const spot=[0,1,3,2]
 const before=s.p.kills
 for(let wave=0;wave<3;wave++){
   for(let j=0;j<wave+2;j++){
     const c=columns[spot[j]]
     place(a,c)
     const slot=kits[j]
     for(let k=0;k<4&&s.watch.slots[c.i]!==slot;k++)action(s,a,'use')
     assert.equal(s.watch.slots[c.i],slot)
   }
   place(a,sun)
   action(s,a,'use')
   assert(s.watch.live)
   for(let i=0;i<10000&&s.watch?.live;i++){
     const combatant=b=>{
       const mobs=s.mobs.filter(m=>m.group==='night'&&D(b,m)<190).sort((a,b)=>D(a,sun)-D(b,sun))
       const m=mobs[b.id%mobs.length]
       const to=active&&m&&D(m,b)>27?m:sun
       const run=D(b,to)>28
       return fight?{hit:!!m&&D(m,b)<46,flare:!!m,heal:b.hp<70,x:run?to.x-b.x:0,y:run?to.y-b.y:0}:{}
     }
     tick(s,party(s).map(combatant),dt)
     s.events.length=0
   }
   hp.push(s.watch?.hp??(s.p.nights>nights?'win':'lost'))
   if(!s.watch)break
 }
 assert(s.mobs.every(m=>m.kind!=='moth'))
 if(s.p.nights)assert.equal(worn(s.p,0)?.key,nights===0?'dome':undefined)
 return [hp.join('/'),s.p.kills-before,Math.round(s.t)]
}
const options=[
 {},{kits:[3,3,3,3]}, {kits:[1,2,3,1]}, {kits:[2,2,2,2]}, {kits:[1,1,0,0],fight:true}, {kits:[1,2,3,1],fight:true,gear:1}, {fight:true,gear:3},
 {fight:true,gear:1,active:true}, {fight:true,gear:3,active:true}, {fight:true,gear:1,active:true,seats:2},{fight:true,gear:1,active:true,seats:4},
 {fight:true,gear:3,active:true,nights:7},{fight:true,gear:3,active:true,nights:15},
]
for(const kits of [[1,1,0,0],[1,2,3,3],[2,1,3,1],[2,2,2,2],[3,3,3,3]])options.push({kits,active:true,fight:true,gear:1})
for(const [i,config] of options.entries()){
 const result=run(config)
 console.log(JSON.stringify(config),result)
 if(i<=6)assert(result[0].includes('lost'))
 if(i>=7&&i<=10)assert(result[0].includes('win'))
}
