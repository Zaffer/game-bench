// The observatory keeps the chart lights aligned. Moths feel for warm
// currents near lit prisms and spiral inward as the lamps go dark.
import {D,angle,clamp,dome,rng} from './world.js'
import {discover} from './tokens.js'
const {sin,cos,PI,abs,floor,max,min}=Math
export const sun={x:-1560,y:1976}
export const columns=[[-103,-49],[103,-49],[95,88],[-95,88],[0,-102]].map(([dx,dy],i)=>({x:sun.x+dx,y:sun.y+dy,i}))
export const beams=['Empty','Flame','Frost','Fork']
export const tints=['#e0a35e','#ffa84b','#75f5f9','#ee91ff']
export const ranges=[0,116,138,119]
const stock=w=>min(5,2+w.wave)-w.slots.filter(Boolean).length
const keepers=(s)=>s.players.filter(a=>a&&!a.boat&&!a.down&&a.zone===19)
const say=(s,text)=>s.events.push({type:'message',...sun,text})
function emit(s,type,b){
 s.events.push({type,x:b.x,y:b.y})
}
export function stargaze(s,a){
 if(!s.p.won||a.boat||D(dome,a)>81||s.watch)return
 s.watch={hp:100,wave:0,slots:columns.map(()=>0),guns:columns.map(()=>({cd:0}))}
 emit(s,'bell',sun)
 say(s,'Set two prisms. Use again to change the light or take it back.')
}
export function watchTask(s){
 const w=s.watch
 if(!w)return 'Visit the observatory'
 if(w.live)return 'Watch '+w.live+' / 3  ·  Light '+w.hp+'%'
 return stock(w)?'Set prisms  ·  '+stock(w)+' left':'Signal at the heart of the bluff'
}
export function watchWay(s,a){
 const w=s.watch
 if(!w)return dome
 if(w.live||!stock(w))return sun
 return columns.filter(c=>!w.slots[c.i]).sort((b,c)=>D(a,b)-D(a,c))[0]||sun
}
export function watchPrompt(s,a){
 const w=s.watch
 if(!w)return
 if(D(a,sun)<48&&!w.live)return {type:'begin',name:'Signal wave '+(w.wave+1),...sun}
 const c=columns.find(b=>D(a,b)<42)
 if(!c)return
 const n=w.slots[c.i]
 if(!n&&!stock(w))return
 const name=n===3?'Lift prism':n?'Change to '+beams[n+1]:'Set a Flame prism'
 return {type:'lens',name,...c}
}
// Entrances avoid the dome, which is taller than the moth flight plane.
const lanes=[-.52,.05,.74,1.42,2.18,2.96,3.64,4.13,5.16]
function plan(s,w){
 const next=rng(10111+s.p.nights*747+w.wave*306)
 const swarm=[]
 const count=[10,17,23][w.wave]
 const group=floor(next()*lanes.length)
 for(let i=0;i<count;i++){
   const lane=(group+floor(i/3)*(3+w.wave)+floor(next()*2))%lanes.length
   const type=w.wave&&i%5===3?2:i%4===1?1:0
   const dir=lanes[lane]+(next()-.5)*.28
   const r=247-31*sin(dir)
   swarm.push({x:sun.x+r*cos(dir),y:sun.y+r*sin(dir),at:s.t+1.65+i*.57+floor(i/4)*1.74,type,spiral:next()>.5?1:-1})
 }
 return swarm
}
export function refocus(s,a,f){
 const w=s.watch
 if(!w)return
 if(f.type==='lens'){
   const n=w.slots[f.i]=(w.slots[f.i]+1)%4
   emit(s,n?'crystal'+n:'pick',f)
   if(!w.live&&!w.wave)say(s,['Prism recovered','Flame · Strong focused light','Frost · Slows the swarm','Fork · Splits to three targets'][n])
   return
 }
 if(w.live)return
 if(!w.slots.some(Boolean)){say(s,'Take a prism to a round base first.');return}
 w.swarm=plan(s,w)
 w.live=w.wave+1
 emit(s,'thunder',sun)
 say(s,w.wave?'Hunt purple moths or stand in the beam to protect the light.':'Keep the moths from drinking the light!')
}
function brood(s,w,f,spawn){
 const m=spawn(s,'f',f.x,f.y,19,'night')
 const n=f.type
 const hp=[158,89,283][n]*(1+.1*w.wave)*(1+.09*s.p.nights)*(1+.63*(keepers(s).length-1))
 Object.assign(m,{x:f.x,y:f.y,morph:n,hp,max:hp,base:hp,state:'hunt',timer:1,face:angle(f,sun),
   speed:[27,47,26][n],power:[13,11,23][n],spin:f.spiral,age:0,cool:1.8})
}
function fly(s,w,m,dt,fire){
 const d=D(m,sun)
 if(d<21){
   w.hp=max(0,w.hp-m.power)
   m.hp=0
   emit(s,'crash',m)
   return
 }
 m.slow=max(0,m.slow-dt);m.flash=max(0,m.flash-dt)
 dt*=m.slow?.54:1
 if(m.state==='stun'){
   m.timer-=dt
   if(m.timer>0)return
   m.state='hunt'
 }
 m.age+=dt
 const dir=angle(m,sun)
 let speed=m.speed
 const weave=clamp(d/80,0,1)
 m.face=dir+m.spin*weave*(m.morph===1?.92*sin(m.age*3.4):.51+.3*sin(m.age*2.75))
 if(m.morph===1&&d<82&&!m.slow)speed*=1.45
 if(m.morph===2){
   if(d<114){
     // Large moths drink at range. A keeper crossing the beam
     // shields the lamp while the rest of the crew chases the source.
     speed=0
     m.face=dir
     const dx=(m.x-sun.x)/d,dy=(m.y-sun.y)/d
     const block=keepers(s).find(a=>{
       const u=a.x-sun.x,v=a.y-sun.y,along=dx*u+dy*v
       return Math.abs(u*dy-v*dx)<19&&along>23&&along<d+5
     })
     m.link=block?block.id:true
     if(!block){
       m.draw=(m.draw||0)+dt
       if(m.draw>=.4){
         m.draw=0;w.hp=max(0,w.hp-2)
         emit(s,'siphon',sun)
       }
     }
   }else m.link=null
   m.cool-=dt
   if(m.cool<=0){
     for(let i=0;i<7;i++)fire(s,m,dir+2*PI*i/7,92,14,false)
     emit(s,'shot',m)
     m.cool=3.85
   }
 }
 // Heavy impacts interrupt flight, but cannot shove a moth off the map.
 m.x+=dt*(speed*cos(m.face)+m.vx*.53)
 m.y+=dt*(speed*sin(m.face)+m.vy*.53)
 m.vx*=1-11*dt;m.vy*=1-11*dt
 m.move=1
}
function prism(s,w,c,dt,swarm,damage){
 const g=w.guns[c.i],n=w.slots[c.i]
 g.cd-=dt
 if(!n||g.cd>0)return
 const inRange=swarm.filter(m=>m.hp>0&&D(c,m)<ranges[n])
 if(!inRange.length)return
 inRange.sort((a,b)=>D(a,sun)-D(b,sun))
 const targets=inRange.slice(0,n===3?3:n===2?2:1)
 for(const m of targets){
   damage(s,m,[0,26,8,14][n],angle(c,m),0)
   if(n===2)m.slow=3.1
 }
 g.at=s.t;g.to=targets.map(m=>[m.x,m.y]);g.cd=[0,.65,.64,.68][n]
 emit(s,'cast',c)
}
function clear(s){
 s.watch=null
 s.mobs=s.mobs.filter(m=>m.group!=='night')
 s.bolts=s.bolts.filter(b=>D(b,sun)>600)
}
export function watchStep(s,dt,spawn,damage,fire){
 const w=s.watch,team=keepers(s)
 if(!team.length){
   clear(s)
   if(w.live)say(s,'The light goes out. The observatory can rekindle it.')
   return
 }
 if(!w.live)return
 while(w.swarm.length&&w.swarm[0].at<=s.t)brood(s,w,w.swarm.shift(),spawn)
 const swarm=s.mobs.filter(m=>m.kind==='moth'&&m.hp>0)
 for(const m of swarm)fly(s,w,m,dt,fire)
 for(const c of columns)prism(s,w,c,dt,swarm,damage)
 if(!w.hp){
   clear(s);emit(s,'thunder',sun)
   say(s,'The moths drank the last light. Try another watch at the dome.')
   return
 }
 if(!w.swarm.length&&!swarm.length){
   w.wave++;w.live=0
   emit(s,'bell',sun)
   if(w.wave===3){
     clear(s)
     s.p.nights++
     s.p.scrap+=8
     if(s.p.nights===1)discover(s,team[0],'dome')
     else say(s,'Night '+s.p.nights+' held · '+w.hp+'% light · +8 brass')
     return
   }
   w.hp=min(100,w.hp+14)
   say(s,'The light grows stronger. Set an extra prism for the next wave.')
 }
}
