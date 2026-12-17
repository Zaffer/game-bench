import {patterns,fabric} from './loom.js'
// All water effects use the shared simulation clock. Wake samples are local
// to the camera so reconnecting or joining at sea costs no network traffic.
import {Y,clamp,D,coast} from './world.js'
import {bounds} from './sail.js'
import {drawSailboat} from './vessels.js'
const {round,sin,cos,atan2,PI,abs,floor}=Math
function trail(g,s,b,view){
 const {t}=s,L=view.left,T=view.top
 const mist=patterns[b.id===4?6:fabric(s.p,b.id)]?.mist
 const track=view.wakes[b.id]??=[]
 const last=track[track.length-1]
 if(last&&(last.age>t||D(last,b)>48))track.length=0
 if(b.move>.06&&(!last||t-last.age>=.028)){
   track.push({x:b.x,y:b.y,age:t,theta:atan2(b.vy,b.vx),speed:b.move,fast:b.boost>0||b.breeze>0})
 }
 while(track.length&&(t-track[0].age>1.14||track.length>46))track.shift()
 for(const point of track){
   const {x,y,age,theta,speed,fast}=point,k=(t-age)/1.14
   const c=cos(theta),h=sin(theta),seed=age*9372
   g.globalAlpha=clamp(1-k,0,1)
   for(let i=-3;i<=3;i++){
     const along=-12+sin(i*5.8+seed)*6
     const across=(i*.33)*(7+(fast?45:32)*k*speed)+cos(seed+i*3.4)*3
     const u=round(x+c*along-h*across-L),v=round((y+h*along+c*across)*Y-T)
     g.fillStyle=fast?'#89f7ff59':'#50ced476'
     g.fillRect(u-2,v-1,8,3)
     if(abs(i)===3||!i){
       g.fillStyle=fast?(mist||'#ddffff'):'#adf6ed'
       g.fillRect(u,v,round(2+3*(1-k)),1+(k<.25?1:0))
     }
   }
 }
 g.globalAlpha=1
}
function spill(g,x,y,t,b){
 const c=cos(b.face),s=sin(b.face)
 const vel=b.move,high=b.boost?1:.48
 for(let i=0;i<14;i++){
   const k=(t*2.4+i*.618)%1,h=sin(k*PI)
   for(const side of [-1,1]){
     const along=21-k*(35+cos(i*6.7)*7)
     const cross=side*(4+k*(12+high*9)+sin(4.2*i)*3)
     const u=round(x+c*along-s*cross),v=round(y+(s*along+c*cross)*Y)
     g.fillStyle=k<.4?'#ddffff':'#85e1dc'
     g.fillRect(u,v,3,2)
     if(k<.83){
       const height=5+h*high*vel*(12+sin(i)*9)
       g.fillStyle='#c1ffff'
       g.fillRect(u,v-floor(height),high>.6?2:1,2)
     }
   }
 }
}
export function drawBoat(g,s,b,x,y,oval){
 oval(g,x+3,y+3,32,'#041c3299',.39)
 const face=atan2(sin(b.face)*Y,cos(b.face))
 drawSailboat(g,x,y,s.t,{id:b.id||0,fabric:b.id===4?6:fabric(s.p,b.id||0),face,move:b.move||0,boost:b.boost?1:0,empty:b.empty,
    fox:!b.empty&&s.p.follows&&s.fox.owner===b.id})
 if(b.move>.06)spill(g,x,y,s.t,b)
}
function gull(g,x,y,t,i){
 const swing=cos(t*8+i)
 const arc=sin(t*2+i)>.28?swing:.16
 g.fillStyle='#3d4854'
 g.fillRect(x-3,y-1,3,2)
 g.fillStyle='#fecc6f';g.fillRect(x+4,y-1,2,1)
 g.fillStyle='#e2eceb';g.fillRect(x-2,y-2,6,3);g.fillRect(x+2,y-3,3,2)
 for(let side of [-1,1])for(let j=0;j<7;j++){
   const top=round(y-3-sin(PI*j/7)*3-arc*j)
   g.fillStyle=j>=5?'#2b2940':side<0?'#b4d3dd':'#fff9ec'
   g.fillRect(x+side*j-1,top,2,2)
 }
}
function leaping(g,x,y,t,side,k){
 const z=round(24*sin(k*PI)),a=(2*k-1)*.66*side
 g.fillStyle='#06263e90';g.fillRect(x-9,y,19,3)
 for(let j=0;j<12;j++){
   const q=round(y-z+sin(a)*j*side),u=x+side*(8-j)
   const h=round(1+3*sin((1+j)*.24))
   g.fillStyle='#103850';g.fillRect(u,q-h,1,h+2)
   g.fillStyle='#63b0b2';g.fillRect(u,q-h,1,2)
   g.fillStyle='#e5fad5';g.fillRect(u,q+1,1,2)
   if(j===2){g.fillStyle='#fffacb';g.fillRect(u,q-2,1,1)}
   if(j===6){g.fillStyle='#386e8a';g.fillRect(u,q-h-2,2,2)}
 }
 g.fillStyle='#5ba6b2'
 for(let j=0;j<4;j++)g.fillRect(x-side*(4+j),round(y-z+sin(a)*11*side-j),1,2*j+1)
 if(z<=13){
   g.fillStyle='#c6ffff'
   for(let j=0;j<9;j++)g.fillRect(x+round(sin(t*3+j*42)*14),y-round(abs(sin(j+t*6))*9),2,2)
 }
}
function openWater(g,view,t){
 const {left:L,top:T}=view,{width:w,height:h}=g.canvas
 // Chopped surface in the open straits. Small oscillating breakers also
 // indicate the boundary of navigable waters beyond the sheltered sea.
 const edge=bounds
 for(let j=floor(T/64)-1;j<(T+h)/64+1;j++)for(let i=floor(L/131)-1;i<(L+w)/131+1;i++){
   const seed=i*831.728+j*93.34
   const u=i*131+floor(51*cos(seed)),v=j*64+floor(31*sin(seed*1.31))
   if(v<310||coast(u,v/Y,2)>-50)continue
   const x=u-L,y=v-T,k=t*.7+seed
   const high=sin(k)
   g.fillStyle=high>.73?'#a5e7dd88':'#639dbe70'
   const swell=floor(sin(k)*4)
   g.fillRect(x+swell,y,22,1)
   g.fillRect(x-7+swell,y+1,12,1)
   g.fillRect(x+19+swell,y+1,7,1)
   if(high>.73){
     g.fillStyle='#c5f9f6aa';g.fillRect(x+6+swell,y-1,8,1)
     g.fillRect(x+25,y-1,2,1)
   }
   if(cos(seed)>.925&&sin(k*.74)>.8){
     for(let m=0;m<5;m++){
       const d=sin(seed*17+m*6.9),f=cos(seed*31-m*5.31)
       const px=round(x+d*29+31*sin(k)),py=round(y+f*18+4*sin(m+t))
       g.fillStyle='#09204070'
       g.fillRect(px,py,9,3);g.fillRect(px-3,py,2,3)
       g.fillStyle='#86ffee8e';g.fillRect(px+6,py,3,1)
     }
   }
 }
 function foam(x,y,dx,dy,span){
   for(let j=0;j<span;j+=6){
     const k=t*3.1+j*.042
     const u=x+dx*j,v=y+dy*j
     for(let m=0;m<4;m++){
       const shift=round(sin(k)*6+cos(k*1.7)*4+cos(j)*3+m*3)
       g.fillStyle=['#13628c','#49d0e0','#cde9ee','#187f9a'][m]
       g.fillRect(u+shift*dy,v+shift*dx,7,5)
     }
   }
 }
 if(L<edge.left+22)foam(edge.left-L,0,0,1,h)
 if(L+w>edge.right-32)foam(edge.right-L,0,0,1,h)
 if(T+h>edge.bottom*Y-32)foam(0,round(edge.bottom*Y-T),1,0,w)
}
export function seaFloor(view,g,s,team,a){
 const {left:L,top:T}=view,{width:w,height:h}=g.canvas,t=s.t
 if(!s.p.won||T+h<247)return
 if(!view.wakes)view.wakes=[]
 openWater(g,view,t)
 for(const b of s.cup?[...team,s.cup.lio]:team){
   if(!b.boat||abs(b.x-view.cx)>w*.5+230||abs(b.y*Y-view.cy)>h*.5+180){view.wakes[b.id]=null;continue}
   trail(g,s,b,view)
 }
 // Fish briefly break through the surface in front of a passing boat.
 if(a.boat&&a.move>.6){
   const k=(t+1.35)%6
   if(k<1.4)for(let i=0;i<3;i++){
     const jump=(k-i*.25)/.83
     if(jump<0||jump>1)continue
     const x=round(a.x+116-jump*94+i*23),y=round(a.y+123+i*14-113*jump)
     if(coast(x,y,2)<-54)leaping(g,x-L,round(y*Y)-T,t,-1,jump)
   }
 }
}
export function seaSky(view,g,s){
 const {left:L,top:T}=view,{width:w,height:h}=g.canvas,t=s.t
 if(!s.p.won||T+h<235)return
 for(let i=0;i<8;i++){
   const u=round((t*37+911*i+3400)%6400-3200),v=round(296+i*254+sin(t*.83+i)*31)
   if(u-L< -67||u-L>w+77||v-T< -43||v-T>h+43)continue
   for(let j=0;j<3;j++)gull(g,u-L-j*22,v-T+round(sin(j*5)*17),t,i+j)
 }
}
