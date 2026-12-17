import {Y,clamp,D,hammer,grates,worksYard,rng} from './world.js'
import {whiteHot,finished,radius,threatened} from './foundry.js'
import {drawHammer} from './hammer.js'
const {sin,cos,PI,round,floor,abs,sqrt}=Math,tau=2*PI
const dark='#10101e',fire='#ff7041',hot='#ffdf68',blue='#64f6ff',ice='#cbfff4'
const pipes=[
 [[-574,-1305],[-574,-1253],[-592,-1232],[-592,-1197]],
 [[-619,-1309],[-619,-1216],[-592,-1197],[-568,-1156],[-535,-1123],[-495,-1123]],
 [[-556,-1326],[-512,-1326],[-471,-1285],[-443,-1285],[-443,-1248]]
]
export function yard(){
 const canvas=typeof document==='undefined'?new OffscreenCanvas(486,275):document.createElement('canvas')
 canvas.width=486;canvas.height=275
 const g=canvas.getContext('2d'),rand=rng(8555)
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(round(x),round(y),w,h)}
 function pipe(x,y,u,v){
   const l=Math.ceil(Math.hypot(u-x,v-y))
   for(const [dx,dy,w,h,c] of [[-4,-2,10,9,'#191024'],[-4,-4,9,9,dark],
    [-3,-3,7,7,'#612639'],[-3,-3,6,5,'#b25127'],[-2,-3,4,4,'#df8140'],[-2,-2,2,1,'#ffd277']]){
     for(let j=0;j<l;j++){
       const r=j/l,a=x+r*(u-x),b=y+r*(v-y)
       box(a+dx,b+dy,w,h,c)
     }
   }
 }
 function joint(x,y){
   for(const [a,b,c] of [[7,5,dark],[6,4,'#3a3944'],[5,3,'#96604d'],[4,2,'#303040']]){
     box(x-a,y-b,a*2+1,b*2+1,c)
   }
   box(x-5,y-4,9,1,'#efa760')
   box(x-4,y-2,2,2,'#cedac7')
   box(x+3,y-1,1,1,hot)
 }
 g.translate(243,137);g.scale(1,Y)
 const shade=g.createRadialGradient(0,0,0,0,0,193)
 shade.addColorStop(0,'#1a1426aa');shade.addColorStop(.82,'#1a162744');shade.addColorStop(1,'#11132700')
 g.fillStyle=shade;g.fillRect(-205,-202,410,404)
 g.resetTransform()
 g.translate(793,137-round(worksYard.y*Y))
 // Slabs of firebrick within the pipes. Let the edge erode into clinker.
 for(let y=-1337;y<-1091;y+=17)for(let x=-700;x<-390;x+=29){
   const d=Math.hypot(x+542,y+1210)
   if(d+rand()*41>156||rand()<.18)continue
   const u=x+(y%2?14:0),v=y*Y
   box(u,v,28,9,'#170f1f65')
   box(u,v,27,7,['#64505788','#78524c76','#835c4787','#513f4f98'][floor(rand()*4)])
   box(u,v,27,1,'#c88d692d')
   box(u,v+1,1,5,'#c88d692d')
   for(let j=0;j<10;j++)box(u+rand()*25,v+rand()*7,2,1,'#26193149')
 }
 // Handfuls of hot clinker and ore slowly grading into cooler ash.
 for(let j=0;j<620;j++){
   const a=j*2.39,r=46+rand()*141,x=-550+cos(a)*r,y=(-1210+sin(a)*r)*Y
   const n=round(rand()*3)
   box(x,y,n+1,n+1,'#130f1e77')
   box(x-1,y,n+1,n,'#3d283a77')
   box(x-1,y-1,n,1,j%13?'#af76566c':'#ff873d')
 }
 for(let path of pipes){
   for(let j=1;j<path.length;j++){
     const [x,y]=path[j-1],[u,v]=path[j]
     pipe(x,y*Y,u,v*Y)
   }
 }
 for(let path of pipes)for(let j=1;j<path.length;j++){
   const [x,y]=path[j-1],[u,v]=path[j]
   joint(x,y*Y)
   if(Math.hypot(u-x,v-y)>35)joint((x+u)/2,(y+v)*Y/2)
 }
 return canvas
}
function grate(g,x,y,b,i,done,t,glow,oval){
 const waiting=b&&!b.combat&&!done,live=b?.combat
 const phase=b?.age??-1
 const heat=live||waiting||b?.lit&(1<<i)
 const flash=!live&&heat&&whiteHot(b)
 const steam=phase>=1&&phase<=1.77&&heat
 const cooling=phase>1.15&&phase<1.86
 const lock=b?.ready&(1<<i)
 const active=live||!done&&waiting
 const color=flash?lock?ice:hot:live?fire:done?'#a0ffba':waiting?blue:'#f8904b'
 const valve=heat?clamp(phase,0,1)*clamp(1.64-phase,0,1):0
 const base=active?(live?'#862736':'#216372'):'#572835'
 oval(g,x+1,y+3,32,'#160e208a')
 oval(g,x,y+2,30,dark)
 oval(g,x,y+1,28,'#692e2e')
 oval(g,x,y,29,'#ae5943')
 oval(g,x,y-1,28,'#4d343d')
 oval(g,x,y-1,27,'#ae6f4a',Y,2)
 oval(g,x,y-1,23,dark)
 oval(g,x,y-1,22,base)
 if(!done||live){
   const r=14+valve*10
   glow(g,x,y-1,21+r,waiting?'55,221,251':'255,78,12',.39+valve*.3)
   oval(g,x,y-2,r,waiting?'#5ae1ff88':'#ff481d88',.44)
 }
 for(let j=-4;j<=4;j++){
   const h=round(sqrt(21*21-(j*5)**2)*Y)
   g.fillStyle=dark;g.fillRect(x+j*5-1,y-h-2,4,h*2+2)
   g.fillStyle=j%2?'#77505a':'#64464c';g.fillRect(x+j*5-1,y-h-2,3,h*2+1)
   g.fillStyle=waiting?'#5ebfce':'#d0774b';g.fillRect(x+j*5-1,y-h-2,1,h*2)
 }
 for(let j=0;j<12;j++){
   const a=j*tau/12,u=x+round(25*cos(a)),v=y-1+round(14*sin(a))
   g.fillStyle=dark;g.fillRect(u-2,v-1,4,3)
   g.fillStyle=j%3?color:ice;g.fillRect(u-1,v-1,2,2)
 }
 if(active&&!cooling){
   const left=clamp(1-phase,0,1)
   oval(g,x,y,radius,live?'#ff352f2a':'#68fcff25')
   oval(g,x,y,radius,'#221223',Y,4)
   oval(g,x,y,radius,color,Y,2)
   if(phase<=1){
     oval(g,x,y,5+(radius-5)*left,flash?hot:ice,Y,1.4)
     g.strokeStyle=flash?'#fff8c6':color;g.lineWidth=3
     g.beginPath();g.ellipse(x,y,35,35*Y,0,-PI/2,-PI/2+tau*(1-left));g.stroke()
   }
   if(flash){
     glow(g,x,y-4,39,'255,208,36',.7)
     for(let j=0;j<4;j++){
       const a=j*PI/2+t*3,u=x+round(radius*cos(a)),v=y+round(radius*sin(a)*Y)
       g.fillStyle='#fff8bb';g.fillRect(u-5,v-1,11,3);g.fillRect(u-1,v-5,3,11)
     }
   }
 }
 if(done&&!live||lock){
   g.lineJoin='round'
   for(let j=0;j<2;j++){
     g.strokeStyle=j?ice:dark;g.lineWidth=j?2:5
     g.beginPath();g.moveTo(x-6,y-3);g.lineTo(x-1,y+1);g.lineTo(x+7,y-7);g.stroke()
   }
 }
 if(heat&&phase>0&&phase<1){
   for(let j=0;j<23;j++){
     const age=(j*.713+t*1.53)%1
     g.fillStyle=live?j%2?'#ffc27b':'#f98834':j%2?'#94f9fe':'#fffadd'
     g.fillRect(x+round(18*sin(j)+age*4),y-round(12*age*valve+cos(j)*5+5),2,2)
   }
 }
 if(steam){
   const k=(phase-1)/.77
   g.save()
   g.globalAlpha=(1-k)**1.24
   glow(g,x,y-12,51,live?'255,112,41':'75,234,255',.72)
   for(let j=0;j<73;j++){
     const a=j*3.348,dx=sin(a)*(6+j%19)*(1-.5*k)
     const h=round((1-(1-k)**3)*(35+j%46))
     const u=x+round(dx+(4+8*sin(a*3))*k),v=y+round(8*cos(a))-h
     const n=round(2+5*k)
     g.fillStyle=(live?['#dfa892','#ff7440','#f8cbbb','#ffc758']:['#8ea1b9','#a7d9eb','#87b8cc','#c7faff'])[j%4]
     g.fillRect(u-n,v-n,n*2,n*3)
     g.fillStyle='#fff2d888';g.fillRect(u-n-1,v-n-1,n*2,n)
     if(j%6===0){
       g.fillStyle=live?'#ffde9c89':'#d5ffff71';g.fillRect(u,v,1+j%5,h)
     }
   }
   g.restore()
 }
}
let court
export function mountYard(image){court=image}
export function pipework(g,s,L,T,glow,oval){
 const x=round(worksYard.x-L),y=round(worksYard.y*Y-T)
 g.drawImage(court??=yard(),x-243,y-137)
 const t=s.t,b=s.press
 if(b&&b.age>0&&b.age<1){
   for(let path of pipes){
     const k=(path.length-1)*clamp(b.age*1.5,0,.999)
     const j=floor(k),[x,y]=path[j],[u,v]=path[j+1],a=k-j
     const X=round(x+(u-x)*a-L),Z=round((y+(v-y)*a)*Y-T)
     glow(g,X,Z,19,b.combat?'255,127,17':'56,209,255',.9)
     g.fillStyle='#fffcd3';g.fillRect(X-2,Z-1,5,2)
   }
 }
 for(const [i,p] of grates.entries())grate(g,round(p.x-L),round(p.y*Y-T),b,i,finished(s.p,i),t,glow,oval)
 const u=hammer.x-L,v=hammer.y*Y-T
 glow(g,u-26,v-12,95,'255,102,25',.38)
 glow(g,u+16,v-8,56,'238,104,23',.23)
}
// The clinker heaps along the shore are still hot inside. Their planes
// catch the light of the furnace. Cut them from a seed for each location.
const heaps=new Map()
function clinker(p){
 const r=rng(p.y+p.x*137)
 const img=document.createElement('canvas')
 img.width=74;img.height=61
 const g=img.getContext('2d')
 g.translate(36,53)
 const dot=(x,y,c,w=1,h=1)=>{g.fillStyle=c;g.fillRect(round(x),round(y),w,h)}
 const iron=['#171328','#221b2f','#332637','#403343','#503d45','#645157','#83625e','#bc8268','#e9ab78']
 function slab(x,y,w,h,z=0){
   const top=round(r()*w*.7)-round(.32*w),lean=round(5*r()-2)
   for(let j=-1;j<=h;j++){
     const k=j/h,q=floor(k*5)
     let left=-round(w*(.72+.28*sin(PI*k)))+round(r()*1.5)+lean
     const right=round(w*(.5+.54*sin(PI*.82*k)))+round(r()*1.2)
     const u=top+round(w*.31*sin(4*k+.8))
     for(let i=left;i<right+1;i++){
       const bevel=abs(i-u)/w
       const dy=round(bevel*h*(.29-k*.51)),v=j-h+dy
       const step=(j===-1||i===left||i===right)?0:
         3+(i<u?1:-1)+(k<.23?2:k<.61?0:-1)+(r()>.77?1:0)+(i===u?1:0)+(i-left===1?1:0)
       dot(x+i,y+v,iron[step])
     }
   }
   if(z)for(let j=0;j<z;j++){
     const dx=round((r()-.6)*w),dy=-h+round((r()*.44+.51)*h)
     for(let i=0;i<5;i++){
       dot(x+dx+i,y+dy+round(i*.46),r()>.3?'#cc4928':'#813032',2,2)
       if(i<3)dot(x+dx+i,y+dy+round(i*.46),'#ffb342')
     }
   }
 }
 slab(-10,-5,10+round(r()*5),16+round(r()*15),1)
 slab(6,-2,14,round(p.size*(.46+r()*.23)),1)
 slab(15,0,8+round(r()*4),10+round(r()*9))
 slab(-5,3,14,11+round(r()*10),3)
 for(let j=0;j<53;j++){
   const x=r()*57-29,y=3+r()*4-abs(x)*.16
   dot(x,y,iron[1],3,2)
   dot(x,y-1,iron[floor(r()*4+3)],3)
   if(j%5===0)dot(x,y,'#ff7e32',2,1)
 }
 return img
}
function bowl(g,x,y,t,oval,glow){
 const box=(u,v,w,h,c)=>{g.fillStyle=c;g.fillRect(x+u,y+v,w,h)}
 oval(g,x,y-1,20,'#1511249d',.45)
 box(-12,-4,6,4,dark);box(6,-4,6,4,dark)
 for(let i=0;i<=17;i++){
   const w=round(sqrt(18**2-(i-1)**2))
   box(-w,-20+i,2*w,1,dark)
   box(-w+2,-20+i,2*w-4,1,i<4||i>9&&i<13?'#864039':'#323143')
   box(-w+3,-20+i,4,1,i<4||i>9&&i<13?'#d66635':'#4a4453')
   if(i%4===0)box(-w+4,-20+i,1,1,'#f7bb65')
 }
 oval(g,x,y-18,20,dark,.46)
 oval(g,x,y-19,19,'#bb542c',.44)
 oval(g,x,y-20,17,'#74252c',.44)
 oval(g,x,y-19,16,'#ff5626',.39)
 oval(g,x,y-18,13,'#ff9827',.33)
 for(let i=0;i<7;i++)box(round(8*sin(i*13+t)),-18+round(3*cos(t+i)),4,1,'#ffdf64')
 glow(g,x,y-19,43,'255,92,14',.5)
 for(let j=0;j<11;j++){
   const age=(t*.64+j*.622)%1
   box(round(sin(j)*11+age*4),-20-round(age*33),1,2,age<.5?'#ffd968':'#ff8d44')
 }
}
export function equipment(g,s,p,x,y,glow,mark,oval){
 const t=s.t
 if(p.kind==='orePile'){
   if(!heaps.has(p))heaps.set(p,clinker(p))
   g.drawImage(heaps.get(p),x-36,y-53)
   glow(g,x-2,y-5,18,'255,76,16',.11+.07*sin(t*3+x))
   return
 }
 if(p.kind==='bowl'){bowl(g,x,y,t,oval,glow);return}
 if(p.kind==='hammer'){
   drawHammer(g,x,y,t,{phase:s.press?.age??-1})
   if(!s.press)mark(g,x+42,y-54,t,s.p.steel===7?ice:threatened(s)?fire:hot)
   return
 }
 // Heavy chain, a loaded anchor link and a pile of unfinished plates.
 const box=(u,v,w,h,c)=>{g.fillStyle=c;g.fillRect(x+u,y+v,w,h)}
 oval(g,x,y,20,'#110f228c',.36)
 box(-15,-5,31,6,dark);box(-12,-8,23,4,'#775250');box(-12,-8,26,1,'#ab765b')
 box(-6,-23,12,21,dark);box(-4,-22,7,18,'#4c4050');box(-4,-21,2,17,'#7e6565')
 box(-8,-25,16,6,dark);box(-7,-24,14,4,'#354256');box(-7,-24,12,1,'#e29353')
 for(let i=0;i<8;i++){
   const u=x+round(12*sin(i*.84)),v=y-2+i%2*2-round((7-i)*1.9)
   oval(g,u,v,6,dark,.63,4);oval(g,u,v,5,'#7e6570',.63,2)
   g.fillStyle='#ecc082';g.fillRect(u-3,v-3,4,1)
 }
 oval(g,x,y-28,9,dark,1.15,5);oval(g,x,y-28,9,'#89685b',1.15,3);oval(g,x,y-28,8,'#ffd384',1.15,1)
}
export function cinders(g,s,L,T){
 const t=s.t
 for(let j=0;j<62;j++){
   const age=(j*.6248+t*(.127+.008*(j%17)))%1
   const x=round(-755-L+j*173%369+age*29+5*sin(t+j))
   const y=round((-1014-j*61%298)*Y-T-111*age)
   g.fillStyle=j%3?'#ff743995':'#ffb355e8'
   g.fillRect(x,y,1+j%2,1+j%3)
 }
 if(s.press?.combat||!whiteHot(s.press))return
 for(const [i,p] of grates.entries()){
   if(finished(s.p,i)||s.press.ready&(1<<i))continue
   const x=round(p.x-L),y=round(p.y*Y-T-32)
   for(const edge of [1,0])for(let j=-6;j<=6;j++){
     const h=round(8*(1-abs(j)/6)**2)
     g.fillStyle=edge?dark:hot
     g.fillRect(x+j-edge,y-h-edge,1+edge*2,h*2+1+2*edge)
   }
   g.fillStyle='#fffbd3';g.fillRect(x-1,y-5,3,11)
 }
}
