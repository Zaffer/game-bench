import {D,features,capstan,Y} from './world.js'

const {sin,cos,PI,round}=Math
const tau=2*PI
export const inReach=(s,a)=>s.p.tide===2&&!s.p.won&&s.p.tow<3&&D(a,capstan)<68
export const atSea=s=>s.p.tide>0&&!s.p.won
const phase=s=>(s.t-s.haul.start)/[2.7,2.45,2.15][s.p.tow]
export const hauling=s=>!!s.haul&&!s.p.won&&s.p.tow<3
export const swell=s=>hauling(s)?(.5-.5*cos(tau*phase(s))):(.5+.5*sin(s.t*2.65))
export const canHaul=s=>hauling(s)&&s.t>=s.haul.ready&&swell(s)>=[.78,.82,.85][s.p.tow]
function emit(s,type,at,extra){
 s.events.push({type,x:at.x,y:at.y,...extra})
}
function message(s,text){
 emit(s,'message',capstan,{text})
}
function wind(s){
 s.haul={start:s.t,ready:s.t+.6,high:false}
}
export function pull(s,a){
 if(!inReach(s,a))return
 if(!hauling(s)){
   wind(s);emit(s,'ferry',capstan)
   message(s,'“Haul as the swell lifts us!”')
   return
 }
 // The drum has to catch its pawl between pulls. Count crewmates
 // heaving together as one effort, even a few network ticks apart.
 if(s.t<s.haul.ready){
   if(s.t-s.haul.start<.15)return
   if(!s.haul.slack){
     emit(s,'block',a)
     message(s,'Let the rope tighten. Pull once on gold.')
   }
   s.haul.slack=true
   s.haul.ready=s.t+.57
   return
 }
 if(!canHaul(s)){
   wind(s)
   emit(s,'block',a)
   message(s,'Rope slack. Wait for the gold mark at the top.')
   return
 }
 s.p.tow++
 emit(s,'craft',capstan)
 emit(s,'crystal'+s.p.tow,a)
 if(s.p.tow===3){
   s.haul=null
   emit(s,'secured',capstan)
   message(s,'Line secured. Lio can revive the crew once at the court.')
 }else{
   wind(s)
   message(s,'Rope secured  ·  '+s.p.tow+' of 3 turns')
 }
}
export function updateFerry(s,team,maxHP){
 if(!atSea(s))return
 if(s.p.tide===2&&!s.spotted&&team.some(a=>D(a,capstan)<172)){
   s.spotted=true;emit(s,'ferry',capstan)
   if(s.p.tow<3)message(s,'Lio signals. Take the wheel to steady the ferry.')
 }
 if(hauling(s)){
   if(!team.some(a=>!a.down&&D(a,capstan)<80)){s.haul=null;return}
   const now=canHaul(s)
   if(now&&!s.haul.high)emit(s,'crystal1',capstan)
   s.haul.high=now
 }
 if(!s.trial||!s.lifeline)return
 const court=team.filter(a=>D(a,features[5])<380)
 if(!court.length||!court.every(a=>a.down))return
 s.lifeline=false
 for(const a of court){
   a.down=0;a.hp=Math.ceil(maxHP(s.p)*.6);a.inv=2.5
   emit(s,'revive',a)
 }
 emit(s,'message',court[0],{text:'A line from the ferry! Lio pulls you back up.'})
 emit(s,'ferry',court[0])
}
export function ship(s){
 if(s.p.won)return {x:85,y:365,kind:'ferry',docked:true}
 if(!atSea(s))return null
 const high=swell(s)
 const d=s.p.tow
 return {x:204-d*7+9*sin(s.t*.78),y:-1042-high*(19-d*4),kind:'ferry',distress:d!==3}
}
export function rigging(g,s,boat,L,T,lights){
 if(!boat)return
 const x=round(boat.x-L),y=round(boat.y*Y-T)
 if(x<-260||x>g.canvas.width+260||y<-150||y>g.canvas.height+200)return
 const t=s.t
 for(let j=0;j<26;j++){
   const dx=sin(t*.44+j*11)*85,dy=3+cos(t*.73+j*27)*14
   g.fillStyle=j%3?'#abfcff77':'#3a929ec4'
   g.fillRect(round(x+dx),round(y+dy),round(7+sin(j+t)*4),1)
 }
 if(boat.docked)return
 const u=capstan.x-L,v=round(capstan.y*Y-T)
 if(s.p.tide===2){
   // The load-bearing chain runs up the causeway. The second, lighter
   // rope is the line the passengers pay out to the turning drum.
   const end=features[5]
   let len=round(D(end,capstan)/10)
   for(let j=0;j<len;j++){
     const a=j/len
     const pos=round(u+(end.x-L-u)*a+59*sin(a*PI))
     const ground=round(v+(end.y*Y-T-v)*a)
     g.fillStyle='#211d2d';g.fillRect(pos-2,ground-3,5,7)
     g.fillStyle=j%2?'#997543':'#645454';g.fillRect(pos-1,ground-3,3,5)
     g.fillStyle='#c6ab69';g.fillRect(pos-1,ground-3,2,1)
   }
 }
 const post=s.p.tide===2?{x:u,y:v-9}:{x:round(-L),y:round(-910*Y-T)}
 const points=(offset=0)=>{
   g.beginPath();g.moveTo(post.x,post.y+offset)
   g.quadraticCurveTo((post.x+x-59)/2,(post.y+y)/2+5,x-58,y-12+offset);g.stroke()
 }
 g.strokeStyle='#211b29';g.lineWidth=4;points()
 g.strokeStyle=s.p.tow===3?'#f9d173':'#be915a';g.lineWidth=1.7;points(-1)
 lights.push([x-64,y-55,32])
}
export function wheel(g,s,x,y,glow,mark){
 const ready=canHaul(s)
 const turn=s.p.tow*PI*.6+(hauling(s)?swell(s)*.25:0)
 g.fillStyle='#14131f';g.fillRect(x-12,y-6,25,8)
 g.fillStyle='#815037';g.fillRect(x-10,y-8,21,8)
 g.fillStyle='#dda450';g.fillRect(x-10,y-7,21,2)
 g.fillStyle='#443034';g.fillRect(x-4,y-18,9,14)
 for(let j=0;j<2;j++){
   g.lineWidth=j?2:5;g.strokeStyle=j?(ready?'#ffe7a0':'#bf8040'):'#161424'
   g.beginPath();g.arc(x,y-18,10,0,tau);g.stroke()
   g.beginPath()
   for(let i=0;i<8;i++){
     const a=i*PI/4+turn
     g.moveTo(x,y-18);g.lineTo(x+round(cos(a)*14),y-18+round(sin(a)*14))
   }
   g.stroke()
 }
 g.fillStyle='#452639';g.fillRect(x-4,y-22,9,9)
 g.fillStyle='#ffdc7c';g.fillRect(x-2,y-20,5,5)
 if(ready)glow(g,x,y-18,35,'255,208,100',.83)
 if(!hauling(s)&&s.p.tow<3)mark(g,x,y-41,s.t,'#ffcf62')
 if(hauling(s)){
   const height=round(swell(s)*32)
   g.fillStyle='#101425';g.fillRect(x-5,y-80,11,39)
   g.fillStyle='#825e37';g.fillRect(x-3,y-77,7,33)
   g.fillStyle='#ffda6e';g.fillRect(x-3,y-77,7,7)
   g.fillStyle=ready?'#fffce6':s.haul.slack&&s.t<s.haul.ready?'#ff936d':'#79e9fb';g.fillRect(x-6,y-45-height,13,3)
   for(let j=0;j<3;j++){
     g.fillStyle=j<s.p.tow?'#ffe881':'#823924'
     g.fillRect(x-8+j*7,y-87,5,4)
   }
 }
}

