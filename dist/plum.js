// The old pilot's yard. Paint the canopy and thousands of setts once,
// then move loose petals, votive ribbons and fire in the sea breeze.
import {rng,glade,Y} from './world.js'
import {gold,cone,reach,fighter} from './fencing.js'
const {PI,sin,cos,floor,round,abs,sqrt,hypot,atan2}=Math
const tau=PI*2,ink='#1c1728',warm='#ffd578',snow='#fff6d5',sea='#89fff5'
function surface(w,h){
 if(typeof document==='undefined')return new OffscreenCanvas(w,h).getContext('2d')
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d')
}
function drawTree(){
 const g=surface(212,153),rand=rng(0x12151)
 g.translate(98,143)
 function dot(x,y,w,h,c){
   g.fillStyle=c;g.fillRect(round(x),round(y),w,h)
 }
 function disc(x,y,r,h,c){
   for(let dy=-h;dy<=h;dy++){
     const dx=round(r*sqrt(1-dy*dy/(h*h)))
     dot(x-dx,y+dy,dx*2+1,1,c)
   }
 }
 const bark=[ink,'#352338','#573039','#874642','#bc7157','#ebad74']
 function limb(points){
   for(let k=1;k<points.length;k++){
     const [x,y,w]=points[k-1],[u,v,h]=points[k]
     const steps=Math.ceil(hypot(u-x,v-y))
     for(let i=0;i<=steps;i++){
       const t=i/steps,xx=x+(u-x)*t,yy=y+(v-y)*t
       const r=round((w+(h-w)*t)/2)
       const edge=round(rand()*.84)
       disc(xx,yy,r+1,r+1,bark[0])
       if(!r)continue
       disc(xx,yy,r,r,bark[1])
       dot(xx-r+1,yy-r,1+r,1+r,bark[2])
       dot(xx-r,yy-r+edge,1+round(r*.35),1,bark[3+edge])
       if(rand()<.45)dot(xx-r-1,yy-r+edge,1+edge,1,bark[4])
     }
   }
 }
 function cloud(x,y,r,swatches){
   // Each bough has a cool underside and smaller sunlit sprays.
   const sprays=[]
   for(let j=0;j<19;j++){
     const a=j*2.39,d=r*(.3+rand()*.62),w=round(3+r*(.16+.25*rand()))
     sprays.push([x+cos(a)*d,y+sin(a)*d*.52,w,round(w*.68)])
   }
   sprays.sort((a,b)=>b[1]-a[1])
   for(let [u,v,w,h] of sprays)disc(u,v,w+1,h+1,swatches[0])
   for(let [u,v,w,h] of sprays){
     const lit=v<y+rand()*r*.4
     disc(u,v-1,w,h,swatches[1])
     disc(u-1,v-2,w-1,h-1,swatches[lit?2:1])
     for(let i=0;i<25;i++){
       const a=rand()*tau,d=rand()*1.27
       const dx=round(cos(a)*d*w),dy=round(sin(a)*d*h)
       const tone=(dx*.3+dy)<0?(lit?3:2):1
       dot(u+dx,v-2+dy,2+round(rand()*2),1+round(rand()*2),swatches[tone])
       if(rand()<.5)dot(u+dx+1,v-3+dy,1+round(rand()),1,swatches[tone+1])
     }
   }
 }
 const dark=['#46213f','#762547','#ab325b','#d14566','#f98c9c']
 const mid=['#6e254f','#aa2c53','#d9446f','#f4788b','#ffb5aa']
 const high=['#97294d','#d44569','#f46e8a','#ffaba9','#fff0ce']
 disc(3,0,40,8,'#161e35a0')
 for(const [x,y,r] of [[3,-68,32],[56,-78,29],[-43,-75,32],[10,-103,52]])cloud(x,y,r,dark)
 limb([[0,-4,28],[-2,-22,22],[6,-37,18],[3,-56,14],[-11,-68,8],[-12,-87,6],[5,-109,1]])
 for(const path of [
   [[-3,-2,18],[-16,-1,12],[-24,-4,6],[-37,0,1]],
   [[-2,-11,13],[8,-4,12],[21,-4,6],[29,0,1]],
   [[3,-11,11],[1,-4,9],[11,4,1]],
   [[-3,-13,6],[-12,0,6],[-18,4,1]],
   [[4,-29,11],[18,-43,10],[38,-49,8],[60,-66,4],[64,-80,1]],
   [[29,-48,6],[32,-65,6],[53,-81,1]],
   [[45,-55,6],[69,-57,3],[83,-69,1]],
   [[-1,-37,13],[-24,-47,9],[-37,-63,6],[-52,-67,4],[-64,-88,1]],
   [[-21,-46,7],[-54,-47,4],[-74,-63,1]],
   [[-49,-47,5],[-57,-56,3],[-54,-70,1]],
   [[4,-51,11],[25,-70,5],[17,-91,4],[25,-109,2]],
   [[-11,-66,7],[-26,-69,6],[-38,-87,1]],
   [[-23,-46,5],[-27,-65,4],[-14,-93,1]]
 ])limb(path)
 for(let j=0;j<85;j++){
   const u=-10+rand()*20,v=-round(rand()*46)
   dot(u+sin(v*.147)*4,v,1,2+round(rand()*4),j%2?'#28172d88':'#e67c5344')
 }
 for(let j=-12;j<=11;j++){
   const n=round(sin(j*.13)*3)
   dot(j,-23+n,1,5,ink);dot(j,-22+n,1,3,'#a23735');dot(j,-22+n,1,1,'#ff9861')
 }
 for(const [x,y,w] of [[-20,-3,9],[-3,-2,11],[20,-4,7],[-39,-49,7],[41,-55,6]]){
   for(let j=0;j<38;j++)dot(x+(rand()-.5)*w*2,y-rand()*4,2,2,['#295745','#559344','#bcba51'][j%3])
 }
 for(const [x,y,r] of [[-53,-80,25],[-71,-64,18],[-24,-100,31],[13,-95,28],[49,-88,23],[72,-65,23],[83,-83,15]])cloud(x,y,r,mid)
 for(const [x,y,r] of [[-36,-82,19],[-55,-95,21],[-7,-119,26],[21,-115,29],[53,-102,24],[78,-87,16],[60,-73,16],[7,-83,18],[-59,-56,10],[90,-63,11]])cloud(x,y,r,high)
 for(let j=0;j<66;j++){
   const u=-91+rand()*190,v=-49-rand()*53
   dot(u,v,2,1,['#ac3857','#fa7a92','#ffd6be'][j%3])
 }
 return g.canvas
}
function stonework(){
 const g=surface(364,207),rand=rng(14318)
 const stone=['#363441','#45414c','#49454d','#4c5151','#596257','#70705f','#838167','#9e9b72']
 const sand=['#846151','#956e59','#a17c63','#b18c70','#bb9877','#c0a17f','#ceb88d','#dec499']
 g.translate(182,103)
 for(let y=-99;y<100;y++)for(let x=-176;x<177;x++){
   const v=y/Y,r=hypot(x,v),a=atan2(v,x),n=rand()
   let c
   if(r>121){
     if(r<=124)c='#19162899'
     else if(r<129&&n>.65)c='#29433366'
     else if(n>.992+(r-129)*.00017){
       g.fillStyle=n>.999?'#ffdbcd':'#f88d9e';g.fillRect(x,y,1+round(rand()),1)
     }
   }else if(r>104){
     const slot=((a+PI)*32/PI)%1
     const value=(r>119||slot<.072)?0:(r<106||slot>.922||r>117)?6:2
     c=stone[value+round(n)]
     if(r>108&&r<111)c=slot<.06?ink:slot<.22?warm:'#bf7b49'
     if(r>113&&r<117&&slot>.48&&slot<.69)c=warm
   }else{
     const grain=sin(x*.18+v*.13)+cos(x*.055-v*.13)+sin(x*.035+y*.18)
     c=sand[Math.max(0,Math.min(7,round((r>97?1:r>88?2:3.7)+grain*.29+n*.76)))]
     if(r>92&&r<94||r>84&&r<85||r>29&&r<31)c='#d5b686'
     if(abs(x)>60&&abs(x)<64&&abs(v)<16)c='#ecce98'
     if(abs(x)>57&&abs(x)<67&&abs(v)>11&&abs(v)<15)c='#edcb8e'
     const petal=cos(a*5-PI*.5)*.5+.5
     if(r<4||r<9+petal*16&&r>6)c=r>6&&r>7+petal*16?'#e8cb96':'#a97960'
     if(n>.976)c=n>.986?'#82645380':'#ffe6b789'
   }
   if(c){g.fillStyle=c;g.fillRect(x,y,1,1)}
 }
 for(let j=0;j<420;j++){
   const a=j*2.39,r=120+rand()*31-rand()**4*98
   const x=round(cos(a)*r),y=round(sin(a)*r*Y)
   g.fillStyle='#5827436a';g.fillRect(x,y+1,2,1)
   g.fillStyle=j%2?'#fac2af':'#e3778d';g.fillRect(x,y,2,1)
 }
 return g.canvas
}
let plum,yard
export function paintGlade(){return [stonework(),drawTree()]}
export function mountGlade(floor,tree){
 yard=floor
 plum=tree
}
export function gladeFloor(g,s,L,T,glow,oval){
 const x=round(glade.x-L),y=round(glade.y*Y-T)
 g.drawImage(yard??=stonework(),x-182,y-103)
 if(!s.bout)return
 oval(g,x,y,105,'#ffdf99',Y,1)
 for(let id of s.bout.ids){
   const p=fighter(s,id),f=p.fence
   const u=round(p.x-L),v=round(p.y*Y-T)
   if(id===4){
     glow(g,u,v-16,34,'60,246,255',.46)
     oval(g,u,v,12,sea,Y,1.5)
   }
   if(!f.left)continue
   const r=reach(f),width=cone(f),a=p.face,flash=gold(f)
   const line=flash?warm:id===4?'#ff6549':['#ff7951','#ee77f4','#6cffee','#ffce67'][id]
   g.save()
   g.translate(u,v);g.scale(1,Y)
   g.beginPath();g.moveTo(0,0)
   g.arc(0,0,r,a-width,a+width)
   g.closePath()
   g.fillStyle=flash?'#ffcb385c':line+'44'
   g.fill()
   g.lineWidth=4;g.strokeStyle='#351928a0';g.stroke()
   g.lineWidth=1.8;g.strokeStyle=line;g.stroke()
   g.lineWidth=4;g.strokeStyle=snow;g.beginPath()
   g.arc(0,0,r-3,a-width,a-width+width*2*(1-f.left/f.full))
   g.stroke()
   g.restore()
 }
}
function votive(g,x,y,t,glow){
 const box=(u,v,w,h,c)=>{g.fillStyle=c;g.fillRect(u+x,v+y,w,h)}
 box(-7,-4,15,5,ink);box(-5,-6,11,4,'#403545');box(-6,-4,12,1,'#866056')
 box(-3,-23,7,20,ink);box(-2,-9,4,5,'#b86a49');box(-2,-8,1,4,warm)
 box(-5,-10,11,2,ink);box(-6,-12,13,3,'#60313b');box(-6,-12,13,1,warm)
 box(-5,-22,11,10,ink);box(-4,-22,9,9,'#ff7f45');box(-3,-21,5,7,warm);box(-2,-21,2,6,snow)
 box(-8,-23,17,2,ink);box(-6,-25,13,2,'#345063');box(-4,-27,9,2,'#4e7779')
 box(-5,-25,3,1,'#92d2b7');box(-1,-30,3,4,ink);box(-1,-30,2,3,warm)
 glow(g,x,y-17,20,'255,115,26',.44+.07*sin(t*4+x))
}
export function gladeObject(g,s,p,x,y,glow,mark){
 const t=s.t
 if(p.kind==='lantern'){votive(g,x,y,t,glow);return}
 if(p.kind==='plum'){
   g.drawImage(plum??=drawTree(),x-98,y-143)
   for(let i=-49;i<=56;i++){
     const n=round(18*(1-(i*i/2824)))
     g.fillStyle='#482333';g.fillRect(x+i,y-49+n,1,2)
     g.fillStyle='#ffc46e';g.fillRect(x+i,y-49+n,1,1)
     if(i%13!==0)continue
     for(let j=0;j<10+(i+13)%9;j++){
       const u=x+i+round(sin(t*2+i+j*.2)*j*.23)
       g.fillStyle=j%7===0?snow:'#9b2936';g.fillRect(u,y-48+n+j,4,1)
       g.fillStyle=j%7===0?warm:'#ff644b';g.fillRect(u+1,y-48+n+j,2,1)
     }
   }
   return
 }
 for(let i of [-15,15]){
   g.fillStyle=ink;g.fillRect(x+i-4,y-4,9,5);g.fillRect(x+i-2,y-23,5,21)
   g.fillStyle='#c27541';g.fillRect(x+i-1,y-22,2,19)
   g.fillStyle=warm;g.fillRect(x+i-2,y-22,5,2)
 }
 for(let i=0;i<2;i++){
   const v=y-9-8*i
   g.fillStyle=ink;g.fillRect(x-22,v-2,46,5);g.fillRect(x-12,v-4,4,9)
   g.fillStyle='#976243';g.fillRect(x-21,v-1,43,3)
   g.fillStyle=snow;g.fillRect(x-8,v-1,30,1)
   g.fillStyle=warm;g.fillRect(x-11,v-3,2,7);g.fillRect(x-22,v-1,2,3)
   g.fillStyle=i?'#ff8977':sea;g.fillRect(x-19,v-1,6,2)
 }
 if(!s.bout)mark(g,x,y-34,t,'#ffdf89')
}
export function petals(g,s,L,T,glow){
 const t=s.t,u=glade.x-L,v=glade.y*Y-T
 for(let j=0;j<79;j++){
   const age=(j*.01784+t*(.08+(j%7)*.014))%1
   const x=round(u+((j*157)%342)-213+age*73+sin(j*4+t)*15)
   const y=round(v-188+age*(175+j%19*5)+sin(t*2+j)*5)
   g.fillStyle=j%2?'#ffd2c5':'#fa84a0'
   g.fillRect(x,y,1+round(1+sin(t*4+j*7)),1)
   g.fillStyle=j%3?'#ffa1a2':'#fff0d9';g.fillRect(x+1,y+1,1,1)
 }
 if(s.bout)for(const id of s.bout.ids){
   const a=fighter(s,id),f=a.fence
   const x=round(a.x-L),y=round(a.y*Y-T-42)
   if(f.rest){
     g.fillStyle=ink;g.fillRect(x-10,y+11,21,4)
     g.fillStyle=sea;g.fillRect(x-9,y+12,round(19*(1-f.rest/(f.long?.62:.48))),2)
   }
   if(!gold(f))continue
   glow(g,x,y,24,'255,188,48',.82)
   for(let i=-7;i<=7;i++){
     const r=round(6*(1-abs(i)/7)**3)
     g.fillStyle=ink;g.fillRect(x-r-1,y+i,3+2*r,1)
     g.fillStyle=warm;g.fillRect(x-r,y+i,1+2*r,1)
   }
   g.fillStyle=snow;g.fillRect(x-1,y-4,3,9);g.fillRect(x-4,y-1,9,3)
 }
}
