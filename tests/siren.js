import {create,action,tick,player,fresh} from '../dist/sim.js'
import {features,braziers,angle,D,walkable} from '../dist/world.js'
import assert from 'node:assert/strict'
const nearest=(a,l)=>l.toSorted((b,c)=>D(a,b)-D(a,c))[0]
function exercise(num,gear,spot,mode,numCharms,prism){
 const p={...fresh(),east:true,arms:gear,glass:gear,coat:gear,watch:3,fires:braziers.map(b=>b.id),charms:{},prism}
 const s=create(p)
 s.mobs=[]
 for(let i=0;i<num;i++){
   p.charms[i]=i%numCharms
   s.players[i]=player(i,p,{x:-870+i*16,y:-755,zone:2})
 }
 let presses=0,harm=0,miss=0,cast=0,parry=0,deflect=0,breaks=0,fire=0
 action(s,s.players[0],'use')
 assert(s.west===3)
 while(s.waveTime>0)tick(s,[],1/120)
 const start=s.t
 for(let i=0;i<num;i++){
   const ang=spot*Math.PI/4+i*.28
   let a=s.players[i]
   for(let r=100;r>0;r-=4){
     const x=-870+r*Math.cos(ang),y=-690+r*Math.sin(ang)
     if(walkable(x,y,1,8)){Object.assign(a,{x,y});break}
   }
 }
 let input=[]
 for(let step=0;!p.west&&s.mobs.length&&s.t-start<38;step++){
   const m=s.mobs[0]
   if(step%6===0){
     input=s.players.map((a,i)=>{
       const circuit=mode==='cross'&&s.fires.length
       const stove=nearest(a,circuit?braziers.filter(f=>s.fires.includes(f.id)):braziers)
       const target=mode==='flame'||circuit?stove:m
       const d=D(a,target),dir=angle(a,target)
       const move=mode!=='still'&&d>29
       const avoid=mode==='dash'&&(m.state==='wind'&&m.timer<.12||s.waves.some(w=>Math.abs(w.r-D(w,a))<25))
       const heading=dir+(avoid?.63:0)
       const shooting=mode!=='steel'&&(mode!=='flame'&&!circuit||d<46)
       return {x:avoid||move?Math.cos(heading):0,y:avoid||move?Math.sin(heading):0,
         hit:true,flare:shooting,heal:a.hp<50,dash:avoid}
     })
   }
   tick(s,input,1/120)
   for(const e of s.events){
     if(e.type==='hurt')harm+=e.n
     if(e.type==='danger')presses++
     if(e.type==='cast')cast++
     if(e.type==='parry')parry++
     if(e.type==='block')deflect++
     if(e.type==='perfect')miss++
     if(e.type==='silence')breaks++
     if(e.type==='steam')fire++
   }
   s.events=[]
 }
 assert.equal(p.fires.length,2)
 assert.equal(s.fires.length+fire,2)
 return {num,gear,spot,mode,prism,win:+p.west,ttk:s.t-start,harm,presses,cast,miss,parry,deflect,breaks,fire}
}
const avg=(rows,k)=>Math.round(100*rows.reduce((a,b)=>a+b[k],0)/rows.length)/100
const modes=process.argv.slice(2)
for(let num of [1,2,4])for(let [gear,prism] of [[0,false],[1,false],[2,false],[2,true]]){
 const seq=modes.length?modes:['still','hold','steel','dash','flame','cross']
 const report=[]
 for(let mode of seq){
  const attempts=Array.from({length:8},(_,spot)=>exercise(num,gear,spot,mode,2,prism))
  report.push(mode+' '+['win','ttk','harm','presses','breaks'].map(k=>avg(attempts,k)).join('/'))
 }
 console.log('crew',num,'tier',gear+(prism?'+lens':''),report.join('   '))
}
