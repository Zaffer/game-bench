import {found} from './salvage.js'
import {skyWay,skyTask} from './orrery.js'
import {plotWay,plotGoal} from './garden.js'
// Navigation in ground coordinates. Host and predicting guest use the same
// inertial helm and shoreline. Only the host can exchange boat and shore.
import {D,angle,walkable,coast,islands,boathouse,outerStart,lagoon,dome,shrine,pearl,dial} from './world.js'
const {hypot,sin,cos,atan2,exp,abs}=Math
export const ports=[boathouse,lagoon,dome,shrine,dial,pearl].map((f,i)=>{
 const zone=i?outerStart+i-1:0
 const [x,y,r,name]=islands[zone]
 return {zone,x:i?x:-116,y:i?y:337,r,name,key:'course'+zone,landmark:f}
})
export const outer=a=>!!a.boat||a.y>700
export const bounds={left:-2320,right:2320,top:289,bottom:3960}
export const underway=(x,y)=>x>bounds.left&&x<bounds.right&&y>bounds.top&&y<bounds.bottom&&coast(x,y,2)<-22
export const seaName=a=>a.y<700?'Gull Sound':a.y>2770?'Stormwater':a.x>512?'The Jade Sea':a.x< -512?'Amber Strait':'The Outer Sea'
export const locationName=a=>a.boat?seaName(a):islands[a.zone][3]
export const defaultPort=p=>ports.find(h=>h.zone&&!p.visited.includes(h.zone))||ports[1]
export const course=(p,a)=>ports.find(h=>h.zone===a.course)||defaultPort(p)
export const interest=(p,a)=>a.boat?course(p,a):a.zone===22?plotWay(p,a):a.zone===21?skyWay(p):ports.find(h=>h.zone===a.zone)?.landmark||boathouse
export function sailTask(p,a){
 if(a.boat){
   const h=course(p,a)
   return h.name+'  ·  '+Math.max(0,Math.round((D(a,h)-(h.zone?h.r:36))*.065))+' m'
 }
 if(a.zone===21)return skyTask(p,a)
 if(a.zone===22)return plotGoal(p,a)
 return 'Explore the coast'
}
function event(s,type,a,extra){
 s.events.push({type,x:a.x,y:a.y,...extra})
}
function shore(a){
 if(a.y<430&&abs(a.x+116)<132)return {type:'land',name:'Land at Gullhaven',x:-117,y:209,zone:0}
 if(a.y<700)return null
 for(const h of ports){
   if(!h.zone||D(a,h)>h.r+94)continue
   const dir=angle(h,a)
   // Find a safe, open patch with room for the entire crew to step out.
   for(let r=h.r-23;r>h.r-99;r-=9)for(const turn of [0,.14,-.14,.26,-.26]){
     const x=h.x+r*cos(dir+turn),y=h.y+r*sin(dir+turn)
     if(D(a,{x,y})<138&&walkable(x,y,2,10))return {type:'land',name:'Land at '+h.name,x,y,zone:h.zone}
   }
 }
 return null
}
export function seaTarget(a){
 if(a.boat)return shore(a)
 if(a.y<700||coast(a.x,a.y,2)>57)return null
 const h=ports.find(h=>h.zone&&D(h,a)<h.r+14)
 if(!h)return null
 const dir=angle(h,a)
 for(let r=h.r+48;r<h.r+104;r+=8){
   const x=h.x+r*cos(dir),y=h.y+r*sin(dir)
   if(underway(x,y))return {type:'castoff',name:'Cast off',x,y,dir}
 }
}
export function setCourse(s,a,h){
 if(!s.p.won)return
 a.course=h.zone
 event(s,'message',a,{text:'Course set for '+h.name})
}
export function makeWay(s,a,f){
 const {p}=s
 if(!p.won||!f)return
 const moor=f.type==='land'
 const launch=f.type==='shed'
 if(launch&&D(a,f)>66)return
 const x=launch?[-109,-52,-177,-11][a.id]:f.x,y=launch?[360,395,392,448][a.id]:f.y
 if(!moor&&!underway(x,y))return
 const zone=moor?f.zone:0
 const face=launch?Math.PI/2:moor?angle(f,ports.find(h=>h.zone===zone)?.landmark||boathouse):f.dir
 Object.assign(a,{boat:!moor,zone,x,y,face,heading:face,move:0,
   inv:1.1,boost:0,dash:0,landing:null,roll:0,swing:0,delay:0,chain:0,repel:0,cast:0,fish:null,vx:0,vy:0})
 if(moor){
   if(!p.visited.includes(zone))p.visited.push(zone)
   if(a.course===zone)a.course=null
   event(s,'pick',a)
 }else{
   if(a.course==null)a.course=defaultPort(p).zone
   event(s,'castoff',a)
 }
 event(s,'wake',a)
}
export const boostTime=p=>found(p,4)?1.32:1.64
// A glancing collision turns the keel along the shore. Try each side
// of the bow so a scallop in the coast cannot trap a digital helm.
function skim(a,x,y,vx,vy,dt){
 const speed=hypot(vx,vy)
 if(speed<.002)return false
 const heading=atan2(vy,vx)
 for(let j=1;j<=6;j++){
   const turn=.245*j
   const length=speed*(.4+.6*cos(turn))
   for(const sign of [-1,1]){
     const theta=heading+sign*turn
     const u=length*cos(theta),v=length*sin(theta)
     if(!underway(x+u,y+v))continue
     a.x=x+u;a.y=y+v;a.vx=u/dt;a.vy=v/dt
     return true
   }
 }
 return false
}
export function sail(s,a,i,dt,hornTarget){
 if(a.breeze>0)a.breeze=Math.max(0,a.breeze-dt)
 const dx=i.x||0,dy=i.y||0,throttle=Math.min(1,hypot(dx,dy))
 let dir=throttle?atan2(dy,dx):a.face
 if(i.flare&&!a.cast){
   a.cast=2.8
   const dest=hornTarget||course(s.p,a)
   event(s,'signalHorn',a,{owner:a.id,face:angle(a,dest)})
 }
 if(i.dash&&!a.roll&&!i.hit){
   a.boost=.64;a.roll=a.lap!=null?1.64:boostTime(s.p)
   a.face=dir
   event(s,'canvas',a,{owner:a.id})
 }
 if(i.hit)a.boost=0
 a.boost=Math.max(0,a.boost-dt)
 const wind=a.lap==null&&s.p.sky?.wind?52*throttle:0
 const speed=i.hit?throttle*58:(a.boost?222+194*Math.min(1,4.1*a.boost):throttle*222)+(a.breeze&&throttle?68:0)+wind
 const k=1-exp(-(i.hit||!speed?11:a.boost?10:8)*dt)
 a.vx+=(speed*cos(dir)-a.vx)*k
 a.vy+=(speed*sin(dir)-a.vy)*k
 if(abs(a.vx)+abs(a.vy)<.1){a.vx=0;a.vy=0}
 // Point at the intended course quickly. The stern continues to slip
 // sideways for a moment as the boat comes about.
 const turn=dir-a.face
 a.face+=atan2(sin(turn),cos(turn))*(1-exp(-dt*18))
 a.heading=a.face
 const vx=a.vx*dt,vy=a.vy*dt,x=a.x,y=a.y
 if(underway(x+vx,y+vy)){a.x+=vx;a.y+=vy}
 else if(!throttle||!skim(a,x,y,vx,vy,dt)){
   if(underway(x+vx,y))a.x+=vx
   else a.vx=0
   if(underway(a.x,y+vy))a.y+=vy
   else a.vy=0
   if(!a.vx&&!a.vy)a.boost=0
 }
 a.move=Math.min(1,hypot(a.vx,a.vy)/200)
 a.walk+=a.move*dt
 a.mp=Math.min(100,a.mp+dt*15)
}
