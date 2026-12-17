// Lightning follows a keeper until the ring snaps shut. A charged ray
// descends to reclaim the current when it strikes a grounded copper spire.
import {D,angle,clamp,shrine,walkable} from './world.js'
import {discover} from './tokens.js'
const {sin,cos,PI,max,min,atan2,hypot}=Math
export const center={x:0,y:3325}
export const spires=[{x:-123,y:3250},{x:123,y:3250},{x:0,y:3460}]
export const spireReach=53
export const stormRadius=57
export const wingRadius=35
export const arcRadius=53
export const ray=s=>s.storm?s.mobs.find(m=>m.kind==='ray'&&m.hp>0):null
export const atCrown=a=>a.zone===20&&!a.boat
const late=m=>m.hp<m.max*.42
const grounded=m=>m.bits===7
const waiting=(m,c)=>!(m.bits&(1<<spires.indexOf(c)))
export function rod(m,a){
 if(!m||grounded(m))return
 return spires.filter(c=>waiting(m,c)).sort((c,d)=>D(a,c)-D(a,d))[0]
}
export function tempestWay(s,a){
 const m=ray(s)
 if(!m)return shrine
 if(m.charged&&m.state!=='swoop'&&m.state!=='plummet'&&m.state!=='blade'&&m.state!=='spin')return rod(m,a)||m
 return m
}
export function tempestTask(s,a){
 const m=ray(s)
 if(!m)return 'Wake the storm at the arch'
 if(m.state==='strike'){
   const victim=s.players[m.victim]
   if(victim&&D(victim,m.focus)>stormRadius)return 'Stay clear of the red circle'
   return (victim&&victim.id!==a.id?'P'+(victim.id+1)+'  ·  ':'')+'Lightning!  ·  Dash clear'
 }
 if(m.state==='stun')return 'Grounded  ·  Strike now'
 if(m.state==='swoop'||m.state==='plummet')return 'Evade the dive'
 if(m.state==='blade'||m.state==='spin')return 'Stay close or clear the sweep'
 if(m.charged){
   if(m.state==='tracking'&&m.victim!==a.id)return 'P'+(m.victim+1)+' draws the lightning'
   const c=rod(m,a)
   return c&&D(a,c)<=spireReach?'Hold here until the flash':'Draw lightning to a gold spire'
 }
 return 'Break through the storm'
}
function emit(s,type,a,extra){
 s.events.push({type,x:a.x,y:a.y,...extra})
}
function state(m,next,duration){
 m.state=next;m.total=m.timer=duration
 m.x0=m.x;m.y0=m.y
}
export function wakeStorm(s,a,spawn){
 if(!s.p.won||s.storm||!atCrown(a)||D(shrine,a)>79)return
 const m=spawn(s,'n',-91,3304,20,'storm')
 s.storm=true
 m.hp=m.max=m.base=Math.round(2670*(1+s.p.squalls*.17))
 Object.assign(m,{charged:true,bits:0,lift:12,loop:0,rush:0,action:'storm',face:angle(m,a),heading:angle(center,m)})
 state(m,'soar',2.7)
 emit(s,'thunder',shrine)
 emit(s,'message',a,{text:'Stand by a gold spire. Leave the red circle so the spire takes the bolt.'})
}
export function closeStorm(s,a){
 s.storm=false
 const away=b=>D(b,center)>650
 s.bolts=s.bolts.filter(away)
 s.surges=s.surges.filter(away)
 s.waves=s.waves.filter(away)
 if(!a)return
 s.p.squalls++
 s.p.scrap+=13
 if(s.p.squalls===1)discover(s,a,'shrine')
 else emit(s,'message',a,{text:'Storm calmed · Squall '+s.p.squalls+' · +13 brass'})
 emit(s,'bell',a)
}
function tracking(m,team){
 if(grounded(m))return team[m.loop%team.length]
 if(m.state==='tracking'&&m.timer<.52||m.state==='strike'){
   const current=team.find(b=>b.id===m.victim)
   if(current)return current
 }
 // Prefer a keeper deliberately baiting the strike, so another keeper
 // can fight or revive without drawing the storm away from the rod.
 let choice,closest=Infinity
 for(const a of team){
   const d=D(rod(m,a),a)
   const score=d-(m.victim===a.id?15:0)
   if(score<closest){closest=score;choice=a}
 }
 return choice
}
function turn(m,a,dt){
 const d=angle(m,a)-m.face
 m.face+=atan2(sin(d),cos(d))*(1-Math.exp(-dt*8))
}
function fly(m,p,k){
 m.x=m.x0+(p.x-m.x0)*k
 m.y=m.y0+(p.y-m.y0)*k
}
function swoop(m,a){
 const dir=angle(m,a),reach=max(148,D(m,a)+52)
 let x=m.x+cos(dir)*reach,y=m.y+sin(dir)*reach
 const d=D({x,y},center)
 if(d>182){x*=182/d;y=center.y+(y-center.y)*182/d}
 m.end={x,y}
 m.face=angle(m,m.end)
 state(m,'swoop',late(m)?.74:.93)
}
function crash(m,at){
 let x=at.x*.65,y=center.y+(at.y-center.y)*.65
 if(!walkable(x,y,2,19)){x=center.x;y=center.y}
 m.end={x,y}
 m.face=angle(m,m.end)
 state(m,'fall',.64)
}
function arc(m){
 state(m,'blade',late(m)?.66:.85)
 m.polarity=m.loop%2?1:-1
 m.head=m.face
}
export function spin(m,k){
 return m.head+m.polarity*(k-.08)*PI*1.47
}
export const tip=(m,k)=>({x:m.x+cos(spin(m,k))*95,y:m.y+sin(spin(m,k))*95})
function spray(s,m,fire){
 for(let i=0;i<11;i++)fire(s,m,m.face+i*2*PI/11,109,16,false)
 emit(s,'shot',m)
}
export function stormStep(s,m,db,fire,hurt){
 const crew=s.players.filter(a=>a&&atCrown(a))
 const team=crew.filter(a=>!a.down)
 if(!team.length){
   closeStorm(s)
   s.mobs=s.mobs.filter(b=>b!==m)
   return
 }
 const boosted=Math.round(m.base*(1+.69*(crew.length-1)))
 if(m.max!==boosted){m.hp=m.hp*boosted/m.max;m.max=boosted}
 m.slow=max(0,m.slow-db);m.flash=max(0,m.flash-db)
 const dt=m.slow?db*.87:db,hit=29+min(8,2*s.p.squalls)
 m.timer-=dt
 const k=clamp(1-m.timer/m.total,0,1),done=m.timer<=0
 const a=tracking(m,team)
 m.attack=0
 if(m.state==='soar'){
   m.heading+=(m.loop%2?1:-1)*dt*(late(m)?1.43:1.12)
   const x=144*cos(m.heading),y=center.y+115*sin(m.heading)
   turn(m,{x,y},dt)
   m.x+=(x-m.x)*dt*4;m.y+=(y-m.y)*dt*4
   m.lift=21+6*sin(s.t*3)
   if(done){
     m.loop++
     if(m.charged){
       m.victim=a.id;m.focus={x:a.x,y:a.y}
       state(m,'tracking',1.64)
       emit(s,'danger',a)
     }else if(m.loop%3===0)arc(m)
     else swoop(m,a)
   }
 }else if(m.state==='tracking'){
   turn(m,a,dt)
   m.attack=.06+.21*k
   m.lift=24+12*k
   m.focus={x:a.x,y:a.y};m.victim=a.id
   if(done){
     state(m,'strike',.86+min(.36,(m.misses||0)*.12))
     emit(s,'lock',m.focus)
   }
 }else if(m.state==='strike'){
   m.attack=.27+.11*k
   if(done){
     const c=rod(m,m.focus)
     const aligned=c&&D(m.focus,c)<=spireReach
     const pulse={x:m.focus.x,y:m.focus.y}
     // The lightning is attached to one lantern. If its keeper stays
     // under the bolt, the charge never reaches the copper. Other crew
     // in the ring can take splash damage but can't spoil the attempt.
     const caught=team.find(b=>b.id===m.victim&&D(b,pulse)<stormRadius&&!b.dash)
     for(const b of team)if(D(b,pulse)<stormRadius)hurt(s,b,hit)
     emit(s,'lightning',pulse)
     if(aligned&&!caught){
       m.misses=0
       m.bits|=1<<spires.indexOf(c)
       m.charged=false
       crash(m,c)
       emit(s,'snap',c)
     }else{
       m.misses=(m.misses||0)+1
       if(aligned){
         caught.mp=100
         emit(s,'message',pulse,{player:caught.id,text:'Your lantern took the bolt! Leave the red circle next time.'})
       }else emit(s,'message',pulse,{text:'Only lightning inside a gold ring can bring her down.'})
       swoop(m,a)
     }
     m.focus=null
   }
 }else if(m.state==='fall'){
   m.lift=36*(1-k*k)
   fly(m,m.end,k*k)
   m.attack=.51
   if(done){
     emit(s,'breaker',m)
     state(m,'stun',grounded(m)?4.3:3.75)
   }
 }else if(m.state==='stun'){
   m.lift=0
   if(done){
     m.charged=!grounded(m)
     m.face=angle(m,a)
     if(!grounded(m)||!m.finishedArc){
       m.finishedArc=grounded(m)
       arc(m)
     }else state(m,'soar',.88)
   }
 }else if(m.state==='blade'){
   m.lift=5+9*k
   m.attack=.04+.34*k
   m.face=m.head-.38*m.polarity*k
   if(done)state(m,'spin',.96)
 }else if(m.state==='spin'){
   m.attack=.41+.36*k
   const p=tip(m,k)
   m.face=spin(m,k)
   for(const b of team)if(D(b,p)<arcRadius)hurt(s,b,hit-4)
   if(done){
     spray(s,m,fire)
     if(m.charged)state(m,'soar',.95)
     else state(m,'stun',2.1)
   }
 }else if(m.state==='swoop'){
   m.lift=17+sin(k*Math.PI)*10
   m.attack=.04+.34*k
   if(done)state(m,'plummet',.42)
 }else if(m.state==='plummet'){
   m.lift=4+13*(1-k)**3
   m.attack=.48+.21*k
   fly(m,m.end,k)
   for(const b of team)if(D(m,b)<wingRadius)hurt(s,b,hit)
   if(done){
     emit(s,'breaker',m)
     if(late(m))spray(s,m,fire)
     if(m.charged)state(m,'soar',1.26)
     else state(m,'stun',1.7)
   }
 }
}
