import {create,tick,player} from '../dist/sim.js'
import {D,angle,islands,walkable} from '../dist/world.js'
import assert from 'node:assert/strict'
const mean=xs=>xs.reduce((sum,x)=>sum+x,0)/Math.max(xs.length,1)
const nearby=(a,beasts)=>beasts.toSorted((b,c)=>D(a,b)-D(a,c))[0]
function spawnAt(s,i,x,y){
  const p=s.players[i]=player(i,s.p,{x,y})
  for(let r=0;r<110;r+=7)for(let j=0;j<8;j++){
    const q={x:x+r*Math.cos(j*Math.PI/4),y:y+r*Math.sin(j*Math.PI/4)}
    if(walkable(q.x,q.y,s.p.tide,7))return Object.assign(p,q)
  }
  throw Error('No position')
}
function control(s,a,mode,idx){
  if(mode==='still'||!s.mobs.length)return {}
  const m=nearby(a,s.mobs),dist=D(a,m)
  const dir=angle(a,m)
  const early=m.state==='wind'&&m.timer>.22
  const late=m.state==='wind'&&m.timer>.08&&m.timer<.18
  const circle=mode==='dodge'&&dist<74&&m.state==='wind'
  const w=dir+(circle?2.04:0)
  const walk=mode!=='hold'&&(circle||dist>29)
  const smart=mode==='counter'
  return {hit:smart?!early:!circle||dist<40,flare:mode!=='hold'&&dist<162,heal:a.hp<51,
   dash:circle&&late,x:walk?Math.cos(w):0,y:walk?Math.sin(w):0}
}
export function raid(zone,mode='still',num=1,heading=0,seconds=17,gear=0,combo=false){
 const s=create()
 if(gear){
   s.p.arms=s.p.coat=s.p.glass=gear
   if(combo){
     s.p.charms={1:1,3:1}
     s.p.prism=combo==='prism'
     s.p.west=gear>2
   }
 }
 s.mobs=s.mobs.filter(m=>m.zone===zone)
 s.p.tide=2
 const [x,y]=islands[zone]
 for(let j=0;j<num;j++){
   const dir=Math.PI/4*heading+.67*j
   spawnAt(s,j,x+Math.cos(dir)*54,y+Math.sin(dir)*54)
 }
 const count=s.mobs.length
 const after=[],gaps=[],spread=[],last=Array(num).fill(-1),targets=Array(num).fill(0)
 let damage=0,intents=0,pile=0,simultaneous=0,drops=0,checks=0,interval=0,clipped=0
 for(let n=0;s.mobs.length&&n<seconds*120&&s.players.some(a=>!a.down);n++){
   if(n%6===0){
     after.length=0
     for(let a of s.players)after.push(control(s,a,mode,a.id))
   }
   tick(s,after,1/120)
   for(let e of s.events){
     if(e.type==='hurt')damage+=e.n
     if(e.type==='down')drops++
     if(e.type==='danger'){
       intents++
       const m=nearby(e,s.mobs)
       if(!m)continue
       const i=m.mark??nearby(e,s.players).id
       if(s.t-last[i]<.35)simultaneous++
       if(last[i]>=0)gaps.push(s.t-last[i])
       last[i]=s.t
       targets[i]++
     }
   }
   s.events.length=0
   if(n%12===0){
     const active=s.mobs.filter(m=>m.state!=='idle')
     for(let m of active){
       if(active.length===1)continue
       const sep=D(m,nearby(m,active.filter(o=>o!==m)))
       if(sep<40)pile++
       if(sep<16)clipped++
       checks++
       spread.push(sep)
     }
     for(let a of s.players){
       assert(Number.isFinite(a.x)&&Number.isFinite(a.y)&&a.hp>=0)
     }
   }
 }
 return {zone,mode,num,time:+s.t.toFixed(2),kills:count-s.mobs.length,clear:!s.mobs.length,intents,damage,drops,
    simultaneous,attention:targets.filter(Boolean).length,checks,clipped,pile,spread:mean(spread),gap:mean(gaps)}
}
if(import.meta.main){
 const modes=process.argv.slice(2)
 const tier=Number(Bun.env.GEAR)||0,combo=Bun.env.RUNES
 for(const mode of modes.length?modes:['still','hold','pursue','dodge','counter']){
  for(const num of [1,2,4]){
   const rows=[]
   for(const zone of [1,2,3,4,5,9,10,11,12,14,15,16]){
     for(const a of [1,3,5,7])rows.push(raid(zone,mode,num,a,mode==='still'?12:17,tier,combo))
   }
   const sum=k=>rows.reduce((v,r)=>v+Number(r[k]),0)
   const avg=k=>+(sum(k)/rows.length).toFixed(2)
   const rate=(a,b)=>Math.round(sum(a)/Math.max(sum(b),1)*1000)/10
   console.log(mode,num,JSON.stringify({clear:sum('clear'),downs:sum('drops'),ttk:avg('time'),dmg:avg('damage'),intents:avg('intents'),stack:rate('pile','checks'),contact:rate('clipped','checks'),overlap:rate('simultaneous','intents'),spacing:avg('spread'),targets:avg('attention')}))
  }
 }
}
