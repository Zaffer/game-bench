import {action,create,fresh,tick,player} from '../dist/sim.js'
import {D,angle,features,braziers,walkable} from '../dist/world.js'
import assert from 'node:assert/strict'
const bell=features[3]
function trial(head,num,wave,delay,equip){
 const p={...fresh(),watch:wave,fires:wave>1?braziers.map(f=>f.id):[],arms:equip,coat:equip,glass:equip,charms:{1:1,3:1}}
 const s=create(p)
 s.mobs=[]
 for(let id=0;id<num;id++)s.players[id]=player(id,p,{x:bell.x,y:bell.y+41,zone:2})
 action(s,s.players[0],'use')
 assert(s.west===wave)
 while(s.waveTime>0)tick(s,[],1/120)
 for(let i=0;i<num;i++){
   const a=s.players[i],angle=Math.PI/8*head+i*.19
   for(let j=115;j>15;j-=5){
     const x=-855+j*Math.cos(angle),y=-750+j*Math.sin(angle)
     if(walkable(x,y,p.tide,8)){Object.assign(a,{x,y});break}
   }
 }
 let range=0,foe=0,hunted='',far='',inputs=[]
 for(let j=0;j<120*30&&s.west===wave&&!p.west;j++){
   for(const m of s.mobs){
     const d=D(m,bell)
     if(process.argv.includes('describe')&&wave===3&&num===4&&head===13&&delay===9&&equip===1&&j%30===0)
       console.log((j/120).toFixed(2),Math.round(m.x),Math.round(m.y),Math.round(d),m.state,m.verse,m.flight?.toFixed(2),m.hp)
     if(d>foe){foe=d;far=m.kind}
   }
   if(j%delay===0){
     inputs=s.players.map((a,i)=>{
       const m=s.mobs.toSorted((l,r)=>D(a,l)-D(a,r))[0]
       const dir=m?angle(a,m):0,d=m?D(m,a):0
       if(D(a,bell)>range&&m&&!a.down){range=D(a,bell);hunted=m.kind}
       if(!m||a.down)return {}
       const rush=m.state==='wind'&&m.timer<.17&&m.timer>.05&&d<80
       return {x:d>25?Math.cos(dir):0,y:d>25?Math.sin(dir):0,hit:d<57,flare:d<157,heal:a.hp<52,dash:rush}
     })
   }
   tick(s,inputs,1/120)
   s.events=[]
 }
 return {wave,num,head,equip,delay,range:Math.round(range),foe:Math.round(foe),far,hunted,seconds:Math.round(s.t),reset:!s.west&&!p.west}
}
for(let wave of [1,2,3]){
 const results=[]
 for(let num of [1,2,4])for(let j=0;j<16;j++)for(let delay of [6,9,16])for(let gear of [0,1])results.push(trial(j,num,wave,delay,gear))
 const failures=results.filter(t=>t.reset)
 const long=results.filter(t=>t.foe>275)
 assert(!failures.length&&!long.length)
 assert(results.every(r=>r.seconds<30))
 const timings=results.toSorted((a,b)=>a.seconds-b.seconds)
 console.log(wave,results.length,'reset',failures.length,'wide',long.length,'slow',results.filter(t=>t.seconds>28).length,'median',timings[144].seconds,'furthest',results.toSorted((a,b)=>b.foe-a.foe)[0])
}
