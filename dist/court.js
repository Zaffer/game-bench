import {D,angle,clamp,Y} from './world.js'

// A pin and the opposite footing form a pair. Keep the gap in the
// breaking wave on the pin, so the chain shows a way through the surf.
export const pins=[
 {x:-124,y:-1346,label:'west',foot:{x:115,y:-1327}},
 {x:109,y:-1500,label:'east',foot:{x:-108,y:-1386}}
]
const {abs,round,cos,sin,sqrt}=Math
export const side=p=>Math.sign(p.x)
export const reachesPin=(a,pin,heavy=false)=>!a.down&&D(a,pin)<=19+(heavy?47:38)
export function takeStrain(s,m,pin){
 m.locked=true
 m.startX=m.x;m.startY=m.y
 m.face=angle(m,pin.foot)
 m.state='haul';m.timer=m.total=.94
 m.spray=0
 m.nextBlow=0
 s.sweeps??=[]
 addWall(s,pin)
}
function addWall(s,pin){
 const gap=pin.y,dir=side(pin),depth=s.p.depth
 const width=Math.max(32,54-depth*4)
 // Give groups room to take the gap together. Later echoes drive
 // a second countercurrent through the first.
 s.sweeps.push({dir,age:0,x:-dir*237,gap,width,speed:132+Math.min(depth,5)*8})
 if(depth>=2)s.sweeps.push({dir:-dir,age:-1.75,x:dir*237,gap:gap-96,width:width+7,speed:164})
}
export function brace(s,m,dt,target,wind,emit){
 const pin=pins[m.freed||0]
 if(m.state==='haul'){
   const k=clamp(1-m.timer/m.total,0,1),f=k*k*(3-2*k)
   m.x=m.startX+(pin.foot.x-m.startX)*f
   m.y=m.startY+(pin.foot.y-m.startY)*f
   m.move=1;m.walk+=dt*1.85
   if(k>m.spray){
     emit(s,'wake',m)
     m.spray+=.14
   }
   if(m.timer<=0){
     m.face=angle(m,target)
     m.state='rest';m.timer=m.total=.31
     emit(s,'breaker',m)
   }
   return
 }
 if(m.timer>0)return
 // Edda has to plant her feet to hold the line. Closing to counter
 // her gauntlet and sprinting to the other end are both viable.
 m.face=angle(m,target)
 m.nextBlow++
 if(D(m,target)<88){
   wind(s,m,'sweep',.82,m.face)
 }else wind(s,m,m.nextBlow%2?'breakers':'tide',.76,m.face)
 if(m.nextBlow%3===0)addWall(s,pin)
}
export const telegraph=.92
const edge=238,cy=-1412
function extent(x){return sqrt(Math.max(0,edge*edge-x*x))}
export function undertow(s,team,dt,hurt,emit){
 if(!s.sweeps?.length)return
 if(!s.trial){s.sweeps=[];return}
 for(const wall of s.sweeps){
   wall.age+=dt
   if(wall.age<telegraph)continue
   if(wall.age<telegraph+dt)emit(s,'thunder',{x:wall.x,y:wall.gap})
   wall.x+=wall.dir*wall.speed*dt
   for(const a of team){
     if(a.down||abs(a.x-wall.x)>9||abs(a.y-wall.gap)<wall.width||abs(a.y-cy)>extent(wall.x))continue
     hurt(s,a,25+Math.min(s.p.depth,7)*2)
   }
 }
 s.sweeps=s.sweeps.filter(w=>w.x*w.dir<edge)
}
export function drawSurf(g,s,L,T,glow){
 if(!s.sweeps?.length)return
 const t=s.t
 for(const wall of s.sweeps){
   if(wall.age<0)continue
   const {gap,width,x,dir}=wall
   const u=round(x-L),v=round(gap*Y-T)
   const charging=wall.age<telegraph
   const depth=charging?wall.age/telegraph:1
   const tail=dir>0?-1:0
   const h=round(width*Y)
   // Amber flecks lead through the gap. Pale foam crests on the
   // leading edge, darker water, rocks and retreating spray behind.
   for(const sy of [-1,1]){
     const long=extent(gap+sy*width-cy)
     const y=v+sy*h
     const begin=Math.min(x*dir+edge,43)
     const left=charging?-long:dir>0?Math.max(x-begin,-long):-long
     const right=charging?long:dir>0?long:Math.min(x+begin,long)
     for(let j=left;j<=right;j+=7){
       const ax=round(j-L)
       g.fillStyle='#231829';g.fillRect(ax-1,y-1,6,3)
       g.fillStyle='#fff39c';g.fillRect(ax,y,4,1)
     }
     if(charging){
       for(let j=-180;j<=180;j+=52){
         const xx=round(j-L+dir*((s.t*27)%30)),yy=y+sy*18
         if(abs(j)>extent(gap+sy*(width+45)-cy))continue
         for(let k=-4;k<=4;k++){
           g.fillStyle='#fa715f'
           g.fillRect(xx-dir*abs(k),yy+k,2,1)
         }
       }
     }
   }
   // In the charge-up the lip is visible from the shore, not inland.
   const reach=charging?148:extent(x)
   for(let z=-reach;z<=reach;z+=3){
     const rel=round(z)
     if(abs(cy+rel-gap)<width)continue
     const y=round((rel+cy)*Y-T)
     const chop=sin(rel*.12+t*3)*3+sin(rel*7+t*4)*2
     const px=u+round(chop)
     const wide=round((24+sin(rel*.041+t*4)*7)*depth)
     g.fillStyle='#0c386b96';g.fillRect(px+tail*wide,y,wide,2)
     g.fillStyle='#1bbdb4ac';g.fillRect(px+tail*round(wide*.58),y,round(wide*.58),2)
     g.fillStyle=charging?'#fdac7c':'#f85b5b';g.fillRect(u+dir*7,y,3,2)
     g.fillStyle='#8cefeb';g.fillRect(px-2,y,5,2)
     g.fillStyle='#fffae8';g.fillRect(px,y-1,3,2)
     if(rel%5===0){
       g.fillStyle='#b0fdff';g.fillRect(px-round(dir*wide*.8),y-1,5,2)
     }
   }
   const y=v-h-5
   if(abs(gap-cy)<reach){
     glow(g,u,y,18,'255,194,99',.46)
     glow(g,u,v+h+5,18,'255,194,99',.46)
   }
 }
}
// Called after scenery so the weak point stays readable through wrecks.
export function pinMarker(g,pin,L,T,t,taut,ready){
 const x=round(pin.x-L),y=round(pin.y*Y-T-46+sin(t*5)*2)
 const color=ready?'#86ffe1':taut?'#fff68a':'#c3bdc6'
 if(ready){
   const d=round(20+2*sin(t*9)),v=round(pin.y*Y-T)-5
   for(const sign of [-1,1])for(let j=0;j<2;j++){
     g.beginPath()
     g.moveTo(x+sign*(d+6),v-6)
     g.lineTo(x+sign*d,v)
     g.lineTo(x+sign*(d+6),v+6)
     g.strokeStyle=j?color:'#123142';g.lineWidth=j?2:5;g.stroke()
   }
 }
 for(let j=0;j<2;j++)for(let i=-9;i<=9;i++){
   g.fillStyle=j?color:'#301e37'
   g.fillRect(x+i-j,y-round(abs(i)*.56)-2+j,3-j,6-j*2)
 }
 for(let j=-1;j<=1;j++){
   const b=x+j*5,h=y-13+abs(j)*3
   g.fillStyle='#271c33';g.fillRect(b-2,h-5,5,7)
   g.fillStyle=color;g.fillRect(b-1,h-4,3,5)
 }
}

