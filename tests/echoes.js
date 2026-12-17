import {lamp} from '../dist/calling.js'
import {create,action,tick,fresh,player,mooring,maxHP} from '../dist/sim.js'
import {D,angle} from '../dist/world.js'

export function echo({depth=1,num=1,taps=6,style='mash',gear=3,prism=true,rune=2,limit=72,x=0,y=-1464,flasks=true}={}){
 const s=create({...fresh(),tide:2,west:true,east:true,won:depth>0,depth,pip:7,trick:2,follows:true,prism,arms:gear,coat:gear,glass:gear===3?2:gear,rune,gems:3,tea:{}})
 for(let j=0;j<num;j++)s.players[j]=player(j,s.p,{x:x+(j-(num-1)*.5)*18,y})
 action(s,s.players[0],'use')
 if(!s.trial)throw Error('No start')
 const boss=s.mobs.find(m=>m.kind==='warden')
 let incoming=0,counters=0,healed=0,dodges=0,stagger=0,actions=0,downs=0
 const timeline=[]
 let frame=0,old=''
 const frequency=taps?120/taps:0
 while(s.trial&&s.t<limit){
  const inputs=s.players.map((a,i)=>{
    const target=['cut','pins'].includes(style)?s.call?lamp(s.call):mooring(s)||boss:boss
    const dist=D(a,target),dir=angle(a,target)
    const wind=boss.state==='wind'
    const danger=wind&&boss.timer<.18&&boss.timer>.065&&D(a,boss)<80
    const dodge=style==='cut'&&danger
    const timing=style==='counter'
    const step=style!=='mash'&&(dist>30||dodge)
    const d=dir+(dodge?1.95:0)
    const hit=timing?(s.call?s.call.left<.18:danger||!wind):!frequency||(frame+i*4)%frequency<frequency*.35
    return {x:step?Math.cos(d):0,y:step?Math.sin(d):0,hit,flare:true,dash:dodge,heal:flasks&&a.hp<maxHP(s.p)*.55}
  })
  frame++
  tick(s,inputs,1/120)
  for(let e of s.events){
   if(e.type==='hurt')incoming+=e.n
   if(e.type==='down')downs++
   if(e.type==='parry')counters++
   if(e.type==='heal')healed++
   if(e.type==='dash')dodges++
   if(e.type==='danger')actions++
   if(e.type==='snap')stagger++
  }
  const sig=boss.state+(boss.state==='wind'?'/'+boss.action:'')+(boss.locked?'*':'')
  if(sig!==old){
   timeline.push([s.t.toFixed(2),sig,Math.round(boss.hp/boss.max*100),(s.players[0].hp|0)])
   old=sig
  }
  s.events.length=0
 }
 return {win:s.p.depth>depth,time:+s.t.toFixed(1),incoming,counters,healed,dodges,downs,actions,stagger,timeline}
}
if(import.meta.main){
 for(let style of ['mash','follow','counter','cut']){
   const rows=[]
   for(let depth of [0,1,2,4])for(let num of [1,2,4])for(let taps of [0,4,6,10]){
     const r=echo({style,depth,num,taps})
     rows.push(r)
   }
   const wins=rows.filter(r=>r.win)
   const mean=key=>Math.round(wins.reduce((n,w)=>n+w[key],0)/(wins.length||1)*10)/10
   console.log(style,wins.length,'/',rows.length,mean('time'),'sec',mean('actions'),'warnings',mean('counters'),'parries',mean('incoming'),'damage')
 }
}
