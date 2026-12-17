// Give the third stroke half a beat to catch the tip of the returning wave.
// The same stroke follows a clean dodge, a parry or cutting a wisp's thread.
import {Y,clamp} from './world.js'
const {sin,cos,round,abs}=Math
export const shining=a=>a.combo===2&&a.chain>0&&a.chain<=.5
const range=172,speed=375,width=33
export function crest(s,a){
 s.events.push({type:'crescent',x:a.x,y:a.y,owner:a.id,face:a.face})
 if(s.preview)return
 const dx=cos(a.face),dy=sin(a.face)
 ;(s.cuts??=[]).push({x:a.x,y:a.y,dx,dy,along:11,steel:s.p.steel===7?a.id:null,hit:[],n:38+5*s.p.arms,face:a.face})
}
// Project onto the curved front. Each foe is struck at most once,
// even one that rushes across both sides of the arc.
function crosses(c,b,r){
 const x=b.x-c.x,y=b.y-c.y
 const v=c.dx*y-c.dy*x
 if(abs(v)>width+r)return false
 const u=x*c.dx+y*c.dy
 if(u<0)return false
 const bend=Math.min(1,abs(v/width))
 return abs(u-c.along+18*bend*bend)<r+6
}
// Keep a world-space front on the return. It can turn toward its maker
// each tick. Travelling or disconnecting cannot pull it across the sea.
function homeward(c,a,dt){
 if(!a||a.down||a.boat||a.fence||c.age>1.06)return false
 const x=c.x+c.along*c.dx,y=c.y+c.along*c.dy
 const d=Math.hypot(a.x-x,a.y-y)
 if(d<9||d>339)return false
 c.face=Math.atan2(a.y-y,a.x-x)
 c.dx=cos(c.face);c.dy=sin(c.face)
 c.along=60
 const step=dt*speed*1.09
 c.x=x+c.dx*(step-c.along)
 c.y=y+c.dy*(step-c.along)
 c.age+=dt
 return true
}
export function cutStep(s,dt,active,radius,damage,emit){
 if(!s.cuts?.length)return
 for(const c of s.cuts){
   if(c.back){
     if(!homeward(c,s.players[c.steel],dt)){c.done=true;continue}
   }else c.along+=dt*speed
   for(const m of s.mobs){
     if(m.hp<=0||m.locked||m.state==='submerge'||m.state==='listen'||!active(s,m))continue
     if(abs(m.x-c.x)>220||!crosses(c,m,radius(m))||c.hit.includes(m.id))continue
     c.hit.push(m.id)
     damage(s,m,c.n,c.face,136)
   }
   for(const b of s.bolts)if(!b.side&&b.time>0&&crosses(c,b,6)){
     b.time=0;emit(s,'block',b)
   }
   if(c.along>=range){
     if(c.steel==null)c.done=true
     else{c.back=true;c.age=0;c.hit=[];c.n=Math.ceil(c.n*.56)}
   }
 }
 s.cuts=s.cuts.filter(c=>!c.done)
}
export function glint(g,a,x,y,face,glow){
 if(a.fish||a.dash||a.down||a.swing||!a.empower&&!shining(a))return
 const hand=Math.round(face*4/Math.PI)
 const sign=hand>2||hand< -2?-1:1
 const u=x+sign*(a.move?15:13),v=y-(a.move?3:1)
 const k=a.empower?.5:clamp((.5-a.chain)*3.2,0,1)
 const n=round(3+sin(k*3.14)*5)
 glow(g,u,v,n*2.6,'78,242,249',.86)
 g.fillStyle='#57e9f3'
 g.fillRect(u-2,v-2,5,5);g.fillRect(u-n,v-1,2*n+1,3);g.fillRect(u-1,v-n,3,2*n+1)
 g.fillStyle='#fffde8'
 g.fillRect(u-1,v-1,3,3);g.fillRect(u-n,v,2*n+1,1);g.fillRect(u,v-n-2,1,2*n+5)
}
export function drawCuts(g,s,L,T,glow){
 if(!s.cuts?.length)return
 g.save()
 for(const c of s.cuts){
   const x=c.x-L+c.along*c.dx,y=(c.y+c.along*c.dy)*Y-T-9
   const life=c.along/range
   g.globalAlpha=c.back?1:clamp((1-life)*5,0,1)
   glow(g,x,y,41,c.back?'255,145,35':'63,247,255',.57)
   for(let j=0;j<4;j++){
     g.fillStyle=c.back?['#963724b5','#ee6a20','#ffbe55','#fff7ce'][j]:['#27458fa3','#179fcc','#69f9fe','#fffde1'][j]
     const r=j<2?3:2
     for(let v=-width;v<=width;v++){
       const f=v/width,z=f*f
       const u=-18*z-(1-z)*[11,7,4,1][j]+sin(life*11+v*.3)*(3-j)*.5
       g.fillRect(round(x-v*c.dy+c.dx*u)-1,round(y+(v*c.dx+c.dy*u)*Y)-1,r,r)
     }
   }
   for(let j=0;j<29;j++){
     const a=(life*2+j*.23)%1
     const v=sin(j*5)*width,u=-18*(v/width)**2-a*32
     g.fillStyle=c.back?j%4?'#ffe1a7':'#ff8c2e':j%4?'#b6fff4':'#54e1f7'
     g.fillRect(round(x-v*c.dy+c.dx*u),round(y+(v*c.dx+c.dy*u)*Y-8*sin(a*3.14)),1+j%2,2)
   }
 }
 g.restore()
}
