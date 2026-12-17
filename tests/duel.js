import {lamp} from '../dist/calling.js'
import {mooring,create,player,tick,action,fresh,maxHP} from '../dist/sim.js'
import {D,angle} from '../dist/world.js'
export function fight({num=1,gear=0,style=0,rune=0,depth=0,heals=true,fps=120}){
 const p={...fresh(),tide:2,west:true,east:true,arms:gear,coat:gear,glass:gear,rune,depth}
 const s=create(p)
 for(let id=0;id<num;id++)s.players[id]=player(id,p,{x:id*15,y:-1466})
 action(s,s.players[0],'use')
 let damage=0,parries=0,dodges=0
 while(s.t<120&&s.trial){
   const boss=s.mobs.find(m=>m.kind==='warden')
   if(!boss)break
   const inputs=s.players.map((a,i)=>{
     const goal=s.call&&style===2?lamp(s.call):style>=2&&(style!==3||!boss.locked)?mooring(s)||boss:boss
     const dist=D(a,goal),dir=angle(a,goal)
     const close=dist<39
     const danger=boss.state==='wind'&&boss.timer<.16&&boss.timer>.08
     const timed=style===3&&(boss.state==='wind'&&boss.timer>.1&&boss.timer<.205)
     const evade=style===2&&danger
     const attack=style===3?(s.call?s.call.left<.18:timed||boss.state!=='wind'):true
     const moving=style>0&&(evade||!close)
     const heading=dir+(evade?Math.PI*.7:0)
     return {x:moving?Math.cos(heading):0,y:moving?Math.sin(heading):0,hit:attack,flare:true,dash:evade,heal:heals&&a.hp<maxHP(p)*.55}
   })
   tick(s,inputs,1/fps)
   for(const e of s.events){
    if(e.type==='hurt'||e.type==='down')damage+=e.n||1
    if(e.type==='parry')parries++
    if(e.type==='dash')dodges++
   }
   s.events=[]
 }
 return {num,gear,style,rune,win:p.depth>depth,secs:Math.round(s.t),damage,parries,dodges,health:s.players.map(a=>a.hp|0).join('/')}
}
if(import.meta.main){
 const results=[]
 for(let num of [1,2,4])for(let gear of [0,2,3])for(let style of [0,1,2,3])results.push(fight({num,gear,style}))
 for(let style=0;style<4;style++){
   const rows=results.filter(r=>r.style===style)
   console.log(['Stationary','Pursuit','Cut and dodge','Counter'][style],rows.filter(r=>r.win).length,'/',rows.length)
 }
 if(results.some(r=>r.win!==(r.style>=2)))throw Error('Check balance '+JSON.stringify(results.filter(r=>r.win!==(r.style>=2))))
}
