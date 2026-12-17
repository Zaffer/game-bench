// A clean ring travels away from the collision, catching the whole pack.
// Keepers can follow it into the breach with the next stroke of a blade.
import {angle,D,Y} from './world.js'
const {PI,sin,cos,abs,round,min}=Math
const reach=136,speed=436
export function peal(s,a,x,y,source){
 const rings=s.rings??=[]
 const q={x,y,source,owner:a.id,r:0,struck:[],heard:[a.id]}
 rings.push(q)
 s.events.push({type:'peal',x,y,player:a.id})
}
function stagger(m){
 return ['crab','hound','wisp','heron'].includes(m.kind)&&m.state!=='dive'
}
export function resonate(s,dt,active,damage){
 if(!s.rings?.length)return
 for(const q of s.rings){
   q.r+=speed*dt
   for(const a of s.players){
     if(!a||a.down||a.fence||a.boat||q.heard.includes(a.id)||D(q,a)>q.r)continue
     q.heard.push(a.id)
     if(!s.taughtPeal){
       s.taughtPeal=true
       s.events.push({type:'message',x:a.x,y:a.y,player:a.id,text:'The counter rings out. Your blades all carry a wave!'})
     }
     if(a.swing&&!a.struck)a.crescent=true
     else a.empower=2.4
     a.mp=min(100,a.mp+18)
     s.events.push({type:'chord',x:a.x,y:a.y,player:a.id})
   }
   for(const m of s.mobs){
     if(m.id===q.source||m.hp<=0||abs(q.x-m.x)>q.r||!active(s,m)||!stagger(m)||q.struck.includes(m.id)||D(q,m)>q.r)continue
     q.struck.push(m.id)
     if(m.state!=='stun'||m.timer<1.22){
       m.state='stun';m.timer=m.total=1.22
     }
     damage(s,m,28+6*s.p.arms,angle(q,m),42)
   }
   for(const b of s.bolts){
     if(b.side||b.time<=0||D(q,b)>q.r)continue
     b.time=0
     s.events.push({type:'block',x:b.x,y:b.y})
   }
 }
 if(s.rings.some(q=>q.r>=reach))s.rings=s.rings.filter(q=>q.r<reach)
}
// Front claws close only while the crab is moving or readying a blow.
// A missed strike or a deflection leaves it completely exposed.
const arc=PI*.56
export const shelled=m=>m.kind==='crab'&&['brace','hunt','wind','cover'].includes(m.state)
export const stopped=(m,dir)=>shelled(m)&&cos(dir-m.face)<-cos(arc)
export function glance(s,m,emit){
 if(m.glanced&&s.t-m.glanced<.28)return
 m.glanced=s.t
 emit(s,'block',m)
 if(!s.taughtShell&&!s.p.won){
   s.taughtShell=true
   emit(s,'message',m,{text:'Crab shell · Strike the green side or counter on gold.'})
 }
}
export function guardArc(g,m,x,y,above=false){
 const guard=shelled(m)
 if(above&&!guard)return
 if(!guard&&m.state!=='rest'&&m.state!=='stun')return
 const r=m.elite?29:24
 g.save();g.translate(x,y);g.scale(1,Y);g.rotate(m.face)
 function band(u,v,c,w){
   g.beginPath();g.arc(0,0,r,u,v)
   g.lineWidth=w;g.strokeStyle=c;g.stroke()
 }
 const left=guard?arc:0,right=guard?2*PI-arc:2*PI
 if(above){
   // A short bright patch at the very back can be seen over the
   // nearest keeper. Avoid painting the full outline over a sprite.
   band(PI-.33,PI+.33,'#132534',4.5)
   band(PI-.33,PI+.33,'#83ffbf',2.4)
 }else{
   band(left,right,'#132534',4.5)
   band(left,right,'#72f5a3',2.4)
 }
 if(guard){
   if(!above&&m.state!=='cover'){
     band(-arc,arc,'#271e37',4)
     g.setLineDash([5,3])
     band(-arc,arc,'#dfdaee',2.3)
     g.setLineDash([])
   }
   for(let side of [-1,1]){
     g.save();g.rotate(side*arc)
     g.fillStyle='#132b37';g.fillRect(r-4,-3,8,6)
     g.fillStyle='#b5ff98';g.fillRect(r-3,-2,6,4)
     g.restore()
   }
 }
 g.restore()
}
export function ripple(g,f,x,y,k){
 const r=min(1,k*1.42)*reach
 g.save()
 g.translate(x,y)
 g.globalAlpha=(1-k)**.74
 for(const [radius,width,c] of [[r,4,'#c36332a3'],[r,2,'#fff1a7'],[r*.87,1,'#86ffe7']]){
   g.beginPath();g.ellipse(0,0,radius,radius*Y,0,0,PI*2)
   g.strokeStyle=c;g.lineWidth=width;g.stroke()
 }
 for(let j=0;j<51;j++){
   const a=j*2.4,d=r*(.8+j%7*.045)
   const u=round(d*cos(a)),v=round(Y*d*sin(a)-sin(PI*k)*(j%3+1)*4)
   g.fillStyle=j%2?'#ffee8a':'#fffae7'
   g.fillRect(u-1,v,3,j%4+1)
 }
 g.restore()
}
