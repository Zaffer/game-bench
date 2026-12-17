// Weather belongs to the coast. Two keepers looking at the same gap in
// the mist see the lighthouse find it at exactly the same instant.
import {Y,coast,clamp,region,islands,rng,routes} from './world.js'
const {PI,sin,cos,round,min,max,abs}=Math
const lantern=-161*Y-107
const heading=t=>t*.493+2.04
function fan(g,x,y,a,length,spread,alpha){
 const dx=cos(a),dy=sin(a)*Y
 const u=x+length*dx,v=y+length*dy
 const light=g.createLinearGradient(x,y,u,v)
 light.addColorStop(0,'rgba(255,229,154,'+alpha+')')
 light.addColorStop(.28,'rgba(255,214,138,'+(alpha*.69)+')')
 light.addColorStop(.67,'rgba(255,204,151,'+(alpha*.36)+')')
 light.addColorStop(1,'#ffd19800')
 g.fillStyle=light
 g.beginPath()
 g.moveTo(x-4*dy,y+4*dx)
 g.lineTo(u-sin(a)*spread,v+dx*spread*Y)
 g.lineTo(u+sin(a)*spread,v-dx*spread*Y)
 g.lineTo(x+4*dy,y-4*dx)
 g.closePath()
 g.fill()
}
function lens(g,x,y,t,dawn,glow){
 const a=heading(t),lit=dawn?.31:1
 const x0=round(x+9*cos(a)),y0=y+round(3*sin(a))
 // The light gets stronger as it points toward the viewer. Two narrow
 // edges trace the brass and glass in front of the reflector.
 const strength=(.182+.057*sin(a))*lit
 fan(g,x0,y0,a,680,81,strength)
 fan(g,x0,y0,a,653,47,.054*lit)
 for(let side of [-1,1])fan(g,x0,y0,a+side*.102,454,2,.075*lit)
 const alpha=lit*(.36+max(0,sin(a))**30*.28)
 glow(g,x0,y0,41,'255,189,76',alpha)
 g.fillStyle=dawn?'#fff7afbd':'#fffde1'
 g.fillRect(x0-3,y0-2,6,5)
 g.fillRect(x0-5,y0,10,1)
 for(let j=0;j<27;j++){
   const r=(j*121+t*4)%408,theta=a+.11*sin(j*7)
   g.fillStyle=j%3?'#ffe89880':'#fffacaab'
   g.fillRect(round(x0+r*cos(theta)),round(y0+Y*r*sin(theta)+cos(j+t)*2),1+j%2,1)
 }
}
// Horizontal fragments close to the waterline. A small atlas gives
// overlapping banks individually stepped pixel edges, with no blur.
let fog
function seaFog(){
 const c=document.createElement('canvas')
 c.width=306;c.height=53
 const g=c.getContext('2d'),rand=rng(743135)
 for(let j=0;j<470;j++){
   const u=rand()*266+20,r=sin(PI*u/306)
   const v=25+sin(u*.061)*3+(rand()-.5)*29*r*r+3*sin(u*.067)
   const w=round(6+rand()*27),h=round(1+rand()*3)
   g.fillStyle='rgba(158,222,240,'+(.012+.044*r*r*rand())+')'
   g.fillRect(round(u-w/2),round(v-h/2),w,h)
 }
 return c
}
export function banks(g,s,L,T,w,h){
 if(s.p.won||T>235||T+h< -1050)return
 const t=s.t
 for(let j=0;j<24;j++){
   const y=-984+round(j%8*152+34*sin(t*.16+j))
   if(y+27<T||y-27>T+h)continue
   const cx=round((j*1872.87+t*(5+j%4))%3540)-1770
   if(cx-157>L+w||cx+157<L)continue
   const edge=coast(cx,y/Y,s.p.tide)
   if(edge>70)continue
   g.globalAlpha=clamp((70-edge)/95,0,1)*(y< -312?.59:.29)
   g.drawImage(fog??=seaFog(),cx-L-153,y-T-26)
 }
 g.globalAlpha=1
}
const autumn=['#bf4618','#f5b431','#ec7223','#ffce60','#cf331b']
function leaf(g,x,y,c,t){
 const d=sin(t),v=cos(t)
 const n=d>.25?1:d<-.25?-1:0
 g.fillStyle='#51223396';g.fillRect(x-1,y,3,2)
 g.fillStyle=c;g.fillRect(x-1,y,3,1)
 g.fillRect(x-n,y-1,1,1);g.fillRect(x+1+n,y+1,1,1)
 if(v>0){
   g.fillStyle='#ffdc75';g.fillRect(x-n,y,2,1)
 }
}
function canopy(g,t,L,T,w,h){
 if(L> -173||L+w< -1320||T>4||T+h< -606)return
 for(let j=0;j<126;j++){
   const i=j%3
   const [x,y,r]=islands[i===2?9:i?1:2]
   const a=j*2.39,d=r*radiusSeed(j)
   const k=(t*(.146+j%8*.012)+j*.71)%1
   const u=round(x+d*cos(a)+k*36+12*sin(j+t*1.81)-L)
   const v=round((y+d*sin(a))*Y-106*(1-k)+cos(t*2.1+j)*4-T)
   if(u<0||u>w||v<0||v>h)continue
   g.globalAlpha=clamp(min(k,1-k)*5,0,1)
   leaf(g,u,v,autumn[j%5],j+t*3.6)
 }
 g.globalAlpha=1
}
function radiusSeed(j){return .18+.83*((j*.32567)%1)}
// A bank of fog for the northern passage. After the last ferry is
// home it burns off and the windows give way to angled morning light.
export function skylight(g,s,L,T,w,h,glow){
 if(T>275||T+h< -1030||s.finale)return
 const dawn=s.p.won,t=s.t
 g.save()
 const low=clamp((T+h*.5+520)/410,0,1)*clamp((980-abs(L+w/2))/465,0,1)
 if(dawn&&low>0&&abs(L+w/2)<1060){
   g.globalAlpha=low*.66
   const x=round(-155-L+24*sin(t*.07)),y=round(-290-T)
   const beam=g.createRadialGradient(x+12,y-8,7,x+75,y,546)
   beam.addColorStop(0,'#ffefb743');beam.addColorStop(.55,'#ffd6851c');beam.addColorStop(1,'#ffd68500')
   g.fillStyle=beam
   g.fillRect(0,0,w,h)
   for(let j=0;j<7;j++){
     const u=round(x+(j-1)*96+20*sin(j+t*.21))
     fan(g,u-115,y-170,1.18,1333,25+j%3*36,j%2?.062:.086)
   }
 }
 g.globalAlpha=1
 const x=round(-L),y=round(lantern-T)
 if(x>-680&&x<w+680&&y>-420&&y<h+420)lens(g,x,y,t,dawn,glow)
 canopy(g,t,L,T,w,h)
 g.restore()
}
export function stepDust(g,f,x,y,k,oval){
 const run=f.type==='dash'
 const zone=f.soil??=islands[region(f.x,f.y)][4]
 const slide=f.heading||0
 const onWater=zone===3||zone===2||zone===4
 const drift=run?16:0
 const u=round(x-drift*cos(slide)*k),v=round(y-drift*Y*sin(slide)*k)
 if(onWater){
   oval(g,u,v,4+12*k,zone===4?'#a27cd19a':'#8cc3d694',Y,1)
   oval(g,u,v+1,4+14*k,'#1b355567',Y,1)
 }
 const seed=abs(f.x+f.y)*19
 for(let j=0;j<(run?13:5);j++){
   const a=slide+PI+sin(j*13+seed)*1.28+(j%2?1.13:-1.13)
   const dist=3+(j%4*3+(run?15:3))*(1-(1-k)**2)
   const x0=round(x+cos(a)*dist-(run?9:3)*k*cos(slide))
   const y0=round(y+sin(a)*dist*Y-sin(k*PI)*(2+j%4*2.5+(run?6:0)))
   if(zone===1)leaf(g,x0,y0,autumn[j%5],k*7+j)
   else{
     g.fillStyle=onWater?j%3?'#83caddb0':'#c7fffdc9':zone===9?'#ff8145bc':zone===8?'#ffb2bfcc':j%2?'#ffe1a47a':'#d4a96e8f'
     g.fillRect(x0,y0,j%3===0?2:1,1+Number(run||onWater))
   }
 }
}

