// Brass stations at Needle Rock. Bake the stepped base and engravings
// once, then turn the three live pointers in the projected plane.
import {Y,dial,drums,clamp,D} from './world.js'
import {alignedSky,skyWay} from './orrery.js'
const {round,floor,cos,sin,PI,abs,sqrt}=Math
const full=PI*2,ink='#1d1730',brass='#ffc464',bright='#fff2b0'
const tints=['#ff9953','#7eeeff','#e3a2ff']
const rays=['255,122,47','117,223,255','238,127,255']
const sign=[
 ['....x....','.x.....x.','...xxx...','..xxxxx..','x.xxxxx.x','..xxxxx..','...xxx...','.x.....x.','....x....'],
 ['....xxx..','..xxx....','.xxx.....','.xxx.....','.xxxx....','.xxxxx...','..xxxxxxx','...xxxxx.','....xx...'],
 ['....x....','...xxx...','...xxx...','..xxxxx..','xxxxxxxxx','..xxxxx..','...xxx...','...xxx...','....x....']
]
function line(g,c,x,y,w=1,h=1){
 g.fillStyle=c;g.fillRect(round(x),round(y),w,h)
}
function layer(g,x,y,r,h,c){
 for(let i=-h;i<=h;i++){
   const dx=round(r*sqrt(1-i*i/((h+.35)*(h+.35))))
   line(g,c,x-dx,y+i,dx*2+1)
 }
}
function pin(g,x,y,c,r=2){
 for(let j=-r;j<=r;j++){
   const half=r-abs(j)
   line(g,c,x-half,y+j,half*2+1)
 }
}
function symbol(g,x,y,i,c){
 const a=sign[i]
 for(let j=0;j<9;j++)for(let k=0;k<9;k++){
   if(a[j][k]==='x')line(g,j<3?'#fffdd1':c,x+k-4,y+j-4)
 }
}
let plate
function bronze(){
 if(plate)return plate
 const a=plate=document.createElement('canvas')
 a.width=70;a.height=54
 const g=a.getContext('2d'),x=35,y=31
 for(const [dy,r,h,c] of [[7,30,16,ink],[6,29,16,'#4e2f35'],[4,29,16,'#985531'],[2,29,16,'#d88a3d'],[2,27,15,'#6a3831'],[-1,26,14,'#1b1d32']]){
   layer(g,x,y+dy,r,h,c)
 }
 for(let j=0;j<19;j++){
   const a=j*PI/18
   const u=x+round(26*cos(a)),v=y+round(13*sin(a))
   line(g,'#2e2030',u-2,v-7,4,13)
   line(g,j%3?'#8b4e2f':'#387276',u-1,v-7,3,12)
   line(g,j%3?'#e0a14b':'#58ada0',u-1,v-7,1,11)
   line(g,'#ffcf70',u-1,v+4,3,1)
 }
 for(const [dy,r,h,c] of [[0,30,16,ink],[-1,29,16,'#814430'],[-3,29,16,brass],[-4,27,15,'#854e32'],[-5,26,14,'#192238'],[-5,22,12,'#976445'],[-5,21,11,'#314652'],[-5,18,10,'#12233b']]){
    layer(g,x,y+dy,r,h,c)
 }
 for(let j=0;j<32;j++){
   const angle=j*full/32
   const u=x+round(25*cos(angle)),v=y-5+round(14*sin(angle))
   if(j%8===0){
     pin(g,u,v,ink,4)
     pin(g,u,v,brass,3)
     pin(g,u,v,'#372b38',2)
   }else if(j%4===0){
     pin(g,u,v,ink,3);pin(g,u,v,'#b48a4e',2)
   }else{
     line(g,'#e19955',u-1,v,2,1)
     line(g,'#fae59d',u,v)
   }
 }
 for(let j=0;j<120;j++){
   const theta=j*1.83,d=8+(j%108)*.119
   line(g,j%2?'#674848':'#a08061',x+cos(theta)*d,y-5+sin(theta)*d*Y)
 }
 return a
}
function position(a,r){
 return [round(sin(a*PI*.5)*r),-round(cos(a*PI*.5)*r*Y)]
}
function shape(g,x,y,dir,c){
 for(let j=0;j<=6;j++)for(let k=-j;k<=j;k++){
   const [dx,dy]=[[k,-j],[j,k],[k,j],[-j,k]][dir]
   if(abs(k)===j||abs(k)===j-1||j===0)line(g,c,x+dx,y+dy)
 }
}
export function dialArt(g,s,o,x,y,glow){
 const i=drums.findIndex(b=>b.x===o.x),sky=s.p.sky
 const full=alignedSky(sky),turn=s.turns?.[i]
 const t=turn?clamp((s.t-turn.time)*4.3,0,1):1
 const a=sky.face[i]-(turn?.dir||0)*(1-t)**3
 const goal=sky.gold[i],good=t>.66&&sky.face[i]===goal
 const c=good?'#92ffd5':tints[i]
 const u=x-1,v=y-5
 g.drawImage(bronze(),u-35,y-31)
 const [tx,ty]=position(goal,25)
 const [mx,my]=position(goal,35)
 const [ex,ey]=position(a,25)
 if(!good){
   const offset=round(sin(s.t*5))
   const dx=u+mx+Math.sign(mx)*offset,dy=v+my+Math.sign(my)*offset
   for(const [i,j] of [[-1,0],[1,0],[0,1],[0,-1]])shape(g,dx+i,dy+j,goal,ink)
   shape(g,dx,dy,goal,'#ffec5c')
 }
 glow(g,u+tx,v+ty,15,good?'95,242,183':'255,188,33',.64)
 pin(g,u+tx,v+ty,ink,5)
 pin(g,u+tx,v+ty,good?c:'#ffe053',4)
 pin(g,u+tx,v+ty,ink,2)
 for(let i=1;i<23;i++){
   const [dx,dy]=position(a,i)
   line(g,ink,u+dx-2,v+dy-2,5,5)
 }
 for(let i=1;i<23;i++){
   const [dx,dy]=position(a,i)
   line(g,c,u+dx-1,v+dy-1,3,3)
   line(g,'#fffcd7',u+dx,v+dy)
 }
 pin(g,u+ex,v+ey,ink,5)
 pin(g,u+ex,v+ey,c,4)
 pin(g,u+ex,v+ey,'#ffffff',2)
 layer(g,u,v,9,8,ink)
 layer(g,u,v-1,8,7,good?'#b0ffe4':'#ba854a')
 layer(g,u,v-1,7,6,'#092237')
 symbol(g,u,v-1,i,c)
 if(good){
   glow(g,x,v-7,26,'99,255,186',.31)
   if(full){
     const q=s.t*3+i
     pin(g,u+round(sin(q)*4),v-26+round(2*sin(q)),bright,2)
   }else{
     line(g,ink,u-6,v-30,13,11)
     for(let j=0;j<7;j++){
       line(g,c,u+j-4,v-25+(j<2?j:4-j),2,2)
     }
   }
 }
}
function chain(g,x,y,u,v,t,working){
 const n=round(Math.hypot(x-u,y-v)/5)
 for(let j=1;j<n;j++){
   const f=(j+(working?t:0))/n
   const b=round(x+f*(u-x)),d=round(y+f*(v-y))
   line(g,'#382835',b-3,d-1,7,4)
   line(g,j%2?'#774334':'#97552e',b-2,d-1,5,3)
   line(g,working?bright:brass,b-2,d-1,4,1)
   line(g,'#422534',b,d,2,1)
 }
}
export function gearwork(g,s,L,T,local,glow){
 const sky=s.p.sky,done=alignedSky(sky)
 const t=s.t
 const x=dial.x-L,y=round(dial.y*Y-T)
 for(const [i,b] of drums.entries()){
   const u=b.x-L,v=round(b.y*Y-T)
   const near=local.some(a=>!a.boat&&D(a,b)<43),turn=s.turns?.[i]
   const good=sky.face[i]===sky.gold[i]
   if(i<2){
     const next=drums[i+1]
     const dx=next.x-L,dy=round(next.y*Y-T)
     const duration=turn?t-turn.time:1
     const plus=turn?.dir===1
     const running=duration>=0&&duration<.34&&plus
     for(let j=0;j<2;j++){
       chain(g,u,v+j*6,dx,dy+j*6,(j?1:-1)*(duration*8%1),running)
     }
     if(near&&!done||running){
       for(let j=0;j<3;j++){
         const f=.36+j*.115+(t*2%1)*.07
         const a=round(u+(dx-u)*f),b=round(v+(dy-v)*f)
         pin(g,a,b+3,ink,4)
         pin(g,a,b+3,tints[i+1],2)
       }
     }
   }
   // Tracks from the sighting wheels brighten after their pin is home.
   const n=round(Math.hypot(u-x,y-v))
   for(let j=0;j<n;j+=3){
     const a=j/n,h=round(u+(x-u)*a),k=round(v+(y-v)*a)
     pin(g,h,k,'#402c39',2)
     pin(g,h,k,good?tints[i]:'#805533',1)
   }
   if(good){
     for(let j=0;j<3;j++){
       const a=(t*.69+j/3)%1
       const px=round(u+(x-u)*a),py=round(v+(y-v)*a)
       glow(g,px,py,13,rays[i],.8)
       pin(g,px,py,'#fffad0',2)
     }
   }
   if(s.sighting>t&&b===skyWay(s.p)){
     glow(g,u,v,49,'255,225,88',.6)
     const d=round(38+sin(t*4)*3)
     for(let j=0;j<44;j++){
       pin(g,u+round(cos(j*full/44)*d),v+round(Y*sin(j*full/44)*d),bright,1)
     }
   }
 }
}

