// Two whistles from the ferry. The last four beats are the call the
// siblings learnt at the abbey. The same three pitches, in the same places.
import {D,Y,clamp} from './world.js'
import {counterTime,impactDelay,flareCost} from './combat.js'
export const tones=[1,3,2,3]
export const heart={x:0,y:-1414}
export const lights=[
 {x:-114,y:-1431,note:1},
 {x:114,y:-1431,note:2},
 {x:0,y:-1305,note:3}
]
export const lamp=c=>lights[tones[c.index]-1]
export const lit=(c,a)=>!a.down&&D(a,lamp(c))<=c.radius
export const flash=c=>!c.secured&&c.left>=impactDelay&&c.left<counterTime+impactDelay
export const inCourt=a=>D(a,heart)<348
export function beginCall(s,m){
 // Do not let leftover projectiles interrupt the breath between phases.
 s.sweeps=[];s.reel=null
 for(const key of ['bolts','waves','surges'])s[key]=s[key].filter(b=>!inCourt(b))
 s.call={index:0,x:m.x,y:m.y,age:0,left:4.3,total:4.3,base:m.hp,
   radius:Math.max(35,49-2*s.p.depth)+(s.p.lesson?9:0),miss:0}
 Object.assign(m,{state:'listen',action:'',move:0,timer:0,attack:0,face:Math.PI/2,slow:0})
 s.events.push({type:'whistle',x:m.x,y:m.y})
}
export function answer(s,a,m){
 const c=s.call
 if(!c||c.secured||!a.precise||!a.poised||c.left>=counterTime)return false
 c.secured=true
 a.inv=.32;a.mp=Math.min(100,a.mp+26)
 s.events.push({type:'parry',x:m.x,y:m.y,player:a.id})
 return true
}
export function flareNote(s,a){
 // A fresh flare can send the note up the beam ahead of the wave.
 const c=s.call
 if(!c||!lit(c,a)||c.secured)return
 c.secured=true
 c.left=Math.min(c.left,Math.max(.23,1.54-c.age,.65-(c.total-c.left)))
}
export function listen(s,m,team,dt,hurt,damage,emit){
 const c=s.call
 if(!c)return
 c.age+=dt
 const k=clamp(c.age/1.24,0,1),f=k*k*(3-2*k)
 m.x=c.x+(heart.x-c.x)*f;m.y=c.y+(heart.y-c.y)*f
 m.move=k<1?1:0;m.walk+=dt
 m.slow=0
 c.left-=dt
 if(!c.secured&&c.left<.58&&c.left+dt>=.58&&!team.some(a=>lit(c,a)))emit(s,'danger',m)
 if(c.left>0)return
 const place=lamp(c),bearer=team.find(a=>lit(c,a))
 c.burst={...place,start:s.t,good:!!(bearer||c.secured)}
 if(bearer||c.secured){
   emit(s,'crystal'+place.note,place)
   emit(s,'bellLight',m)
   c.index++;c.miss=0
   if(c.index===tones.length){
     s.call=null
     m.state='rest'
     damage(s,m,Math.ceil(m.hp),0)
     return
   }
   m.hp=Math.max(1,Math.ceil(c.base*(1-c.index/tones.length)))
 }else{
   c.miss++
   emit(s,'thunder',m)
   for(let a of team)if(inCourt(a))hurt(s,a,18+Math.min(12,s.p.depth*2))
 }
 c.secured=false
 c.left=c.total=Math.max(1.86,2.58-s.p.depth*.13)+Math.min(2,c.miss)*.6
}
export function callTip(s,a){
 const c=s.call
 if(!c)return ''
 if(c.secured)return 'The light answers'
 if(lit(c,a))return a.cast||a.mp<flareCost?'Hold the light':'Hold here or tap flare'
 if(c.left<.9&&D(a,heart)<57)return 'Counter on gold'
 return 'Stand in the golden light'
}

