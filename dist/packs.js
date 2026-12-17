// A small group shares attention locally. Only active creatures consider
// tactics. Choices last long enough to read and windups never retarget.
import {angle,D,walkable,clamp} from './world.js'
import {rushSpeed,shotSpeed,chill} from './combat.js'

const {sin,cos,PI,abs,min,max}=Math
const kin=(m,b)=>m!==b&&m.zone===b.zone&&m.group===b.group&&b.hp>0
const awake=(m,b)=>kin(m,b)&&b.state!=='idle'
const idleRadius=176

export function covered(s,m,team,nearest,d){
 const mark=s.players[m.mark]
 if(mark&&!mark.boat&&!mark.down&&D(m,mark)<min(d+90,265)&&
   (s.t<m.considerAt||m.state!=='hunt'&&m.state!=='idle'))return mark
 if(!nearest||d>278)return nearest
 let target=nearest
 if(team.length>1){
   let best=Infinity
   for(const a of team){
     if(a.down)continue
     const dist=D(m,a)
     if(dist>d+94)continue
     // Crabs protect the line. Hunters favour open flanks and birds
     // break up ranged groups. Proximity still matters at knife range.
     let cost=dist-(a===mark?13:0)
     if(dist<34)cost-=31
     if(m.kind==='heron'&&a.cast>0)cost-=33
     if(m.kind==='hound'&&a.drink>0)cost-=24
     for(const b of s.mobs)if(awake(m,b)&&b.mark===a.id)cost+=b.state==='wind'?88:53
     if(cost<best){target=a;best=cost}
   }
 }
 m.considerAt=s.t+.67+m.id%4*.09
 m.mark=target.id
 return target
}
export function hear(s,m,d){
 if(m.group||d<idleRadius)return true
 if(d>231)return false
 for(const b of s.mobs)if(awake(m,b)&&b.alert&&s.t-b.alert<1.35&&D(b,m)<208)return true
 return false
}
// Space out both the starts and the arrivals of attacks. A bolt can be
// in flight while a claw is raised. Each keeper has a separate rhythm.
function reserve(s,m,a,eta){
 if(m.retry>s.t)return false
 const contact=s.t+eta/chill(m)
 for(const b of s.mobs){
   if(b===m||!b.told||b.aimedAt!==a.id)continue
   if(s.t-b.told<.39||abs(contact-b.landAt)<.43){
     m.retry=s.t+.09
     return false
   }
 }
 m.told=s.t;m.aimedAt=a.id;m.landAt=contact
 return true
}
function flank(s,m,dir){
 if(m.steerAt>s.t)return m.orbit
 let best=Infinity,near
 for(const b of s.mobs){
   if(!awake(m,b))continue
   const sep=D(b,m)
   if(sep<best){near=b;best=sep}
 }
 let sign=m.orbit||(m.id%2?1:-1)
 if(near&&best<118){
   const bearing=sin(angle(m,near)-dir)
   if(abs(bearing)>.12)sign=bearing>0?-1:1
 }
 // A shore or a stone can block the wide side. Probe both shoulders
 // before committing to the flank, then keep that choice for a beat.
 const clear=n=>walkable(m.x+cos(dir+n*1.35)*36,m.y+sin(dir+n*1.35)*36,s.p.tide,7)
 if(!clear(sign)&&clear(-sign))sign=-sign
 m.steerAt=s.t+.43
 m.orbit=sign
 return sign
}
function ahead(s,a,dist){
 const lead=a.move?min(dist*.31,39):0
 const x=a.x+lead*cos(a.heading),y=a.y+lead*sin(a.heading)
 if(!lead||!walkable(x,y,s.p.tide,6))return a
 return {x,y}
}
function blocked(s,m,dir,dist){
 for(const b of s.mobs){
   if(!awake(m,b))continue
   const dx=b.x-m.x,dy=b.y-m.y
   const along=cos(dir)*dx+sin(dir)*dy
   if(along<0||along>dist+12)continue
   if(abs(dx*sin(dir)-dy*cos(dir))<21)return true
 }
 return false
}
function rival(s,m,a){
 for(const b of s.mobs)if(awake(m,b)&&b.mark===a.id&&D(b,a)<42&&b.state!=='stun')return b
}
// Returns true when the creature is committed to an attack.
export function hunt(s,m,a,drift,wind,speed){
 const d=D(m,a),dir=angle(m,a),sign=flank(s,m,dir)
 if(m.kind==='crab'){
   const brace=m.turn%2===0
   if(d<(m.elite?51:40)&&m.timer<=0&&reserve(s,m,a,brace?1:.56)){
     m.turn++
     if(brace){
       m.state='brace';m.timer=m.total=.46
     }else wind(s,m,'claw',.56,dir)
     return true
   }
   const close=rival(s,m,a)
   if(close&&d<91&&d>39)drift(dir+1.16*sign,speed)
   else if(d<43)drift(dir+sign*1.77,speed*.64)
   else drift(dir,speed)
 }else if(m.kind==='hound'){
   const run=angle(m,ahead(s,a,d*.58))
   if(d<=117&&m.timer<=-.13&&(!blocked(s,m,run,d)||m.timer<-1.12)&&
     reserve(s,m,a,.53+max(0,d-23)/rushSpeed(m))){
     wind(s,m,'charge',.53,run)
     return true
   }
   const sweep=d>103?.56:d>69?1.31:d<44?2.62:1.83
   drift(dir+sweep*sign,speed)
 }else if(m.kind==='heron'){
   if(m.timer<-.31&&d<165&&reserve(s,m,a,.86)){
     const sink=ahead(s,a,d)
     m.landX=sink.x;m.landY=sink.y
     wind(s,m,'dive',.67,angle(m,sink))
     return true
   }
   drift(dir+(d>143?.57:d<80?2.37:1.67)*sign,speed)
 }else{
   if(m.timer<=0&&weave(s,m,a))return true
   const aim=angle(m,ahead(s,a,d))
   if(m.timer<=0&&d<197&&reserve(s,m,a,.74+d/shotSpeed(m))){
     wind(s,m,'shoot',.74,aim)
     return true
   }
   drift(dir+(d<101?2.66:d<151?1.58:.56)*sign,speed)
 }
 return false
}

