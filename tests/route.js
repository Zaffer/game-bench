import {lamp} from '../dist/calling.js'
// A real-input simulation bot. No changes to player position, stats or progress.
import {prices} from "../dist/works.js"
import {create,tick,action,target,mooring,party,maxHP} from '../dist/sim.js'
import {features,braziers,D,walkable,angle} from '../dist/world.js'
import assert from 'node:assert/strict'

function path(a,b,tide){
 // A* on a 10px navigation mesh.
 const fringe=[],visited=new Set(),cost=new Map()
 function push(x,y,d,prev){
   const key=x*5000+y
   if(visited.has(key)||cost.get(key)<=d||!walkable(x,y,tide,7))return
   cost.set(key,d)
   const h=D({x,y},b),f=d+h*1.2
   fringe.push({x,y,d,h,f,prev})
 }
 const u=Math.round(a.x/10)*10,v=Math.round(a.y/10)*10
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)push(u+10*i,v+10*j,0,null)
 while(fringe.length&&visited.size<10000){
   let idx=0
   for(let j=1;j<fringe.length;j++)if(fringe[j].f<fringe[idx].f)idx=j
   let p=fringe[idx]
   const tail=fringe.pop()
   if(idx<fringe.length)fringe[idx]=tail
   if(p.h<(b.range||22)){
     const steps=[]
     for(let q=p;q;q=q.prev)steps.unshift(q)
     return steps
   }
   const key=p.x*5000+p.y
   if(visited.has(key))continue
   visited.add(key)
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)push(p.x+i*10,p.y+j*10,p.d+Math.hypot(i,j)*10,p)
 }
 throw Error('No path to '+JSON.stringify(b))
}
function route(westFirst,autoFlare,answer){
 let losses=0
 const s=create(),a=s.players[0],p=s.p
 const step=(input,n=1)=>{
  for(let i=0;i<n;i++){
    tick(s,[input],1/120)
    if(a.down){
      // An unprepared no-dodge route can run dry at the Siren. Check
      // the whole recovery and retry, as well as clean runs below.
      if(!answer&&p.watch===3&&!p.west&&losses===0){
        losses++
        for(let n=0;n<320;n++)tick(s,[],1/120)
        assert(!a.down&&a.zone===2&&a.hp===maxHP(p))
        assert.equal(p.fires.length,2)
        use(3)
        assert.equal(s.west,3)
        continue
      }
      throw Error('Down at '+[a.x,a.y,p.time,p.kills])
    }
    s.events.length=0
  }
 }
 const fight=()=>({hit:true,flare:autoFlare&&s.mobs.some(m=>D(a,m)<140),heal:a.hp<maxHP(p)*.5,
   dash:answer&&s.west===3&&s.waves.some(w=>w.voice&&Math.abs(D(w,a)-w.r)<20)})
 function walk(b,range=38){
   const steps=path(a,{...b,range},p.tide)
   for(let pt of steps){
    for(let i=0;D(a,pt)>5&&i<45;i++){
      let r=angle(a,pt)
      step({...fight(),x:Math.cos(r),y:Math.sin(r)})
    }
    if(D(a,b)<range)return
   }
 }
 function go(idx,exact=false){
   const b=features[idx]
   walk(b,exact?18:({home:60,forge:58,anchor:53,west:50,east:50}[b.type]||29))
 }
 function use(idx){
   go(idx)
   if(target(s,a)?.id!==idx)go(idx,true)
   assert.equal(target(s,a)?.id,idx,'interaction target at '+[a.x,a.y])
   step({use:true})
 }
 function clear(fn,max=50){
  let n=0
  while(!fn()&&n++<max*10){
    const m=(s.call?lamp(s.call):null)||mooring(s)||s.mobs.filter(m=>D(a,m)<235).sort((m,n)=>D(a,m)-D(a,n))[0]
    const r=m?angle(a,m):0,l=m&&D(a,m)>26?1:0
    step({...fight(),x:Math.cos(r)*l,y:Math.sin(r)*l},12)
  }
  if(!fn())throw Error('Clear timeout '+[a.x,a.y,p.hp,p.kills,s.west,s.east,p.tide])
 }
 function west(){
   go(3);clear(()=>!s.mobs.some(m=>m.zone===2))
   use(3);clear(()=>s.west===2)
   for(let f of braziers)use(f.id)
   clear(()=>p.west)
 }
 function east(){
   go(4);clear(()=>!s.mobs.some(m=>m.zone===4))
   use(4)
   for(let i of [6,8,7,8])use(i)
   assert.ok(p.east)
 }
 const totals=[]
 function home(){
  action(s,a,'home')
  if(a.x!==0)walk({x:0,y:0})
  go(1)
  totals.push(p.scrap+[p.arms,p.coat,p.glass].reduce((n,r)=>n+prices.slice(0,r).reduce((a,b)=>a+b,0),0))
  for(let i=0;i<3;i++)for(let k of ['arms','coat','glass'])action(s,a,k)
 }
 for(const fn of westFirst?[west,east]:[east,west]){
   fn();home()
 }
 assert.equal(p.tide,2)
 use(5);clear(()=>p.won,40)
 console.log('win',{westFirst,autoFlare,answer,losses,totals,time:p.time|0,kills:p.kills,health:a.hp,gear:[p.arms,p.coat,p.glass]})
 assert.ok(p.won&&p.depth===1)
 const saved=JSON.stringify(p)
 assert.ok(saved.length<500000);assert.ok(create(JSON.parse(saved)).p.won)
}
for(let side of [true,false])for(let flare of [true,false])for(let answer of [true,false])route(side,flare,answer)