const {PI,sin,cos,round,abs}=Math
const tau=PI*2
const gold='#ffdb62',hot='#fff8c9',blue='#a7fff5',ink='#17142b'
function chime(g,x,y,n,lit){
 for(let j=0;j<n;j++){
   const u=x+j*6-(n-1)*3,v=y+j*2,note=lit?hot:blue
   g.fillStyle=ink;g.fillRect(u-3,v-6,7,15);g.fillRect(u-4,v+4,9,4)
   g.fillStyle=lit?'#d27529':'#4889a3';g.fillRect(u-2,v-5,5,11)
   g.fillStyle=note;g.fillRect(u-1,v-6,2,11);g.fillRect(u-3,v+5,7,1)
   g.fillStyle=lit?gold:'#75d2da';g.fillRect(u-2,v-4,1,10);g.fillRect(u,v+8,1,2)
 }
}
function mote(g,x,y,t,color){
 const r=round(1.6+1.35*sin(t))
 g.fillStyle=color
 g.fillRect(x-r,y,r*2+1,1);g.fillRect(x,y-r-1,1,r*2+3)
}
function ray(g,x,y,w,skew,h,alpha){
 const beam=g.createLinearGradient(x,y,x,y+h)
 beam.addColorStop(0,'rgba(255,225,109,'+alpha+')')
 beam.addColorStop(1,'rgba(255,160,35,0)')
 g.fillStyle=beam
 g.beginPath();g.moveTo(x-w,y);g.lineTo(x+w,y)
 g.lineTo(x+skew+w*.35,y+h);g.lineTo(x+skew-w*.35,y+h)
 g.closePath();g.fill()
}
export function soundings(g,s,L,T,glow,oval){
 const c=s.call,t=s.t
 const x=round(heart.x-L),y=round(heart.y*Y-T)
 const bearer=s.players.some(a=>a&&lit(c,a))
 const full=bearer||c.secured,ready=flash(c),gain=clamp(c.age*1.7,0,1)
 const w=g.canvas.width,h=g.canvas.height
 g.save()
 g.globalAlpha=gain
 const sky=g.createRadialGradient(x,y,26,x,y,257)
 sky.addColorStop(0,'#0e23456b');sky.addColorStop(.56,'#08193292');sky.addColorStop(1,'#040c23b0')
 g.fillStyle=sky;g.fillRect(0,0,w,h)
 for(let j=0;j<200;j++){
   const a=j*11+sin(j)*.12+t*.11,r=35+j*13%237
   const u=round(x+sin(a)*r),v=round(y+cos(a)*r*Y)
   g.fillStyle=j%2?'#a1faff55':'#59b4df47'
   g.fillRect(u,v,2+j%9,1)
 }
 // The swell reaches Edda on the beat. A player can intercept it
 // where the rings close, or channel the lamplight from the ferry.
 const reach=25+220*c.left/c.total,teal=full||ready
 const rim=ready?gold:full?blue:'#ff7761'
 oval(g,x,y,reach+6,teal?'#185c8c59':'#3f266d44',Y,13)
 oval(g,x,y,reach+3,'#86ebfa67',Y,2)
 oval(g,x,y,reach,rim,Y,2)
 for(let j=0;j<136;j++){
   const a=tau*j/136+t*.26
   const r=reach+10+4*sin(14*a-t*3)+j%4
   const u=round(x+r*cos(a)),v=round(y+r*Y*sin(a))
   g.fillStyle=j%5?blue:'#fff9dc'
   g.fillRect(u,v,1+j%5,1+j%2)
   if(j%5===0){
     g.fillStyle='#99daf688';g.fillRect(u,v-4,2,2)
   }
 }
 glow(g,x,y-29,64,'69,223,255',.65)
 oval(g,x,y,26,ready?hot:'#5ce1f8',Y,1.8)
 for(let j=0;j<8;j++){
   const a=tau*j/8+t
   g.fillStyle=ready?hot:'#92fcf3'
   g.fillRect(x+round(27*sin(a)),y+round(27*Y*cos(a)),2,2)
 }
 for(let l of lights){
   const u=round(l.x-L),v=round(l.y*Y-T)
   const active=l.note===tones[c.index]
   if(active){
     const r=c.radius
     glow(g,u,v-8,r*1.55,'255,164,25',full?.82:.6)
     ray(g,u,v,r-6,-40,-128,.26)
     for(let j=0;j<5;j++){
       const dx=sin(t+j*5)*r*.7
       ray(g,u+dx,v,3+j%2*3,-49, -107-j*15,.15)
     }
     oval(g,u,v,r,'#ffb01648')
     oval(g,u,v,r,'#452a26',Y,4)
     oval(g,u,v,r,full?hot:gold,Y,2.4)
     oval(g,u,v,r-6,'#fff9aaab',Y,1)
     for(let j=0;j<40;j++){
       const age=(t*.7+j*.1453)%1
       const a=j*3.46+t*.58,dx=sin(a)*r
       const uu=round(u+dx-age*10),vv=round(v+cos(a)*r*Y-age*45)
       if(j%5===0)mote(g,uu,vv,t*7+j,hot)
       else{
         g.fillStyle=j%3?hot:gold
         g.fillRect(uu,vv,1,2)
       }
     }
     // A shining stream joins Edda and the keeper who took shelter.
     if(full){
       for(let j=0;j<34;j++){
         const age=(j*.086+t*.88)%1
         const xx=round(u+(x-u)*age+sin(j*4+t)*3)
         const yy=round(v+(y-v)*age-26*sin(age*PI)+cos(j*3+t)*4)
         g.fillStyle=j%2?blue:hot;g.fillRect(xx,yy,2,2)
       }
     }
   }else{
     oval(g,u,v,22,'#11223c99')
     oval(g,u,v,22,'#88e0ea87',Y,1)
     glow(g,u,v-6,22,'62,178,255',.44)
     chime(g,u,v-9,l.note,false)
   }
 }
 if(c.burst?.good){
   const u=c.burst.x-L,v=c.burst.y*Y-T
   const k=clamp((s.t-c.burst.start)*1.53,0,1)
   if(k<1){
     g.globalAlpha=1-k
     oval(g,u,v,c.radius+65*k,hot,Y,2)
     oval(g,x,y,26+46*k,hot,Y,2)
     glow(g,u,v,85,'255,192,66',.54)
   }
 }
 g.restore()
}
export function beacon(g,s,L,T,glow){
 const c=s.call,l=lamp(c)
 const x=round(l.x-L),y=round(l.y*Y-T-c.radius*Y-22+sin(s.t*5)*2)
 glow(g,x,y,21,'255,170,47',.65)
 chime(g,x,y,l.note,true)
 g.fillStyle=ink
 for(let i=-7;i<=7;i++)g.fillRect(x+i,y+16-round(abs(i)*.68),2,5)
 g.fillStyle=hot
 for(let i=-6;i<=6;i++)g.fillRect(x+i,y+17-round(abs(i)*.68),1,2)
 const u=round(-L),v=round(heart.y*Y-T)
 if(flash(c)){
   glow(g,u,v-42,47,'255,213,84',.55)
   for(let j=0;j<8;j++){
     const a=tau*j/8
     mote(g,u+round(27*cos(a)),v-34+round(33*sin(a)),2,hot)
   }
 }
 for(let j=0;j<c.index;j++){
   const a=tau*j/4+s.t*1.75
   const xx=u+round(32*cos(a)),yy=v-43+round(12*sin(a))
   glow(g,xx,yy,13,'255,192,32',.71)
   mote(g,xx,yy,s.t*7+j,hot)
 }
}