// Wisps spend their light shielding a threatened packmate. The thread is
// solid for dash collisions only. The caster is exposed while it holds.
function weave(s,m,a){
 if(m.woven||m.alert==null||s.t-m.alert>4.8||D(m,a)>172)return false
 let protect,value=Infinity
 for(const b of s.mobs){
   if(!awake(m,b)||b.guardedBy||b.kind==='wisp')continue
   const d=D(b,m)
   if(d<36||d>182)continue
   const need=D(a,b)+.36*d+84*(b.hp/b.max)
   if(need<value){value=need;protect=b}
 }
 if(!protect)return false
 m.tether=protect.id
 protect.guardedBy=m.id
 m.woven=true;m.state='weave';m.timer=m.total=3.8
 m.face=angle(m,protect)
 s.events.push({type:'weave',x:m.x,y:m.y})
 if(!s.taughtWeave){
   s.taughtWeave=true
   s.events.push({type:'message',x:m.x,y:m.y,text:'A wisp shields its pack. Dash through the violet thread!'})
 }
 return true
}
function cut(a,m,b){
 const dx=b.x-m.x,dy=b.y-m.y
 const u=clamp(((a.x-m.x)*dx+(a.y-m.y)*dy)/(dx*dx+dy*dy||1),0,1)
 return (m.x+dx*u-a.x)**2+(m.y+dy*u-a.y)**2<=16**2
}
export function tetherStep(s,team,damage){
 for(const m of s.mobs){
   if(!m.tether)continue
   const b=s.mobs.find(o=>o.id===m.tether)
   const a=b&&team.find(a=>!a.down&&a.dash&&cut(a,m,b))
   const broken=m.hp<=0||m.state==='stun'
   if(!a&&!broken&&m.state==='weave'&&m.timer>0&&b?.hp>0&&D(b,m)<216){
     m.face=angle(m,b)
     continue
   }
   delete m.tether
   if(b)delete b.guardedBy
   if(m.state==='weave'){m.state='rest';m.timer=m.total=.4}
   if(a||broken){
     if(a){
       a.mp=min(100,a.mp+26)
       a.empower=2;a.roll=.12
     }
     const spark=a||m
     s.events.push({type:'sever',x:spark.x,y:spark.y,player:a?.id})
     for(const unit of [m,b])if(unit&&unit.hp>0){
       unit.state='stun';unit.timer=unit.total=1.25
       damage(s,unit,a?35:20,angle(spark,unit),64)
     }
   }
 }
 // A despawned caster cannot leave protection behind in a separate wave.
 for(const b of s.mobs)if(b.guardedBy&&!s.mobs.some(m=>m.id===b.guardedBy&&m.tether===b.id))delete b.guardedBy
}
export function collision(s,m,damage,blocked){
 const struck=s.mobs.find(o=>awake(m,o)&&o.kind!=='wisp'&&o.state!=='dive'&&D(m,o)<(o.elite?24:19))
 if(!blocked&&!struck)return false
 m.state='stun';m.timer=m.total=.94
 s.events.push({type:'crash',x:m.x,y:m.y})
 if(struck){
   if(struck.state!=='brace'){struck.state='stun';struck.timer=struck.total=.8}
   damage(s,struck,28,m.face,120)
 }
 return true
}
export function threads(g,s,L,T,Y,glow,oval){
 const t=s.t
 for(const m of s.mobs){
   if(!m.tether||abs(m.x-L-g.canvas.width*.5)>g.canvas.width*.5+230)continue
   const b=s.mobs.find(o=>o.id===m.tether)
   if(!b)continue
   const x=m.x-L,y=m.y*Y-T-12,u=b.x-L,v=b.y*Y-T-11
   if(y<-215||y>g.canvas.height+215)continue
   const alpha=min(1,(m.total-m.timer)*6,m.timer*3)
   const pulse=.5+.5*sin(t*6)
   g.save()
   g.globalAlpha=alpha
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
   g.lineWidth=6;g.strokeStyle='#411253be';g.stroke()
   g.lineWidth=3;g.strokeStyle='#e35fff';g.stroke()
   g.lineWidth=1;g.strokeStyle='#fef4ff';g.stroke()
   for(let j=0;j<6;j++){
     const k=(t*.97+j/6)%1
     const cx=x+k*(u-x),cy=y+k*(v-y)
     const dy=sin(PI*5*k+t*2)*4
     g.fillStyle='#ffbaff';g.fillRect(Math.round(cx),Math.round(cy+dy),2,2)
     glow(g,cx,cy,10,'176,82,255',.57)
   }
   oval(g,u,v,19+pulse*4,'#a737fd6d',.87)
   oval(g,u,v,20+pulse*4,'#faabff',.87,1)
   glow(g,x,y,29,'201,94,255',.63)
   g.restore()
 }
}

