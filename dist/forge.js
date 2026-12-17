// The crew can see the weapon, coat and lantern on their own keeper as
// Mara works. Each of the three tools over the anvil fills in as it improves.
import {drawActor} from './actors.js'
import {runeOf} from './sim.js'
const {sin,cos,round,floor}=Math
const ink='#110f20',black='#100c1d',toast='#68332f',red='#a43b29',fire='#ff8332',light='#fff1a3'
const W=192,H=60
let workshop
function paint(g){
 return (x,y,w,h,c)=>{
   g.fillStyle=c
   g.fillRect(round(x),round(y),w,h)
 }
}
function room(){
 const img=document.createElement('canvas');img.width=W;img.height=H
 const g=img.getContext('2d'),b=paint(g)
 b(0,0,W,H,ink)
 // Ashlar against a bed of charcoal. Light from the kiln catches the edges.
 for(let j=0;j<6;j++)for(let i=-1;i<14;i++){
   const x=17*i+8*(j%2),y=j*7
   const bright=sin(i*7+j*43)>0
   b(x,y,16,6,bright?'#2c1f30':'#271927')
   b(x,y+1,16,4,bright?'#362837':'#301c29')
   b(x+14,y+1,2,4,bright?'#4b2f38':'#422830')
   b(x+12,y,4,1,toast)
   b(x+8,y+5,2,1,ink)
 }
 // Floorboards
 for(let j=0;j<5;j++){
   const y=40+j*5
   b(0,y,W,4,j%2?'#3c1e2a':'#44222b')
   b(0,y,W,1,toast)
   for(let i=0;i<39;i++){
     const x=(i*153+j*14)%W
     b(x,y+1+i%3,(i*7+j)%9+1,1,i%2?'#211020':'#56292b')
   }
 }
 for(let x of [5,66,121,180]){
   b(x-2,0,13,43,black);b(x,0,9,42,toast)
   b(x,0,6,42,'#31182a');b(x+4,0,1,42,'#552331')
   for(let y of [4,34]){
     b(x-2,y,13,5,black);b(x-1,y+1,11,3,'#373449')
     b(x+6,y+1,4,2,'#6c5460');b(x+7,y+1,2,1,'#c78555')
   }
 }
 // Hood and arch
 for(let j=0;j<10;j++){
   b(143-j,j*2,26+j*2,2,'#613031')
   b(145-j,j*2,20+j*2,2,'#42212a')
   b(145-j,j*2,2,1,'#a84b30')
 }
 b(132,13,47,6,ink);b(133,14,45,2,'#7d4940');b(133,16,45,1,'#492739')
 b(136,19,40,26,'#45182a');b(141,21,30,18,'#a02328')
 for(let i=0;i<7;i++){
   const q=i*3.14/6
   b(154+cos(q)*16,27-sin(q)*7,5,5,ink)
   b(154+cos(q)*16,27-sin(q)*7,4,4,'#8e4633')
   b(155+cos(q)*16,30-sin(q)*7,3,1,fire)
 }
 for(let i=0;i<2;i++)for(let j=0;j<3;j++){
   const x=137+i*32,y=29+5*j
   b(x,y,6,4,'#673241');b(x+4-4*i,y,2,4,'#b2462d')
   b(x+5-5*i,y+1,1,3,fire)
 }
 b(133,37,46,11,ink);b(133,38,46,2,'#b34d30')
 for(let j=0;j<8;j++)b(135+j*5,41,4,5,'#46212b')
 // Tools
 b(21,6,41,4,ink);b(22,7,39,1,'#99604c')
 for(let i=0;i<5;i++){
   const x=25+i*8
   b(x-1,8,3,13+i%3,black);b(x,8,1,12+i%3,'#b76536')
   b(x-2,7,5,5,ink);b(x-2,7,5,3,'#68617a')
   b(x,7,3,1,'#c8b8ac')
 }
 // Tools and brass on a rack
 b(74,4,47,19,black)
 b(75,5,45,1,'#9a5b36');b(75,6,45,1,toast)
 b(75,21,45,1,toast)
 for(let i=0;i<16;i++){
   b(7+i*11,40+i*7%13,3+i%7,2,'#241323')
   b(7+i*11,40+i*7%13,2+i%4,1,i%2?'#ae5732':toast)
 }
 return img
}
function lightAt(g,x,y,r,brightness){
 const grad=g.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,'rgba(255,142,49,'+brightness+')')
 grad.addColorStop(1,'rgba(255,80,18,0)')
 g.fillStyle=grad;g.fillRect(0,0,W,H)
}
export function smithy(canvas,p,id){
 const g=canvas.getContext('2d'),b=paint(g)
 const start=performance.now(),gear={...p,rune:runeOf(p,id)}
 let prev=-1
 function frame(now){
   if(!canvas.isConnected)return
   requestAnimationFrame(frame)
   const step=floor(now*.015)
   if(prev===step)return
   prev=step
   const t=step/15,flash=Math.max(0,1-(now-start)*.0018)
   g.drawImage(workshop??=room(),0,0)
   // Ranks in the tool rack
   for(let [i,k] of ['arms','coat','glass'].entries()){
     const x=82+15*i
     for(let j=0;j<3;j++){
       const lit=j<gear[k]
       b(x-5+4*j,17,3,2,lit?fire:'#6c4a41')
       b(x-5+4*j,17,2,1,lit?light:'#997263')
     }
     if(!i){
       for(let j=0;j<8;j++)b(x-3+j,14-j,2,1,j>2?'#cee9ec':'#b75e35')
       for(let j=0;j<5;j++)b(x-3+j,10+j,1,1,'#ffcc75')
     }else if(i===1){
       b(x-4,9,9,4,'#d44d39');b(x-3,9,7,6,'#ad372f')
       b(x-2,8,5,2,'#ffc26e');b(x,10,1,5,'#e28435')
     }else{
       b(x-2,8,5,7,'#545987');b(x-3,9,7,5,'#62cbc5')
       b(x-2,9,3,3,'#fffac7');b(x+1,12,2,2,'#2c7e9d')
     }
   }
   for(let j=0;j<26;j++){
     const x=144+j
     const h=round(6+sin(j*.47+t*2)*2+sin(j*5+t*11)*2+sin(j+t*7)*2)
     b(x,37-h,1,h,red)
     b(x,39-h,1,h-2,fire)
     b(x,41-h,1,h-4,light)
   }
   for(let i=0;i<38;i++){
     const q=(i*.232+t*(.3+i%7*.09))%1
     b(143+i*13%27+sin(t*2+i)*q*4,39-q*17,1,1,i%4?fire:light)
   }
   lightAt(g,156,32,48,.48+.055*sin(t*13))
   b(37,50,25,3,'#271420');b(102,47,27,3,'#271420')
   drawActor(g,'keeper',48,51,t,{face:.82,player:id,gear})
   drawActor(g,'smith',114,48,t)
   // Anvil and the hot edge
   b(78,36,28,14,ink);b(79,38,26,13,toast)
   for(let j=0;j<5;j++){
     b(80+j*5,40,3,10,'#34202e')
     b(81+j*5,40,1,9,'#874331')
   }
   b(78,45,28,3,black);b(78,45,28,1,'#9e6d59')
   for(let i=0;i<7;i++){
     const w=round(9+Math.abs(i-4)*.97)
     b(92-w-i%2,31+i,w*2,1,'#201728')
     b(94-w-i%2,31+i,w*2-4,1,i>2?'#444259':'#7b6a71')
   }
   b(75,31,30,2,'#ffb06c');b(74,30,32,1,fire)
   b(79,30,21,1,light)
   b(102,28,2,6,'#a25d38');b(104,30,7,1,'#a25d38')
   lightAt(g,91,30,31,.35+flash*.55)
   for(let i=0;i<20;i++){
     const u=(i*.133+t*.87)%1
     if(i>5&&!flash)continue
     b(92+sin(i*5)*14*u,30-u*(i%7+12)+9*u*u,1,1,u<.5?light:fire)
   }
 }
 frame(start)
}
