import {drawActor} from './actors.js'
import {drawSailboat} from './vessels.js'
import {patterns} from './loom.js'
const {round,sin,cos}=Math
// Show the actual sail under way, and both sides of the wearable piece.
// The preview never modifies the live keeper or spends communal brass.
export function preview(canvas,loadout,id,index,rune){
 const gear={...loadout,dress:{[id]:index},rune}
 const g=canvas.getContext('2d')
 const color=patterns[index].mist||'#ffd67c'
 const sky=g.createLinearGradient(0,0,0,102)
 sky.addColorStop(0,'#171732')
 sky.addColorStop(.42,'#764861')
 sky.addColorStop(.57,'#f68e65')
 sky.addColorStop(.58,'#265c76')
 sky.addColorStop(1,'#092538')
 let last=-1e4
 function draw(time){
   if(!canvas.isConnected)return
   requestAnimationFrame(draw)
   if(time-last<50)return
   last=time
   const t=time*.001
   g.imageSmoothingEnabled=false
   function box(x,y,w,h,c){
     g.fillStyle=c
     g.fillRect(round(x),round(y),round(w),round(h))
   }
   box(0,0,256,102,sky)
   for(let i=0;i<19;i++){
     const r=Math.sqrt(169-(12-i)**2)
     box(66-r,41+i,2*r,1,i<10?'#fff3b4':'#ffc469')
   }
   for(let i=0;i<24;i++){
     const x=(271+i*105.3+t*2)%295-32,y=i*47%52
     box(x,y,10+21*sin(i)**2,1,'#ffb49f5c')
     box(x-3,y+1,13,1,'#ffe6ad45')
   }
   for(let i=0;i<88;i++){
     let a=20+i*.72
     let x=(a-5*t)%21+40*sin(i*57)
     box(66+x,61+(7*i)%39,3+6*sin(i)**2,1,i%3?'#79b4bc65':'#ffba8f88')
   }
   for(let i=0;i<256;i+=2){
     const h=4+sin(i*1.9)*2+4*cos(i/8)*sin(i/17)+sin(i/28)*5
     if(i<21||i>88)box(i,60-h,2,h,'#2f2e4a')
   }
   box(105,25,3,62,'#211731')
   box(106,26,1,51,'#ce7143')
   box(97,76,159,10,'#281a2e')
   for(let j=0;j<3;j++){
     const y=76+j*4
     box(98,y,158,3,j===0?'#bd7344':'#7f443b')
     for(let x=100;x<256;x+=17)box(x+j*14,y,9,1,'#e89e5370')
   }
   for(let x=103;x<256;x+=37){
     box(x,87,6,9,'#241c37');box(x+1,87,2,8,'#b6623e')
     box(x-2,97+sin(x+t*1.5),11,1,'#60abaf')
   }
   for(let i=0;i<8;i++)box(8+sin(i*3-t*9)*5,84+i,17+i*3,1,'#a8eeee88')
   drawSailboat(g,59,84,t,{face:.1+sin(t*.8)*.24,move:.63,id,fabric:index,fox:loadout.follows})
   g.save()
   g.scale(2,2)
   for(const [x,face] of [[70,1.07],[106,-1.5]]){
     drawActor(g,'keeper',x,40,t,{face,gear,player:id})
   }
   g.restore()
   box(0,0,256,1,color);box(0,101,256,1,color)
 }
 draw(performance.now())
}
