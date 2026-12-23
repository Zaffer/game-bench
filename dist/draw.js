import {clamp,drone} from './flight.js'
import {sound} from './audio.js'
import {routes} from './story.js'
const {sin,cos,PI,random,hypot}=Math, tau=PI*2
export const canvas=document.querySelector('canvas'),c=canvas.getContext('2d')
const pic=src=>{let im=new Image();im.src='./art/'+src+'.webp';return im}
const fleet=pic('flotilla')
const stripes='#ff733c',cyan='#7df3ff',red='#ff465e',white='#f0f9ff',gold='#ffbc4b'
const sparks=[],lights={},stars=Array.from({length:185},()=>[random(),random(),random()])
let w,h,shake=0,scale=1,ox=0,oy=0
function circle(x,y,r,col,stroke=0,a=0,b=tau){
 c.beginPath();c.arc(x,y,r,a,b)
 if(stroke){c.lineWidth=stroke;c.strokeStyle=col;c.stroke()}
 else {c.fillStyle=col;c.fill()}
}
function line(x,y,u,v,col,width=1){
 c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function box(x,y,a,b,col){c.fillStyle=col;c.fillRect(x,y,a,b)}
function label(str,x,y,size=16,col=white,align='center'){
 c.fillStyle=col;c.font=size+'px Raj, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y)
}
function light(x,y,r,col,alpha=1){
 let im=lights[col]
 if(!im){
  im=lights[col]=document.createElement('canvas')
  im.width=im.height=96
  let l=im.getContext('2d'),g=l.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,col);g.addColorStop(.24,col+'8a');g.addColorStop(1,col+'00')
  l.fillStyle=g;l.fillRect(0,0,96,96)
 }
 c.globalAlpha=alpha;c.drawImage(im,x-r,y-r,r*2,r*2);c.globalAlpha=1
}
const rows=[[0,385],[385,410],[800,420]]
function sprite(i,x,y,size,a=0){
 if(!fleet.naturalWidth)return
 let [y0,dy]=rows[Math.floor(i/3)]
 c.save();c.translate(x,y);c.rotate(a+PI/2)
 c.drawImage(fleet,i%3*418,y0,417,dy,-size/2,-size/2,size,size)
 c.restore()
}
function exhaust(p,size,t,col){
 c.save();c.translate(p.x,p.y);c.rotate(p.a)
 const n=size*.4,b=size*(p.boost>0?1.65:.24+hypot(p.vx,p.vy)/680+sin(61*t)*.042)
 c.globalCompositeOperation='lighter'
 for(let y of [-size*.085,size*.085]){
  light(-n-7,y,size*.31,col,.8)
  let g=c.createLinearGradient(-n,0,-n-b,0)
  g.addColorStop(0,white);g.addColorStop(.3,col);g.addColorStop(1,col+'00')
  c.fillStyle=g;c.beginPath();c.moveTo(-n,y-5);c.lineTo(-n-b,y);c.lineTo(-n,y+5);c.fill()
 }
 c.restore()
}
export function world(x,y){return [(x-ox)/scale,(y-oy)/scale]}
export function controls(){
 let r=Math.min(innerHeight*.094,innerWidth*.135,75)
 return {r,left:[1.57*r,innerHeight-1.55*r],right:[innerWidth-1.57*r,innerHeight-1.55*r],
 dash:[innerWidth-3.4*r,innerHeight-1.15*r],pulse:[innerWidth-3.08*r,innerHeight-2.45*r]}
}
export function size(s){
 w=innerWidth;h=innerHeight
 let d=Math.min(devicePixelRatio,s.quality===0?.78:s.quality===1?1.25:2)
 canvas.width=w*d;canvas.height=h*d
 c.setTransform(d,0,0,d,0,0)
}
function effect([type,x,y,col,n],quality){
 let boom=type==='boom',pulse=type==='pulse'
 if(type!=='spark')sound(type)
 if(boom||type==='hit'||pulse)shake=Math.max(shake,boom?5*n:4)
 if(['gun','laser'].includes(type))return
 let t=pulse?.47:boom?.54:.29
 if(type!=='spark')sparks.push({x,y,col,t,max:t,ring:pulse?n:boom?110*n:56,vx:0,vy:0})
 for(let j=0;j<(boom?33*n:type==='spark'?2:9)*(quality+1)*.56;j++){
  let a=random()*tau,v=(random()*.8+.2)*(boom?500:220),life=t*(.28+random())
  sparks.push({x,y,vx:v*cos(a),vy:v*sin(a),col:j%3?col:white,t:life,max:life})
 }
}
function particles(dt){
 c.save();c.globalCompositeOperation='lighter'
 for(let i=sparks.length-1;i>=0;i--){
  let p=sparks[i];p.t-=dt
  if(p.t<=0){sparks.splice(i,1);continue}
  let v=p.t/p.max
  if(p.ring){
   let r=p.ring*(1-v*v)
   light(p.x,p.y,p.ring*.87,p.col,v)
   circle(p.x,p.y,r,p.col+'72',v*6)
   circle(p.x,p.y,r*.92,p.col+'20')
  }else{
   p.x+=p.vx*dt;p.y+=p.vy*dt
   c.globalAlpha=v
   line(p.x,p.y,p.x-p.vx*.038,p.y-p.vy*.038,p.col,2.7)
  }
 }
 c.restore()
}
function bar(x,y,width,height,value,col,segments=0){
 box(x,y,width,height,'#263649')
 box(x,y,width*clamp(value,0,1),height,col)
 for(let i=1;i<segments;i++)box(x+i*width/segments,y,2,height,'#071023')
}
function arena(g,s){
 let t=g.time
 c.save()
 for(let rock of g.rocks){
  let {x,y,r,type,a}=rock
  c.globalAlpha=.61
  sprite(type+6,x+sin(t*.13+a)*32,y+cos(t*.11+a)*32,2.2*r,a+t*.034)
 }
 c.restore()
 for(let n of g.nodes)if(n.progress<1){
  let r=n.hold?86:45
  circle(n.x,n.y,r,'#ffa93528');circle(n.x,n.y,r,gold,2)
  circle(n.x,n.y,r+6,white,4,-PI/2,tau*n.progress-PI/2)
  label(n.hold?'LINK':'GET',n.x,n.y,20,gold)
 }
 if(g.cargo){
  let p=g.cargo
  circle(p.x,p.y,170,'#68f7d418')
  circle(p.x,p.y,170,'#68f7d457',1.5)
  sprite(5,p.x,p.y,79,p.a)
  bar(p.x-46,p.y-53,92,5,p.hp/p.max,'#78ffa9')
  if(p.hit>0)light(p.x,p.y,70,red,.7)
 }
 for(let item of g.items){
  let {x,y,heal}=item,color=heal?'#78ffa9':gold
  light(x,y,25,color,.49)
  if(heal){box(x-10,y-3,20,6,color);box(x-3,y-10,6,20,color)}
  else {c.save();c.translate(x,y);c.rotate(PI/4);box(-6,-6,12,12,color);box(-3,-3,6,6,'#fffad7');c.restore()}
 }
 for(let e of g.foes){
  let {x,y,a,r,type,hp,max}=e
  let col=type==='S'?'#ff56ed':red
  if(e.lock){
   c.setLineDash([10,9]);line(x,y,x+cos(e.lock)*2700,y+sin(e.lock)*2700,'#ff5fccd0',2);c.setLineDash([])
   light(x,y,69,col,.72)
  }
  if(e.age<.65)circle(x,y,r+13+21*(.65-e.age),col+'a0',2)
  light(x,y,r*2.4,col,.32)
  sprite(1+'RSTB'.indexOf(type),x,y,r*2.72,a)
  if(e.hit>0)light(x,y,r*1.7,white,.68)
  if(type==='T'&&e.stun<=0)circle(x,y,r+13,'#ffb429',4,a-1.08,a+1.08)
  if(e.stun>0)circle(x,y,r+8,cyan,2)
  if(hp<max&&type!=='B')bar(x-r,y-r-17,2*r,4,hp/max,red)
 }
 for(let p of g.players){
  let {x,y,color}=p
  if(p.hp<=0){
   if(!g.duel){circle(x,y,90,color+'23');circle(x,y,90,color,2);label('REVIVE',x,y,18,color);bar(x-36,y+19,72,5,p.revive/1.5,color)}
   continue
  }
  exhaust(p,75,t,p.i?p.color:'#ff7937')
  sprite(0,x,y,75,p.a)
  if(p.inv>0||p.hit>0){circle(x,y,43,p.hit>0?'#ff27384f':color+'30');circle(x,y,43,p.hit>0?red:color,2)}
  if(g.players.length>1){label('P'+(p.i+1),x,y-54,18,color);circle(x,y,42,color,1.5)}
  if(p.gun>.09)light(x+cos(p.a)*30,y+sin(p.a)*30,21,color,.75)
  for(let j=0;j<p.drones;j++){
   let d=drone(p,j,t)
   light(d.x,d.y,18,color,.6);sprite(5,d.x,d.y,19,p.a)
  }
 }
 c.save();c.lineCap='round'
 for(let b of g.bullets){
  let {x,y,a,kind}=b,enemy=b.owner<0
  let col=enemy?(kind==='lance'?'#ff4fe8':red):g.players[b.owner].color
  let l=kind==='rail'?85:kind==='lance'?55:kind==='orb'?2:enemy?11:22
  let u=x-l*cos(a),v=y-l*sin(a)
  if(s.quality>0)light(x,y,enemy?25:19,col,.66)
  line(x,y,u,v,col+'45',enemy?18:12)
  line(x,y,u,v,col,enemy?10:kind==='rail'?9:5.5)
  line(x,y,u,v,white,enemy?4:2.4)
 }
 c.restore()
}
function hud(g,device,mouse,sticks){
 let touch=device==='touch',small=w<670,sz=clamp(Math.min(w/1280,h/730),.7,2)
 if(small)sz=Math.min(.78,w/505)
 c.save();c.scale(sz,sz)
 let W=w/sz,H=h/sz
 c.shadowColor='#000';c.shadowBlur=5
 let grad=c.createLinearGradient(0,0,0,122)
 grad.addColorStop(0,'#020912ef');grad.addColorStop(1,'#02091200')
 box(0,0,W,122,grad)
 for(let p of g.players){
  let x=22,y=18+p.i*59
  let len=small?119:192
  label(g.players.length>1?'P'+(p.i+1):'KESTREL  /  01',x,y+7,16,p.color,'left')
  label(Math.ceil(Math.max(p.hp,0))+' HP',x+len,y+7,15,white,'right')
  bar(x,y+23,len,6,p.shield/p.cap,p.color)
  bar(x,y+33,len,10,p.hp/p.max,stripes,10)
 }
 let mission=routes[g.level]
 let title=g.duel?'VERSUS':(mission?'WAVE  '+g.wave+' / '+g.waves.length:'ENDLESS  /  '+g.wave)
 label(title,W/2,27,17,gold)
 let goal=mission?.[1]||'Stay alive'
 if(g.nodes.length)goal+='  '+g.nodes.filter(n=>n.progress>=1).length+'/3'
 label(g.duel?'Last pilot flying':goal,W/2,52,small?16:21)
 let boss=g.foes.find(e=>e.type==='B')
 if(boss)bar(W*.35,74,W*.3,8,boss.hp/boss.max,red,12)
 if(!g.duel){
  label(String(g.points).padStart(6,'0'),W-82,29,22,white,'right')
  label('◆ '+g.cash,W-82,54,17,gold,'right')
  if(g.chain>0&&g.combo>1)label('×'+g.combo+'  CHAIN',W-82,77,16,stripes,'right')
 }
 box(W-63,14,48,46,'#12223bba');box(W-46,28,4,18,white);box(W-36,28,4,18,white)
 if(!touch){
  let p=g.players[mouse.index||0],pad=device==='pad'
  for(let i=0;i<2;i++){
   let x=W/2+i*145-140,y=H-64,cd=i?p.pulse:p.dash
   box(x,y,134,42,'#041024e8')
   bar(x,y+40,134,3,1-cd/(i?p.pc:p.dc),p.color)
   label(i?(pad?'LB':'E'):(pad?'RB':'SHIFT'),x+33,y+21,15,p.color)
   label(cd>0?cd.toFixed(1):i?'PULSE':'DASH',x+89,y+21,18,cd>0?'#a2b6ce':white)
  }
  if(!g.duel&&g.level===0&&g.time<10&&g.players.length===1){
   label(pad?'L   MOVE     /     R   FIRE':'WASD   MOVE     /     MOUSE   FIRE     /     SPACE   AUTO',W/2,H-94,16)
  }
 }
 c.restore()
 if(touch){
  let data=controls(),r=data.r
  for(let side of ['left','right','dash','pulse']){
   let stick=sticks[side],big=side==='left'||side==='right'
   let [x,y]=stick?[stick.x,stick.y]:data[side]
   let rad=r*(big?1:.54)
   circle(x,y,rad,'#0c1b32a6');circle(x,y,rad,'#cbecff77',1.6)
   if(big)circle(x+(stick?.dx||0)*r*.65,y+(stick?.dy||0)*r*.65,r*.33,'#caf0ff77')
   let cd=g.players[mouse.index||0][side]
   if(!stick)label(big?(side==='left'?'MOVE':'FIRE'):cd>0?cd.toFixed(1):side.toUpperCase(),x,y+1,r*.27)
  }
 }else if(device==='mouse'&&mouse.active){
  let {x,y}=mouse
  circle(x,y,11,white,1.5);circle(x,y,2,stripes)
  for(let i=0;i<4;i++){let a=i*PI/2;line(x+cos(a)*7,y+sin(a)*7,x+cos(a)*16,y+sin(a)*16,white,1.5)}
 }
}
export function draw(g,dt,s,device,mouse,sticks){
 c.clearRect(0,0,w,h)
 let t=performance.now()*.001
 if(!g){
  for(let [x,y,k] of stars){
   let f=sin(t*1.2+k*100)
   if(f>0)light((x*w+t*3*k)%w,y*h,1+3*k,'#c8eaff',f*.75)
  }
  return
 }
 scale=Math.min(w/g.w,h/g.h);ox=(w-g.w*scale)/2;oy=(h-g.h*scale)/2
 for(let e of g.events)effect(e,s.quality)
 g.events=[]
 c.save()
 let j=s.shake?shake:0;shake=Math.max(0,shake-40*dt)
 c.translate(ox+(random()-.5)*j,oy+(random()-.5)*j);c.scale(scale,scale)
 if(ox>3||oy>3){
  box(-ox/scale,0,ox/scale,g.h,'#02081aa3');box(g.w,0,ox/scale,g.h,'#02081aa3')
  box(-ox/scale,-oy/scale,w/scale,oy/scale,'#02081aa3');box(-ox/scale,g.h,w/scale,oy/scale,'#02081aa3')
  c.strokeStyle='#6ddfff44';c.strokeRect(0,0,g.w,g.h)
 }
 for(let [x,y,k] of stars)box(x*g.w,(y*g.h+g.time*28*k)%g.h,k*2,k*3,'#cae2ff66')
 arena(g,s)
 particles(dt)
 c.restore()
 hud(g,device,mouse,sticks)
}