// Frame the release in the actual place where the fight ended. The
// links fall one after the other, casting short-lived bands of light.
export function releaseLight(g,scene,L,T,drawFarewell,glow,oval){
 // Let her hand linger on the salute, then resume the original pace.
 const t=scene.age-1.1*clamp((scene.age-2.18)/2.45,0,1)
 const x=round(scene.x-L),y=round(scene.y*Y-T)
 const w=g.canvas.width,h=g.canvas.height
 const held=clamp((t-1.38)*3,0,1)
 const dawn=clamp((t-2)*.46,0,1)
 const shade=g.createRadialGradient(x,y-26,10,x,y-26,h*.79)
 shade.addColorStop(0,'rgba(6,13,34,'+(.24-dawn*.18)+')')
 shade.addColorStop(.48,'rgba(17,11,43,'+(.48-dawn*.31)+')')
 shade.addColorStop(1,'rgba(4,8,28,'+(.86-dawn*.26)+')')
 g.fillStyle=shade;g.fillRect(0,0,w,h)
 const light=clamp(1-abs(t-1.47)*4,0,1)
 g.save()
 g.globalCompositeOperation='lighter'
 for(let i=0;i<6;i++){
   const intensity=held*(.055+.025*cos(t*2.5+i))
   const start=round(x+sin(t*.7+i)*26),width=round(4+i%4*2)
   g.fillStyle='rgba(255,168,75,'+intensity+')'
   g.beginPath();g.moveTo(start,y+4);g.lineTo(start+width,y+4)
   g.lineTo(start+width+h*.47,0);g.lineTo(start+h*.43,0);g.fill()
 }
 if(light)glow(g,x,y-18,128,'173,246,255',light*.62)
 const lift=clamp((t-1.7)*1.85,0,1)
 glow(g,x,y-24-lift*21,74+round(dawn*49),'255,176,66',held*(.36+.03*sin(t*8)))
 g.restore()
 for(const start of [.58,1,1.46]){
   const a=t-start
   if(a>0&&a<1){
     g.globalAlpha=(1-a)*.67
     oval(g,x,y+1,9+70*a,'#d0f6ff',Y,1)
   }
 }
 g.globalAlpha=1
 for(let i=0;i<17;i++){
   const a=clamp((t-.43-.034*i)*1.75,0,1)
   const dir=i*1.4
   const len=13+((i*11)%24)*a
   const u=round(x+cos(dir)*len)
   const v=round(y-(1-a)*25-abs(sin(a*7.45))*(1-a)*23+sin(dir)*len*Y)
   oval(g,u,v+1,3,'#281829',.62,2)
   oval(g,u,v,3,i%2?'#936346':'#d29c57',.62,1)
   g.fillStyle='#fff5c1';g.fillRect(u,v-2,2,1)
 }
 drawFarewell(g,x,y,t)
 for(let j=0;j<80;j++){
   const life=(t-1.4-j*.025)*.48
   if(life<0||life>1)continue
   g.globalAlpha=sin(life*Math.PI)
   const u=round(x+(11+life*43)*sin(j*3.57+life)+life*22)
   const v=round(y+4-3*sin(j*4.67)-life*(60+j%53))
   g.fillStyle=j%2?'#ffee9d':'#fffce7'
   g.fillRect(u,v,1+j%2,2)
   if(j%4===0)glow(g,u,v,6,'255,203,61',.44)
 }
 g.globalAlpha=1
 if(t<.3){
   g.fillStyle='rgba(208,243,249,'+.38*(1-t/.3)+')';g.fillRect(0,0,w,h)
 }
 const bars=round(clamp(t*1.85,0,1)*h*(w<h?.16:.095))
 g.fillStyle='#050815'
 g.fillRect(0,0,w,bars);g.fillRect(0,h-bars,w,bars)
}