// A hunter can see the flare itself. There is no access to a keeper's
// intention, aim or held buttons here. Short shots always get through.
export function incoming(s,m,dist,drift){
 if(m.state==='sidestep'){
   const elapsed=m.total-m.timer
   if(elapsed>.11){
     m.face=m.course
     drift(m.course,(m.kind==='heron'?215:185)*sin(PI*min(1,(elapsed-.11)/.3)))
   }
   if(m.timer<=0){m.state='hunt';m.timer=m.total=.03}
   return true
 }
 if(m.state==='cover'){
   if(m.timer<=0){m.state='hunt';m.timer=m.total=.02}
   return true
 }
 if(m.state!=='hunt'||m.slow||m.dodgeAt>s.t||dist<63||!s.bolts.length||m.kind==='wisp')return false
 if(m.lookAt>s.t)return false
 m.lookAt=s.t+.048
 const shell=m.kind==='crab'
 for(const b of s.bolts){
   if(!b.side||b.returned||b.time<.4)continue
   const x=m.x-b.x,y=m.y-b.y,v=Math.hypot(b.vx,b.vy)
   if(v<1)continue
   const lead=(x*b.vx+y*b.vy)/v,side=(x*b.vy-y*b.vx)/v
   if(lead<(shell?48:75)||lead>157||abs(side)>19)continue
   const aim=Math.atan2(b.vy,b.vx)
   if(shell){
     m.state='cover';m.timer=m.total=.94;m.face=aim+PI;m.dodgeAt=s.t+3.75
   }else{
     const sign=abs(side)>3?(side>0?1:-1):m.orbit||1
     const arc=m.kind==='heron'?1.47:1.83
     const free=dir=>walkable(m.x+cos(dir)*39,m.y+sin(dir)*39,s.p.tide,7)
     let turn=aim-arc*sign
     if(!free(turn)){turn=aim+arc*sign;if(!free(turn))continue}
     m.state='sidestep';m.timer=m.total=.41;m.course=turn;m.dodgeAt=s.t+2.85
   }
   return true
 }
 return false
}
export function bounce(s,m,b){
 if(m.state!=='cover'||m.total-m.timer<.12||b.returned||cos(m.face-angle(m,b))<.12)return false
 if(s.t-m.lastBounce<.34)return false
 m.lastBounce=s.t
 b.side=false;b.returned=true;b.time=1.44;b.n=12
 const speed=Math.hypot(b.vx,b.vy)
 b.vx*=-154/speed;b.vy*=-154/speed
 s.events.push({type:'block',x:m.x,y:m.y})
 return true
}
