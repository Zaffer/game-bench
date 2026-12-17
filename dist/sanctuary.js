import {D,clamp,angle,walkable,move,lagoon,coast} from './world.js'
import {discover} from './tokens.js'

export const mother={x:1560,y:1996}
const pups=[[1450,1698],[1530,1803],[1664,1794]]
const home=id=>({x:mother.x+(id-1)*36,y:mother.y-18-(id%2)*22})
function family(p){
 return pups.map(([x,y],id)=>({
    x,y,id,face:1.5,trust:0,move:0,flee:0,
    ...((p.seals&1<<id)?{...home(id),trust:1,happy:true}:{})
 }))
}
const count=p=>pups.filter((_,i)=>p.seals&1<<i).length
export function reefGoal(s,a){
 if(s.p.seals===7)return 'The family is together again'
 const seals=s.beach?.pups||[]
 const guide=seals.some(b=>!b.happy&&b.lead===a.id)
 const taking=seals.filter(b=>!b.happy&&b.lead!=null)
 const nervous=seals.some(b=>!b.happy&&b.flee>0&&D(a,b)<92)
 const progress=count(s.p)+' / 3'
 if(!guide&&taking.length&&seals.every(b=>b.happy||b.lead!=null)){
   const ids=[...new Set(taking.map(b=>'P'+(b.lead+1)))]
   return ids.join(' & ')+' · Lead pups to the south shore  ·  '+progress
 }
 return (guide?'Lead pups to the south shore':nervous?'Let the pups settle':'Stand still beside a pup')+'  ·  '+progress
}
export function reefTarget(s,a){
 const seals=s.beach?.pups||[]
 if(s.p.seals===7)return mother
 const mine=seals.filter(b=>!b.happy&&b.lead===a.id)
 if(mine.length)return mother
 return seals.filter(b=>!b.happy&&b.trust<1).sort((b,c)=>D(a,b)-D(a,c))[0]||mother
}
function sound(s,type,b,more){
 s.events.push({type,x:b.x,y:b.y,...more})
}
export function callPups(s,a){
 if(!s.beach||s.beach.called>s.t)return
 s.beach.called=s.t+4
 sound(s,'bell',lagoon)
 if(s.p.seals===7){
   for(const b of s.beach.pups)sound(s,'heart',b)
   sound(s,'message',a,{text:'Three little voices echo the bell.'})
 }else{
   for(const b of s.beach.pups)if(!b.happy){b.flee=0;sound(s,'heart',b)}
   sound(s,'message',a,{text:'Let the pups come to you. Their mother waits by the south shore.'})
 }
}
function approach(b,at,speed,dt,space=0){
 const d=D(b,at)
 b.face=angle(b,at)
 if(d<=space+.2){b.move=0;return}
 const step=Math.min(speed*dt,d-space)
 const x=b.x,y=b.y
 move(b,Math.cos(b.face)*step,Math.sin(b.face)*step,2,5)
 if(D(b,at)>=d-.03){
   // Shove around a piece of coral when the direct path is blocked.
   for(let side of [1,-1]){
     const dir=b.face+1.22*side
     const u=x+Math.cos(dir)*step,v=y+Math.sin(dir)*step
     if(walkable(u,v,2,5)){
       b.x=u;b.y=v;b.face=dir;break
     }
   }
 }
 b.move=clamp(Math.hypot(b.x-x,b.y-y)/dt/50,0,1)
}
function arrive(s,b,a){
 b.happy=true;b.lead=null;b.move=0
 s.p.seals|=1<<b.id
 sound(s,'heart',b)
 sound(s,'crystal'+(b.id+1),b)
 if(s.p.seals===7){
   sound(s,'heart',mother)
   discover(s,a,'lagoon')
 }
}
export function reefStep(s,team,dt){
 const people=team.filter(a=>!a.down&&!a.boat&&a.zone===18)
 if(!people.length){if(s.beach)s.beach=null;return}
 const {t,p}=s
 const beach=s.beach??={pups:family(p),called:0}
 for(const b of beach.pups){
   const i=b.id
   const nearest=people.reduce((prev,a)=>D(b,prev)<D(b,a)?prev:a)
   if(b.happy){
     const k=home(i)
     approach(b,k,70,dt,3)
     if(D(b,k)<5)b.face=D(nearest,b)<78?angle(b,nearest):1.52+Math.sin(t+i)*.8
     continue
   }
   if(b.trust>=1){
     let a=people.find(o=>o.id===b.lead)
     if(!a){b.lead=nearest.id;a=nearest}
     // Once a pup sees its mother, it finishes the last stretch itself.
     const near=D(a,mother)<107||D(b,mother)<101||b.called
     if(near){
       b.called=true
       const k=home(i)
       approach(b,k,122,dt,5)
       if(D(b,k)<10)arrive(s,b,a)
     }else{
       const dest={x:a.x+(i-1)*27,y:a.y-(i%2?29:10)}
       approach(b,walkable(dest.x,dest.y,2,7)?dest:a,D(b,a)>111?149:112,dt,15)
     }
     continue
   }
   const dist=D(b,nearest)
   const scared=people.find(a=>D(b,a)<74&&(a.dash||a.swing||a.cast))
   if(scared){
     if(!b.flee)sound(s,'yip',b)
     b.flee=1.4;b.trust=0;b.away=angle(scared,b)
   }
   if(b.flee>0){
     b.flee=Math.max(0,b.flee-dt)
     const v=b.flee*dt*24
     b.move=b.flee;b.face=b.away
     move(b,Math.cos(b.face)*v,Math.sin(b.face)*v,2,5)
   }else if(dist<66){
     const still=people.find(a=>D(a,b)<66&&a.move<.08&&!a.dash&&!a.swing&&!a.cast)
     b.face=angle(b,still||nearest);b.move=0
     if(still){
       b.trust=Math.min(1,b.trust+dt*.84)
       if(D(still,b)>32)approach(b,still,31,dt,32)
       if(b.trust>=1){
         b.lead=still.id
         sound(s,'heart',b);sound(s,'yip',b)
       }
     }else b.trust=Math.max(0,b.trust-dt*.44)
   }else{
     b.trust=Math.max(0,b.trust-dt*.74)
     approach(b,{x:pups[i][0]+Math.cos(t*.54+i)*16,y:pups[i][1]+Math.sin(t*.37+i*2)*14},28,dt,7)
   }
 }
}

export function sealScene(s,items,team,visible){
 const t=s.t
 if(visible(mother,80)){
   items.push({kind:'seal',x:mother.x+16*Math.sin(t*.62),y:mother.y+46+7*Math.cos(t*.85),
     id:3,adult:true,trust:1,face:s.p.seals===7?.28+1.63*Math.sin(t*.53):-.61+.57*Math.sin(t*.73),move:0,happy:s.p.seals===7,swim:true})
 }
 if(s.beach)for(const b of s.beach.pups)if(visible(b,36))items.push({...b,kind:'seal'})
 if(s.p.seals===7)for(const a of team){
   if(!a.boat||!visible(a,110))continue
   const dir=a.face+Math.PI*.5*(a.id%2?-1:1)
   const x=a.x+Math.cos(dir)*57+Math.cos(a.face)*Math.sin(t*.93)*27
   const y=a.y+Math.sin(dir)*57+Math.sin(a.face)*Math.sin(t*.93)*27
   if(coast(x,y,2)>-16||Math.cos(t*.93)<-.6)continue
   items.push({kind:'seal',x,y,id:a.id%3,face:a.face,swim:true,happy:true,move:a.move,trust:1})
 }
}
