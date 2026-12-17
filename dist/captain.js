// The first two roads look into the same bay. Only one dory answers the
// whistle, including when two keepers choose different roads.
import {D,clamp} from './world.js'
const {abs,sin,sign}=Math
function emit(s,type,a,more){
 s.events.push({type,x:a.x,y:a.y,...more})
}
export function crossing(s,team,dt){
 if(!s.dory){
   if(s.p.tide||s.p.sighting||s.p.won)return
   const a=team.find(a=>!a.down&&abs(a.x)>88&&abs(a.x)<238&&a.y< -74&&a.y> -274)
   if(!a)return
   s.dory={side:sign(a.x),age:0}
 }
 const d=s.dory
 d.age+=dt
 const t=d.age
 const k=clamp(t/2.54,0,1)
 // She coasts to a stop on the deeper side of the causeway.
 d.x=d.side*(37+123*(1-(1-k)**2)+1.6*sin(t*5.1))
 d.y=-355+35*sin(k*1.86)-3*sin(t*3.73)
 if(t>=1.03&&t-dt<1.03){
   emit(s,'lookout',d,{text:'Edda’s lamp? Answer with a flare.'})
 }
 if(t>=2.03&&t-dt<2.03)emit(s,'reply',d)
 if(t>4.44||s.p.tide){
   s.p.sighting=d.answer?2:1
   s.dory=null
 }
}
export function answerLamp(s,a,protect){
 const d=s.dory
 if(d.answer||d.age<.88||d.age>4.09||a.x*d.side<16||D(a,d)>342)return
 d.answer={x:a.x,y:a.y,at:d.age}
 // Take the brighter light if a keeper already has a glass ward.
 let warmed=false
 for(const b of s.players)if(b&&!b.down&&D(b,d)<363){
   if(b.ward<24){
     protect(s.p,b,24)
     warmed=true
   }
   emit(s,'bellLight',b)
 }
 s.p.sighting=2
 emit(s,'lookout',d,{text:warmed?'Her light stays with us.  24 guard':'I know that salute. Edda.'})
}