// The first answering horn. Keep the sky, shoreline and rigging on the
// same pixel grid as the world. This little stage runs even in solo pause.
export function horn(canvas,time,drawFerry){
 const t=Math.floor(time/66)/15
 if(canvas.frame===t)return
 canvas.frame=t
 const g=canvas.getContext('2d')
 function rect(color,x,y,w,h){
   g.fillStyle=color;g.fillRect(round(x),round(y),w,h)
 }
 const sky=g.createLinearGradient(0,0,0,112)
 for(const [h,c] of [[0,'#172644'],[.32,'#455980'],[.57,'#eab19a'],[.63,'#54597a'],[.8,'#234963'],[1,'#09223d']])sky.addColorStop(h,c)
 rect(sky,0,0,340,112)
 for(let i=0;i<44;i++){
   const x=i*31+sin(i)*36+t*(1.5+i%5)
   rect(i%2?'#9c9abd33':'#21224b22',x%466-98,4+i*11%55,39+i%56,1+i%4)
 }
 rect('#f9cfb9',275,34,13,17);rect('#ffdab8',273,37,17,11);rect('#fbe5cc',274,36,15,13)
 rect('#dd9898',267,46,32,1);rect('#ecaf9d',270,49,27,2)
 for(let x=0;x<340;x+=2){
   const y=round(61+sin(x*.03)*6+cos(x*.13)*3+sin(x*.76)*1.4)
   rect('#565278',x,y,2,70-y)
   const z=round(64+sin(x*.063)*3+cos(x*.3)*2+sin(x*.96))
   rect('#333752',x,z,2,71-z)
 }
 const rock='#20293e',rim='#a07777'
 for(let x=0;x<101;x+=2){
   const y=round(46+x*.31+sin(x*.16)*3+sin(x*1.8)*1.4-12*Math.exp(-((x-49)**2)/169))
   rect(rock,x,y,2,Math.max(0,76-y))
   if(x%6)rect(rim,x,y,2,1)
 }
 for(let i=0;i<3;i++){
   rect(rock,43+i,28-i*4,11-2*i,30)
   rect(rim,53-i,28-i*4,1,30)
 }
 rect(rock,42,42,13,11);rect(rim,54,42,1,9);rect(rock,41,50,15,4)
 for(const j of [32,39,46]){
   rect('#11142d',48,j,2,3)
   rect('#e2a164',49,j,1,2)
 }
 for(const [x,y] of [[22,49],[30,47],[54,51]]){
   rect(rock,x,y,10,9);rect(rock,x+2,y-2,6,2);rect(rock,x+7,y-3,1,4)
   rect('#ffe2a4',x+6,y+1,2,2);rect('#db9e79',x+2,y+1,1,2)
 }
 for(let i=0;i<7;i++){
   const x=1+i*3,z=28+round(sin(i*47)*7)+i*2
   for(let j=0;j<5;j++)rect(rock,x-j,z+j*3,1+j*2,8)
 }
 rect(rock,41,25,15,3);rect(rock,43,18,11,7)
 rect('#ffd781',44,19,9,5);rect('#fffadc',46,19,4,5)
 rect(rock,42,17,13,2);rect(rock,44,15,9,2);rect(rock,46,13,5,2);rect(rock,48,8,1,6)
 const shine=g.createRadialGradient(48,21,1,48,21,39)
 shine.addColorStop(0,'#ffffd3');shine.addColorStop(.29,'#ffbb6677');shine.addColorStop(1,'#ffaf3800')
 rect(shine,0,0,90,68)
 g.fillStyle='#ffdf9c24';g.beginPath();g.moveTo(49,20)
 const h=27+sin(t*.83)*24
 g.lineTo(340,h-15);g.lineTo(340,h+20);g.lineTo(49,24);g.fill()
 rect('#162338',0,73,340,39)
 for(let i=0;i<410;i++){
   const x=(i*37+t*(8+i%11))%390-30,y=73+i*7%39
   rect(i%4?'#255673':'#728799',x,y+sin(x*.05+t*2),6+i%23,i%4?2:1)
 }
 for(let j=0;j<42;j++){
   rect(j%2?'#ffd3799e':'#ff897a6e',279+sin(j*5+t*.9)*(7+j*.56),73+j,4+j%9,1)
 }
 const x=round(179+sin(t*.8)*5),y=round(102+sin(t*2)*2)
 drawFerry(g,x,y,t,{facing:-1,distress:true})
 for(let j=0;j<92;j++){
   const u=x+sin(j*11+t*.58)*83
   rect(j%5?'#fffddb95':'#ff856a',u,y-3+j%14+2*sin(u*.1+t*1.7),1+j%10,1)
 }
 for(let j=0;j<28;j++)rect('#c4e8ff26',(j*17+t*17)%500-129,59+j*17%54,12+j*35%109,1+j%3)
}
