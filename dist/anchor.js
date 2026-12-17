// A direct flare plants a single anchor per keeper. Its undertow gathers
// light enemies for a follow-up and catches incoming shots. Telegraphs and
// heavy beasts keep their footing, so marked attacks remain predictable.
import {D,move,Y} from './world.js'
const {sin,cos,round,abs}=Math
const duration=1.36,radius=94,capture=43
export function dropAnchor(s,b){
 const eddies=s.eddies??=[]
 if(eddies.some(q=>q.id===b.source))return
 const q={x:b.x,y:b.y,id:b.source,age:0}
 eddies.push(q)
 s.events.push({type:'moored',x:q.x,y:q.y})
}
export function anchorStep(s,dt,active){
 if(!s.eddies?.length)return
 for(const q of s.eddies){
   q.age+=dt
   const power=Math.min(1,q.age*6,(duration-q.age)*4)
   if(power<=0)continue
   for(const m of s.mobs){
     if(m.hp<=0||abs(m.x-q.x)>radius||!active(s,m))continue
     if(!['wisp','crab','heron','hound','moth'].includes(m.kind)||!['idle','hunt','stun','rest','orbit','brace','seek','drift'].includes(m.state))continue
     const d=D(q,m)
     if(d<18||d>radius)continue
     const pull=dt*power*Math.min(183,(d-17)*8)*(m.elite?.54:1)/d
     move(m,(q.x-m.x)*pull,(q.y-m.y)*pull,s.p.tide,6)
   }
 }
 if(s.eddies.some(q=>q.age>=duration))s.eddies=s.eddies.filter(q=>q.age<duration)
}
export function caught(s,b){
 if(!s.eddies?.length)return false
 for(const q of s.eddies){
   if(D(q,b)>capture)continue
   s.events.push({type:'block',x:b.x,y:b.y})
   return true
 }
 return false
}
export function drawAnchors(g,s,L,T,oval,glow){
 if(!s.eddies?.length)return
 for(const q of s.eddies){
   const x=round(q.x-L),y=round(q.y*Y-T),t=q.age
   const alpha=Math.min(1,t*9,(duration-t)*5)
   g.save()
   g.globalAlpha=alpha
   oval(g,x,y,capture,'#45338f7c')
   oval(g,x,y,capture,'#e7c6ff',Y,1)
   // Receding pale foam indicates the direction of the current.
   for(let i=0;i<5;i++){
     for(let j=0;j<29;j++){
       const b=i*1.25664+t*2+j*.067
       const r=radius-j*2.8
       const xx=round(x+cos(b)*r),yy=round(y+sin(b)*r*Y)
       g.fillStyle=j%4===1?'#ffedbd96':'#b8a3ff99'
       g.fillRect(xx-1,yy,3,1)
     }
   }
   glow(g,x,y,24,'174,114,254',.69)
   g.fillStyle='#ffc57f'
   g.fillRect(x-1,y-10,3,14);g.fillRect(x-5,y-7,11,2)
   oval(g,x,y-12,3,'#ffe6aa',1,2)
   for(let i=-7;i<=7;i++)g.fillRect(x+i,y+4-round(i*i*.09),1,2)
   g.fillStyle='#fff3ce'
   g.fillRect(x-8,y-3,3,4);g.fillRect(x+6,y-3,3,4)
   g.restore()
 }
}