// The first bell bares the path to the Breakwater. The second exposes
// the causeway and both side passages. The wash moves out from the
// road's crown. Small inlets keep taking water over the edges.
const tidal=[]
export function backwash(g,s,L,T,w,h){
 const p=s.p
 if(!p.tide||T+h<-1100||T> -112)return
 if(!tidal.length){
   const random=rng(61231)
   for(const path of routes){
     if(!path.level||path.y<-2400)continue
     const {x,y,dx,dy,den,w:width,level}=path
     const len=1/Math.sqrt(den),nx=dy/len,ny=-dx/len
     const edge=[]
     for(let j=0;j<len;j+=2){
       const k=j/len
       const u=x+dx*k,v=y+dy*k
       if(coast(u,v,level-1)>-16||coast(u,v,level)>width+10)continue
       edge.push([u,v,random(),random()])
     }
     tidal.push({edge,nx,ny,width,level,west:Math.min(x,x+dx)-100,east:max(x,x+dx)+100,
       north:min(y,y+dy)*Y-68,south:max(y,y+dy)*Y+68})
   }
 }
 const t=s.t,age=t-s.ebb
 for(let {edge,nx,ny,width,level,west,east,north,south} of tidal){
   if(level>p.tide||west>L+w||east<L||south<T||north>T+h)continue
   const outgoing=level===p.tide&&age>=0&&age<3.7
   const progress=outgoing?clamp(age/3.7,0,1):1
   const dist=outgoing?width*(1-(1-progress)**2):width
   for(const [u,v,n,m] of edge){
     if(u<L-88||u>L+w+88||v*Y<T-56||v*Y>T+h+56)continue
     const front=dist+sin(.086*v+.063*u-t*2)*2.2+cos(.09*u-t)*4.6+m*2
     for(const side of [-1,1]){
       const a=sin(.05*v+t*1.84+side*4)
       const wave=front+3*a
       const x=round(u+side*nx*wave-L),y=round(Y*(v+side*ny*wave)-T)
       if(outgoing){
         const span=side*(width+4-wave)
         if(m>.26){
           g.fillStyle=n>.5?'#8ee8fa76':'#31b9ce67'
           g.fillRect(x+round(span*nx*m),y+round(span*ny*m*Y),3+round(n*5),1)
         }
         g.fillStyle='#9bfff362'
         g.fillRect(x-2,y,4+round(m*6),2)
         g.fillRect(x+round(nx*side*n*10),y+round(ny*side*m*7),4,1)
       }
       if(a>.56||outgoing){
         g.fillStyle=n>.45?'#92edf3a3':'#e1ffffb5'
         g.fillRect(x-1,y,3+round(3*m),1)
         if(n>.48)g.fillRect(x+round(n*9-5),y+round(m*9-4),2,1)
       }
     }
   }
 }
}
