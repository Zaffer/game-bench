// In the deeper water the loose cable keeps moving under its own weight.
// Gold fairleads mark where it dips below the floor. A keeper can cross
// there, dash through an exposed link, or catch the chain on a fresh cut.
import {Y,angle,D,clamp} from './world.js'
import {heart} from './calling.js'
import {impactDelay,counterTime} from './combat.js'
const {abs,min,max,round,sin,cos,PI,asin}=Math
const limit=238,hub=18,windup=1.24
export function castLoose(s,m){
 if(!s.p.depth)return
 const depth=min(s.p.depth,8),dir=depth%2?1:-1
 const start=angle(heart,m)-dir*1.2
 const gap=depth%3===2?144:109
 const width=max(21,34-depth*2)
 s.reel={age:-windup,start,speed:dir*(1.31+.098*depth),near:gap-width,far:gap+width}
}
export const bearing=r=>r.start+r.speed*max(0,r.age)
export function sheltered(r,d){return d<hub||d>limit||d>r.near&&d<r.far}
// Time to the leading edge of either arm. Negative in the wake of
// the chain, so a strike after it passes never counts as a counter.
export function approach(r,a){
 const d=D(heart,a)
 if(sheltered(r,d))return Infinity
 const q=(angle(heart,a)-bearing(r))*Math.sign(r.speed)
 const distance=q-PI*Math.floor(q/PI+.25)
 const arc=asin(9/d)
 return (distance-arc)/abs(r.speed)+max(0,-r.age)
}
export function gilded(r,a){
 if(a.down||r.age<0||r['p'+a.id]>r.age||a.settle>0||a.delay>0||a.dash>0)return false
 const t=approach(r,a)
 return t>=impactDelay&&t<impactDelay+counterTime
}
export function turnReel(s,team,dt,hurt,emit){
 const r=s.reel
 r.age+=dt
 if(r.age<0)return
 if(r.age<dt)emit(s,'thunder',heart)
 const a=bearing(r)
 const u=cos(a),v=sin(a)
 for(const b of team){
   if(b.down||sheltered(r,D(heart,b)))continue
   const cross=(b.x-heart.x)*v-(b.y-heart.y)*u
   if(abs(cross)>9)continue
   // A single passage cannot hit the same keeper twice.
   if(r['p'+b.id]>r.age)continue
   r['p'+b.id]=r.age+.75
   hurt(s,b,33+min(7,s.p.depth)*3)
 }
}
export function sever(s,a,emit){
 const r=s.reel
 if(!r||r.age<0||!a.precise||!a.poised)return false
 const t=approach(r,a)
 if(t<-.016||t>counterTime||r['p'+a.id]>r.age)return false
 s.reel=null
 a.mp=min(100,a.mp+26);a.empower=2;a.inv=.32
 emit(s,'snap',heart)
 emit(s,'parry',a,{player:a.id})
 return true
}
function ring(g,x,y,r,ink,thick,oval){
 oval(g,round(x),round(y),r,ink,Y,thick)
}
export function drawReel(g,s,L,T,team,glow,oval){
 const r=s.reel
 const u=round(heart.x-L),v=round(heart.y*Y-T)
 if(u< -260||u>g.canvas.width+260||v< -160||v>g.canvas.height+160)return
 const a=bearing(r),dir=Math.sign(r.speed)
 const open=clamp(1+r.age/windup,0,1)
 const ready=team.filter(b=>gilded(r,b))
 const normal=r.age<0?'#ffbd82':'#ff6355'
 g.save()
 g.globalAlpha=.48+.52*open
 for(const radius of [r.near,r.far]){
   ring(g,u,v,radius,'#051a2da8',3,oval)
   ring(g,u,v,radius,'#ffdf7c91',1,oval)
 }
 for(let j=0;j<44;j++){
   const b=j*PI/22+dir*s.t*.16
   for(const radius of [r.near+3,r.far-3]){
     g.fillStyle='#fff3a4'
     g.fillRect(round(u+radius*cos(b)),round(v+radius*sin(b)*Y),2,1)
   }
 }
 // Keep links and the wake below the silhouettes of both combatants.
 for(let sign of [-1,1]){
   const x=sign*cos(a),y=sign*sin(a)
   for(let i=0;i<32;i++){
     const d=hub+i*7
     const px=round(u+x*d),py=round(v+y*d*Y)
     const gold=ready.some(b=>abs(d-D(heart,b))<44&&(b.x-heart.x)*x+(b.y-heart.y)*y>0)
     const bright=gold?'#fff591':normal
     const salt=gold?'#fffce6':'#ffccaa'
     const submerged=d>r.near&&d<r.far
     if(submerged){
       g.fillStyle='#61d8ef';g.fillRect(px-3,py,6,1)
       g.fillStyle='#9bfaf98c';g.fillRect(px-1,py-2,5,1)
       continue
     }
     for(let j=1;j<7;j++){
       const b=a-dir*(.024*j+.001*j*j)
       const m=round(u+sign*d*cos(b)),n=round(v+Y*sign*d*sin(b))
       g.fillStyle=j<3?'#e740413d':'#e7404117'
       g.fillRect(m-4,n-4,8,7)
     }
     g.fillStyle='#171528';g.fillRect(px-4,py-5,9,6)
     g.fillStyle=bright;g.fillRect(px-3,py-4,7,4)
     if(i%2===0){
       g.fillStyle='#412034';g.fillRect(px-2,py-3,5,2)
     }
     g.fillStyle=salt;g.fillRect(px-3,py-5,5,1)
     if(i%8===0||d>230)glow(g,px,py-2,15,gold?'255,245,119':'255,69,67',.45)
   }
   for(const radius of [r.near,r.far]){
     const m=round(u+x*radius),n=round(v+y*radius*Y)
     ring(g,m,n,7,'#261e2e',4,oval);ring(g,m,n,6,'#ffda69',3,oval)
     glow(g,m,n-3,14,'255,224,123',.75)
   }
   for(const d of [54,192,225]){
     const b=a+dir*(.07+(.28-.17*open)*(.5+.5*sin(s.t*6)))
     const m=u+sign*d*cos(b),n=v+sign*d*sin(b)*Y
     for(let j=-6;j<=6;j++){
       const dx=sign*(cos(b)*j+dir*sin(b)*abs(j))
       const dy=sign*(sin(b)*j-dir*cos(b)*abs(j))
       const i=round(m+dx),k=round(n+dy*Y)
       g.fillStyle='#33162a';g.fillRect(i-1,k-2,4,5)
     }
     for(let j=-6;j<=6;j++){
       const dx=sign*(cos(b)*j+dir*sin(b)*abs(j))
       const dy=sign*(sin(b)*j-dir*cos(b)*abs(j))
       g.fillStyle=normal;g.fillRect(round(m+dx),round(n+dy*Y)-1,2,3)
     }
   }
 }
 for(let h=0;h<=9;h++){
   ring(g,u,v-h,16,h===9?'#ffdda3':h%4?'#543240':'#bc6859',4,oval)
 }
 for(let j=0;j<10;j++){
   const b=a+j*PI*.2
   g.fillStyle=normal;g.fillRect(round(u+13*cos(b))-1,round(v+7*sin(b))-11,4,3)
 }
 ring(g,u,v-9,6,'#e99757',4,oval)
 for(let b of ready){
   const x=round(b.x-L),y=round(b.y*Y-T)
   ring(g,x,y,16,'#351d2b',5,oval)
   ring(g,x,y,16,'#ffff9a',2,oval)
   glow(g,x,y,25,'255,245,119',.64)
 }
 g.restore()
}