// The sky reflected on the water answers a successful reading. Keep
// the moving light low enough that labels and crew colours stay intact.
export function orbit(g,s,x,y,glow){
 const sky=s.p.sky,t=s.t,done=alignedSky(sky)
 const on=done||s.sighting>t
 const d=done?40:32
 for(let i=0;i<3;i++){
   const a=t*(.67+.13*i)+i*full/3
   if(!on&&sky.face[i]!==sky.gold[i])continue
   const x1=round(x+cos(a)*d),y1=round(y-42+sin(a)*12+sin(a*.94+i)*7)
   for(let j=1;j<14;j++){
     const b=a-j*.049,u=x+cos(b)*d,v=y-42+sin(b)*12+sin(b*.94+i)*7
     line(g,j<4?'#fff9c9':tints[i],u,v,1+(j<5),1)
   }
   glow(g,x1,y1,17,rays[i],.63)
   pin(g,x1,y1,ink,6)
   symbol(g,x1,y1,i,tints[i])
 }
}
export function starfall(g,s,L,T,w,h,glow){
 const x=dial.x-L,y=round(dial.y*Y-T)-42
 const age=s.t-s.zenith
 if(!(age>=0&&age<5.5)||x< -100||x>w+100||y< -160||y>h+100)return
 const power=Math.min(1,age*3,(5.5-age)*.54)
 const sky=g.createLinearGradient(0,0,0,h)
 sky.addColorStop(0,'rgba(1,8,43,'+power*.67+')')
 sky.addColorStop(1,'rgba(21,9,56,'+power*.27+')')
 g.fillStyle=sky;g.fillRect(0,0,w,h)
 g.save()
 g.globalCompositeOperation='lighter'
 for(let i=0;i<148;i++){
   const a=i*2.4
   const range=26+(i*59)%332
   const u=x+round(cos(a+age*.12)*range)
   const v=y+round(sin(a+age*.12)*range*Y)
   if(u<0||u>w||v<0||v>h)continue
   g.globalAlpha=power*(.5+.5*cos(i*3.86+age*6))
   line(g,i%2?'#bdfffb':'#ffdb95',u,v)
   if(i%13===0)pin(g,u,v,'#ffcf8e',2)
 }
 for(let j=0;j<7;j++){
   const k=age-.26-j*.4
   if(k<=0||k>1.42)continue
   const u=x+(j*137%355)-132+222-k*421,v=y-130+154*k+j*22
   g.globalAlpha=power
   for(let i=0;i<68;i++){
     g.fillStyle=i>48?'#825f8c66':i>27?'#dda5818c':'#ffeda0c8'
     g.fillRect(round(u+i),round(v-i*.37),2,i<11?2:1)
   }
   pin(g,round(u),round(v),bright,3)
   glow(g,u,v,22,rays[j%3],.56)
 }
 g.globalAlpha=power
 glow(g,x,y,103,'255,171,41',.71)
 g.restore()
}
export function stardust(g,t,x,y,b,glow){
 const dir=Math.atan2(b.vy,b.vx)
 for(let i=0;i<32;i++){
   const k=(t*1.15+i*.381966)%1
   const d=25+78*k,r=sin(i*2.4+t)*14*(k+1)
   const u=round(x-d*cos(dir)+r*sin(dir)),v=round(y-Y*(d*sin(dir)+r*cos(dir))-10*k)
   if(i%11===0)glow(g,u,v,12,'255,184,76',.44*(1-k))
   if(k<.6&&i%5===0)pin(g,u,v,bright,2)
   line(g,i%3?'#ffdb87':'#fff8d8',u,v,k<.52?3:1,k<.42?2:1)
 }
}
