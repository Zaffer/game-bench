// A glimpse across the sound on the way out of Gullhaven.
import {Y,clamp} from './world.js'
import {drawDory,doryLight} from './dory.js'

const {PI,round,cos,sin,min,max,abs}=Math
let boat
function reflected(g,age,x,y){
 if(!boat){
   boat=document.createElement('canvas')
   boat.width=120;boat.height=80
 }
 const h=boat.getContext('2d')
 h.clearRect(0,0,120,80)
 drawDory(h,60,63,age)
 const alpha=g.globalAlpha
 for(let j=1;j<=28;j++){
   const k=j*.036
   const u=round(sin(j*3.1+age*4)*(1+8*k)+k*3*sin(j*11-age*6))
   g.globalAlpha=alpha*(.23-.16*k)
   g.drawImage(boat,2,65-j*2,116,2,x-58+u,y+1+j,116,1)
 }
 g.globalAlpha=alpha
}
function water(g,x,y,t){
 for(let j=0;j<42;j++){
   const q=(j*.71+t*(.31+(j%4)*.05))%1
   const d=(1-q)**2
   const u=round(x-(7+j%13+q*48)*(1+(j%3)*.11))
   const v=round(y+2+(j%2===0?-1:1)*(2+q*10+2*sin(t*3+j)))
   g.fillStyle=j%4?'rgba(107,246,239,'+d*.47+')':'rgba(217,255,250,'+d*.7+')'
   g.fillRect(u,v,3+j%6,1)
 }
 for(let i=0;i<3;i++){
   const u=round(x+25+i*4),v=round(y+2-i+cos(t*6+i)*.66)
   g.fillStyle=['#efffff','#8de9d5','#48bcc5'][i]
   g.fillRect(u,v,5,1)
 }
}
export function memory(g,d,L,T,glow){
 const x=round(d.x-L),y=round(d.y*Y-T),t=min(d.age,4.399)
 if(x< -148||x>g.canvas.width+148||y< -64||y>g.canvas.height+110)return
 const alpha=clamp(min(t*2.4,(4.4-t)*1.48),0,1)
 const lamp=doryLight(t)
 const pulse=max(0,1-min(abs(t-2.1),abs(t-2.65))*5)
 const u=round(lamp.x),v=round(lamp.y)
 g.save()
 g.translate(x,y);g.scale(d.side,1)
 g.globalAlpha=alpha
 glow(g,0,-20,64,'95,246,234',.2)
 reflected(g,t,0,0)
 water(g,0,0,t)
 for(let j=0;j<16;j++){
   const w=round((13-j*.63)*(.8+.34*sin(j*1.73+t*5)))
   g.fillStyle=j%3?'#edc06a75':'#ffedb397'
   g.fillRect(u+round(3*sin(t*5+j*2)-w/2),5+2*j,w,1)
 }
 drawDory(g,0,0,t)
 g.globalCompositeOperation='lighter'
 glow(g,u,v,16+10*pulse,'255,161,35',.45+.31*pulse)
 if(pulse>.05){
   const r=round(1+pulse*8)
   g.fillStyle='#fffccc'
   g.fillRect(u-r,v,1+r*2,1);g.fillRect(u,v-r,1,1+r*2)
 }
 if(t>3.5){
   for(let j=0;j<87;j++){
     const k=(t-3.5)-j%6*.056
     if(k<=0)continue
     const i=round(29*cos(j*4.832)+k*(17+j%33))
     const z=round(-5-abs(sin(17.78*j))*25-k*(3+j%52))
     g.fillStyle=j%4?'#a3ece1':'#ffe18b'
     g.fillRect(i,z,1+j%2,1)
   }
 }
 g.restore()
 const reply=d.answer
 if(!reply)return
 const age=d.age-reply.at
 if(age>1.24)return
 g.save()
 g.globalCompositeOperation='lighter'
 const sx=reply.x-L,sy=reply.y*Y-T-15
 for(let j=0;j<=38;j++){
   const k=(age-j*.008)/.69
   if(k<0||k>1)continue
   const a=round(sx+(x+u*d.side-sx)*k)
   const b=round(sy+(y+v-sy)*k-sin(k*PI)*49)
   g.globalAlpha=1-j/39
   g.fillStyle=j%2?'#ffd47e':'#eefff8'
   g.fillRect(a-1,b-1+round(sin(j)*j*.12),3,3)
   if(j===0)glow(g,a,b,18,'255,181,75',.78)
 }
 g.restore()
}
