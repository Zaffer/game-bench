// Cloud, spray and surface light use a stable world phase. Telegraphs are
// drawn on the ground plane below the actors; the actual bolt is in front.
import {D,Y,angle,clamp} from './world.js'
import {center,spires,spireReach,stormRadius,wingRadius,arcRadius,ray,spin,tip} from './tempest.js'
const {round,cos,sin,PI,floor,abs}=Math
const tau=2*PI
function ring(g,x,y,r,k,color='#ff8667'){
 g.beginPath()
 g.ellipse(x,y,r,r*Y,0,tau*k,tau)
 g.strokeStyle=color;g.lineWidth=2;g.stroke()
}
function step(g,x,y,w,h,color){
 g.fillStyle=color;g.fillRect(round(x),round(y),w,h)
}
function path(g,points,color,width){
 g.beginPath();g.moveTo(...points[0])
 for(let i=1;i<points.length;i++)g.lineTo(...points[i])
 g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function filaments(g,x,y,u,v,t,c){
 const pts=[]
 for(let i=0;i<=14;i++){
   const k=i/14,a=sin(k*PI)*7
   pts.push([x+(u-x)*k+a*cos(i*34+floor(t*18)),y+(v-y)*k+a*sin(i*13+floor(t*16))])
 }
 path(g,pts,c,2.3);path(g,pts,'#deffff',1)
}
export function skyFlash(g,x,y,t,glow){
 const pts=[[x,y+9]]
 let u=x
 for(let i=0;y-i*16>-16;i++){
   u+=sin(i*4.25+floor(t*11))*15
   pts.push([round(u),y-16*i])
   if(i%5===2){
     const side=cos(i)>0?1:-1
     path(g,[[u,y-16*i],[u+15*side,y-16*i+21],[u+11*side,y-16*i+25],[u+32*side,y-16*i+49]],'#adecff',1)
   }
 }
 path(g,pts,'#587dff60',14);path(g,pts,'#6ecbff',6);path(g,pts,'#efffff',2)
 glow(g,x,y,84,'74,152,255',.73)
}
export function rods(g,s,L,T,items,glow,oval){
 const m=ray(s)
 if(!m||abs(L+g.canvas.width/2)>g.canvas.width/2+462||abs(T+g.canvas.height/2-center.y*Y)>g.canvas.height/2+272)return
 g.fillStyle='#080b3670'
 g.fillRect(0,0,g.canvas.width,g.canvas.height)
 const t=s.t
 for(const [i,b] of spires.entries()){
   const lit=m.bits&(1<<i),aimed=m.focus&&D(m.focus,b)<=spireReach&&!lit
   const x=round(b.x-L),y=round(b.y*Y-T),r=spireReach
   if(!lit){
     oval(g,x,y,r,aimed?'#ffffba38':'#ffe58a19')
     oval(g,x,y,r,aimed?'#ffffed':'#ffc65e',Y,1.5)
     oval(g,x,y,r-6,'#ffcc8f92',Y,1)
     for(let j=0;j<16;j++){
       const a=j*tau/16+t*.3
       const u=x+r*cos(a),v=y+Y*r*sin(a)
       step(g,u-1,v-1,3,3,'#fff48c')
       if(aimed)step(g,u,v-6-10*sin(j+t*7),2,4,'#fff')
     }
   }else oval(g,x,y,18,'#43ebf7',Y,2)
   items.push({...b,kind:'rod',lit,aimed,size:46})
 }
 const k=clamp(1-m.timer/m.total,0,1),x=round(m.x-L),y=round(m.y*Y-T)
 if(m.state==='swoop'||m.state==='plummet'){
   const a=angle(m,m.end)
   g.save();g.translate(x,y);g.scale(1,Y);g.rotate(a)
   const r=wingRadius,d=D(m,m.end)
   g.beginPath();g.arc(0,0,r,PI*.5,PI*1.5);g.arc(d,0,r,-PI*.5,PI*.5);g.closePath()
   g.fillStyle='#ff534957';g.fill()
   g.strokeStyle='#ff7865';g.lineWidth=2;g.stroke()
   g.clip()
   g.fillStyle='#ffab6f6a';g.fillRect(-r,-r,(d+r*2)*k,2*r)
   for(let j=0;j<d/32;j++){
     const a=32*(j+k)
     path(g,[[a-9,-14],[a,0],[a-9,14]],'#fff0c6',2)
   }
   g.restore()
 }
 if(m.state==='spin'||m.state==='blade'){
   const facing=spin(m,0),end=spin(m,1),radius=95
   g.save();g.translate(x,y);g.scale(1,Y)
   const start=m.state==='spin'?spin(m,k):facing
   g.beginPath();g.arc(0,0,radius+arcRadius,start,end,m.polarity<0)
   g.arc(0,0,radius-arcRadius,end,start,m.polarity>=0);g.closePath()
   g.fillStyle='#e9326247';g.fill();g.strokeStyle='#ff7b66';g.lineWidth=2;g.stroke()
   for(let j=0;j<15;j++){
     const q=(j+t*2%1)/15
     if(m.state==='spin'&&q<k)continue
     g.save();g.rotate(spin(m,q))
     const sy=m.polarity
     path(g,[[79,0],[98,14*sy],[118,0]],'#ffd48d',2)
     g.restore()
   }
   g.restore()
   const p=tip(m,m.state==='spin'?k:0),u=p.x-L,v=p.y*Y-T
   oval(g,u,v,arcRadius,'#ff7850a8',Y)
   glow(g,u,v-7,37,'244,113,80')
   oval(g,u,v,arcRadius,'#ffdf86',Y,2.2)
   filaments(g,x,y-17,u,v-5,t,'#ff7044')
 }
 if(m.focus){
   const fx=round(m.focus.x-L),fy=round(m.focus.y*Y-T)
   const lock=m.state==='strike'
   const col=lock?'#ff626d':'#c6f6ff'
   oval(g,fx,fy,stormRadius,lock?'#eb254766':'#6dd1f626')
   oval(g,fx,fy,stormRadius,col,Y,1.75)
   ring(g,fx,fy,stormRadius+7,k,col)
   for(let j=0;j<4;j++){
     const a=j*PI/2+(lock?0:t*2),r=stormRadius+5
     const u=fx+cos(a)*r,v=fy+sin(a)*r*Y
     step(g,u-2,v-2,5,5,'#fff5cf')
   }
   if(lock){
     oval(g,fx,fy,stormRadius*k,'#ffda84',Y,2)
     glow(g,fx,fy,43,'241,90,88')
     const target=s.players[m.victim]
     if(target&&D(target,m.focus)<stormRadius){
       // Motion reads even when a boat's worth of keepers pile into
       // the tracking circle. The chevrons peel away as it locks.
       for(let j=0;j<6;j++){
         const q=j*PI/3,r=stormRadius+8+(k*36)%17
         const x=fx+cos(q)*r,y=fy+sin(q)*r*Y
         const u=cos(q)*5,v=sin(q)*5
         const points=[[x-v-u,y+u-v],[x,y],[x+v-u,y-u-v]]
         path(g,points,'#421431',4);path(g,points,'#fff4c1',1.7)
       }
     }
   }
 }
}
export function rodArt(g,p,x,y,t,glow,oval){
 const col=p.lit?'#6bffff':p.aimed?'#ffefcd':'#ffd154'
 oval(g,x,y,14,'#0a102a')
 for(let j=0;j<6;j++){
   const n=11-j
   step(g,x-n,y-2*j,n*2,2,['#5a4a66','#bb7246','#684155','#362c48','#9c5234','#ecb75a'][j])
 }
 step(g,x-4,y-32,9,24,'#211631')
 step(g,x-2,y-31,5,23,'#ac6546')
 step(g,x-1,y-31,2,22,col)
 for(let i=-1;i<=1;i++){
   const u=x+i*5,v=y-(i?32:39)
   step(g,u-2,v,5,14,'#402049');step(g,u-1,v,3,12,'#bc6950')
   step(g,u,v,1,7,col)
   step(g,u-1,v,3,2,'#fff7cb')
 }
 if(p.lit)filaments(g,x-6,y-29,x+5,y-29,t,'#477bff')
 glow(g,x,y-31,p.aimed?43:23,p.lit?'90,233,255':'255,187,74')
}
export function stormSky(g,s,L,T){
 if(!s.storm||abs(L+g.canvas.width/2)>g.canvas.width/2+424||abs(T+g.canvas.height/2-center.y*Y)>g.canvas.height/2+245)return
 const w=g.canvas.width,h=g.canvas.height,t=s.t
 for(let j=0;j<120;j++){
   const x=round(((j*371.28+t*127-L*.47)%w+w)%w),y=round(((j*192.2+t*253-T*.54)%h+h)%h)
   const d=j%8<6?3:5
   path(g,[[x-d,y-2*d],[x,y]],j%4?'#a6eeff49':'#bcdeff85',1)
 }
 const m=ray(s)
 if(m?.focus&&m.state==='tracking'){
   const b=s.players[m.victim]
   if(!b)return
   const x=b.x-L,y=b.y*Y-T-56
   const k=1-m.timer/m.total
   filaments(g,x+28,y-130,x,y-9,t,'#68a8db')
   const mark=[[x+3,y-6],[x-3,y+1],[x+3,y+1],[x-2,y+8]]
   path(g,mark,'#101725',5);path(g,mark,k<.75?'#affdff':'#ffed7d',2)
 }
 if(m?.focus&&m.state==='strike'){
   const x=m.focus.x-L,y=m.focus.y*Y-T
   filaments(g,x+12,y-255,x,y-m.timer*140,t,'#578cd6')
 }
}
