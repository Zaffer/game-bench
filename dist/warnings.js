import {Y} from './world.js'
import {shellArc,reach,halfArc,volley,shotGap,shotRadius,shotLife,shotSpeed,spokes,rushSpeed,rushTime,rushRadius,diveRadius,counterWindow} from './combat.js'
const {sin,cos,PI,round}=Math
const tau=PI*2

// These paths are drawn on the foreshortened plane. Use a clearly
// closing shape for an impact, an open arrow for a moving threat.
export function warn(g,m,x,y,L,T,surge,oval,glow){
 const k=1-m.timer/m.total,ready=counterWindow(m)
 const rim=ready?'#fff4ac':'#ff7055'
 if(m.action==='dive')surge(g,round(m.landX-L),round(m.landY*Y-T),diveRadius,k)
 if(m.action==='breakers'){
   oval(g,x,y,24,'#fa6a56',Y,2)
   glow(g,x,y-20,45,'254,85,127',k)
 }
 g.save()
 g.translate(x,y);g.scale(1,Y);g.rotate(m.face)
 g.strokeStyle=rim
 g.lineWidth=ready?2.6:1.65
 g.fillStyle='#ee342839'
 if(m.action==='shoot'){
   const fan=volley(m),r=shotRadius,l=shotSpeed(m)*shotLife
   for(let j=-fan;j<=fan;j++){
     g.save();g.rotate(j*shotGap)
     g.fillStyle='#f73f2a27';g.fillRect(0,-r,l,2*r)
     g.fillStyle=ready?'#f7c461aa':'#fb5b3877';g.fillRect(0,-2,l*k,4)
     g.setLineDash([7,5])
     g.beginPath();g.moveTo(l*k,0);g.lineTo(l,0);g.stroke()
     g.setLineDash([])
     if(!fan){
       g.beginPath();g.moveTo(0,-r);g.lineTo(l,-r);g.moveTo(0,r);g.lineTo(l,r);g.stroke()
     }
     g.beginPath();g.moveTo(l*k-8,-6);g.lineTo(l*k,0);g.lineTo(l*k-8,6);g.stroke()
     g.restore()
   }
 }else if(m.action==='charge'){
   const r=rushRadius(m),length=rushTime(m)*rushSpeed(m)
   g.beginPath()
   g.arc(0,0,r,PI*.5,PI*1.5);g.arc(length,0,r,-PI*.5,PI*.5)
   g.closePath();g.fill();g.stroke()
   g.clip()
   g.fillStyle=ready?'#ffbe7358':'#fc41234a'
   g.fillRect(-r,-r,(length+2*r)*k,2*r)
   for(let i=1;i<5;i++){
     const u=(i+k-1)*length*.25
     g.beginPath();g.moveTo(u-14,-r*.7);g.lineTo(u,0);g.lineTo(u-14,r*.7);g.stroke()
   }
 }else if(m.action==='tide'){
   const n=spokes(m)
   for(let i=0;i<n;i++){
     g.beginPath();g.moveTo(30*k,-4);g.lineTo(45*k,0);g.lineTo(30*k,4);g.stroke()
     g.rotate(tau/n)
   }
   for(let j=0;j<2;j++){
     g.globalAlpha=.44+.5*k
     g.beginPath();g.arc(0,0,21+42*k+j*22,0,tau);g.stroke()
   }
 }else if(m.action==='claw'||m.action==='sweep'||m.action==='bite'){
   const r=reach(m),half=halfArc(m)
   g.beginPath()
   if(half<PI)g.moveTo(0,0)
   g.arc(0,0,r,-half,half);g.closePath();g.fill();g.stroke()
   g.beginPath();g.arc(0,0,r*k,-half,half);g.stroke()
   for(let a=-half;a<=half;a+=PI/8){
     g.fillStyle=rim;g.fillRect((r-4)*cos(a)-1,(r-4)*sin(a)-1,2,2)
   }
 }
 g.restore()
}
// Above the sprite, so a crowd cannot conceal a short counter window.
export function counterCue(g,m,x,y){
 if(m.state!=='wind'||!counterWindow(m))return
 const big=m.kind==='warden'||m.kind==='maw'
 y-=big?72:m.kind==='siren'?66:m.kind==='heron'?57:m.elite?48:39
 g.fillStyle='#20132a';g.fillRect(x-7,y-4,15,9)
 g.fillStyle='#ffe367'
 for(let i=0;i<4;i++){
   g.fillRect(x-6+i,y-3+i,2,1)
   g.fillRect(x+5-i,y-3+i,2,1)
   g.fillRect(x-6+i,y+3-i,2,1)
   g.fillRect(x+5-i,y+3-i,2,1)
 }
 g.fillStyle='#ffffef';g.fillRect(x,y-3,1,7)
}

export function carapace(g,m,x,y,t,above=false){
 g.save();g.translate(x,y);g.scale(1,Y);g.rotate(m.face)
 const vulnerable=m.state==='stun'
 if(above){
   // The lighter inset survives the flash from an overlapping wave.
   g.beginPath();g.arc(0,0,50,shellArc,vulnerable?2*PI+shellArc:2*PI-shellArc)
   g.strokeStyle='#062a37ba';g.lineWidth=4.7;g.stroke()
   g.strokeStyle='#70ffad';g.lineWidth=2.6;g.stroke()
   if(!vulnerable)for(const a of [shellArc,-shellArc]){
     g.save();g.rotate(a)
     g.fillStyle='#0e263d';g.fillRect(44,-4,13,8)
     g.fillStyle='#79ffb5';g.fillRect(45,-2,10,4)
     g.fillStyle='#ebfff6';g.fillRect(45,-2,6,2)
     g.restore()
   }
 }else{
   g.beginPath()
   g.arc(0,0,50,shellArc,vulnerable?2*PI+shellArc:2*PI-shellArc)
   g.strokeStyle='#0e263d';g.lineWidth=7;g.stroke()
   g.lineWidth=3.4;g.strokeStyle='#77ffba';g.stroke()
   if(!vulnerable){
     g.beginPath();g.arc(0,0,50,-shellArc,shellArc)
     g.strokeStyle='#302438';g.lineWidth=6;g.stroke()
     g.setLineDash([7,4]);g.lineWidth=3;g.strokeStyle='#d6dfed';g.stroke()
     g.setLineDash([])
   }
 }
 if(above&&!vulnerable){
   for(let i=0;i<2;i++){
     const u=-55-i*8-3*sin(t*6)
     g.beginPath();g.moveTo(u-6,7);g.lineTo(u,0);g.lineTo(u-6,-7)
     g.lineWidth=5;g.strokeStyle='#113840';g.stroke()
     g.lineWidth=2.5;g.strokeStyle='#7bffc3';g.stroke()
   }
 }
 g.restore()
}
