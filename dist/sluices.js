// Stone-lined channels join the three beds. The water starts high on
// the narrow ocean side of the wheel, falls to the round basin and
// runs downhill through gaps in its rim.
import {Y,mill,pearl,beds} from './world.js'
import {drawBed,drawWheel} from './blooms.js'
const {round,sin,cos,PI,abs}=Math
const colors=['#9dffc3','#78e4ff','#ffd359']
const channels=[
 [[1180,2657],[1134,2620],[1110,2620],[1072,2600]],
 [[1070,2603],[1012,2661],[971,2661]],
 [[971,2661],[931,2661],[882,2637]],
 [[971,2661],[929,2703],[929,2725]],
 [[971,2661],[1026,2716],[1026,2725]]
]
const runs=channels.map(path=>{
 let steps=[]
 for(let i=1;i<path.length;i++){
   const [x,y]=path[i-1],[u,v]=path[i],n=Math.max(abs(u-x),abs(v-y))
   for(let j=0;j<n;j++)steps.push([round(x+(u-x)*j/n),round((y+(v-y)*j/n)*Y)])
 }
 return steps
})
function wreath(g,x,y,w,h,fill){
 g.fillStyle=fill;g.beginPath();g.ellipse(x,y,w,h,0,0,PI*2);g.fill()
}
export function irrigation(g,s,L,T){
 const p=s.p.plot,t=s.t
 const full=p.flow||p.growth.every(n=>n===1)
 for(let i=0;i<runs.length;i++){
   const wet=full||i===0
   const a=runs[i]
   for(let j=0;j<a.length;j++){
     const [u,v]=a[j],x=u-L,y=v-T
     const edge=(j+5)%9
     const join=!edge||edge===1
     g.fillStyle=join?'#73462e':'#835838'
     g.fillRect(x-3,y-4,7,10)
     g.fillStyle=join?'#926640':edge<4?'#dfb26c':'#f5d58d'
     g.fillRect(x-3,y-5,7,9)
   }
   for(let j=0;j<a.length;j++){
     const [u,v]=a[j],x=u-L,y=v-T
     g.fillStyle=wet?'#133d50':'#664539';g.fillRect(x-2,y-3,5,6)
     g.fillStyle=wet?'#26959f':'#976439';g.fillRect(x-2,y-2,5,5)
   }
   for(let j=0;j<a.length;j+=2){
     const k=wet?(j+Math.floor(t*(p.flow?34:6)))%a.length:j
     const [u,v]=a[k]
     if(j%12<4){
       g.fillStyle=wet?(j%24?'#87eee0':'#d3ffe8'):'#ad7947'
       g.fillRect(u-L-1,v-T+round(sin(j*24)),2,1)
     }
     if(j%14===10){
       g.fillStyle='#69483b';g.fillRect(u-L-2,v-T+3,4,2)
       g.fillStyle='#eec180';g.fillRect(u-L-2,v-T+3,4,1)
     }
   }
 }
 for(let i=0;i<12;i++){
   const z=(t+i*.34)%1
   g.fillStyle=i%2?'#dbfff1bf':'#80ffde96'
   g.fillRect(1171-L+round(13*sin(i*47)+z*6),round(2656*Y-T+cos(i*15+t)*5),2+i%5,1)
 }
 const x=971-L,y=round(2661*Y-T)
 wreath(g,x,y+1,18,11,'#643f34')
 wreath(g,x,y-1,18,10,'#b58356')
 for(let i=0;i<16;i++){
   const a=i*PI/8,u=x+round(15*cos(a)),v=y+round(8*sin(a))-2
   g.fillStyle='#714635';g.fillRect(u-2,v,5,4)
   g.fillStyle=i%3?'#ffe2a1':'#e9b467';g.fillRect(u-2,v,5,2)
 }
 wreath(g,x,y-2,13,7,'#633938')
 wreath(g,x,y-1,12,6,full?'#19848e':'#936347')
 if(full){
   for(let j=0;j<16;j++){
     const a=j*4+t*(p.flow?2.77:.56)
     const r=2+j%10
     g.fillStyle=j%3?'#65d8c6':'#e4ffce'
     g.fillRect(x+round(cos(a)*r)-1,y-1+round(sin(a)*r*Y),3,1)
   }
 }
}
function petal(g,x,y,i,full){
 g.fillStyle='#462736';g.fillRect(x-2,y-4,5,9);g.fillRect(x-4,y-2,9,5)
 g.fillStyle=full?colors[i]:'#d09956'
 g.fillRect(x-1,y-3,3,7);g.fillRect(x-3,y-1,7,3)
 g.fillStyle=full?'#fff8cb':'#79513f'
 g.fillRect(x-1,y-1,3,3)
 if(full){g.fillStyle='#fff';g.fillRect(x,y-2,1,2)}
}
export function shell(g,s,x,y,glow,mark){
 const p=s.p.plot,t=s.t
 for(let j=0;j<3;j++)petal(g,x+(j-1)*11,y-60+abs(j-1)*4+round(sin(t*3+j)*1.4),j,p.cut&(1<<j))
 if(p.cut===7){
   glow(g,x,y-29,36,'255,237,159',.58)
   mark(g,x,y-71,t,'#fffcae')
 }
}
export function plotObject(g,s,o,x,y,mark,glow){
 const p=s.p.plot,t=s.t
 if(o.x===mill.x){
   drawWheel(g,x,y,t,p.flow,p.elapsed)
   if(!p.flow&&p.growth.some(n=>n!==1)&&p.growth.some(n=>n>=0))mark(g,x,y-62,t,'#ffcf62')
   return
 }
 const i=beds.findIndex(b=>b.x===o.x)
 const n=p.growth[i],cut=!!(p.cut&1<<i)
 const crop=cut||n<0?-1:i
 const stage=n===1?2:n>.36?1:0
 drawBed(g,x,y,t+i*.76,{crop,stage,watered:p.flow||n===1&&!cut})
 if(cut)return
 if(crop<0){
   petal(g,x,y-18+round(2*sin(t*3+i)),i,true)
 }else if(stage===2){
   glow(g,x,y-17,25,['115,255,141','116,195,255','255,216,76'][i],.35)
   mark(g,x,y-35,t,colors[i])
 }else if(p.flow){
   // A small floating seed rises with the water level.
   g.fillStyle='#241a30';g.fillRect(x-11,y+13,23,4)
   g.fillStyle=colors[i];g.fillRect(x-10,y+14,1+round(20*n),2)
 }
}
export function blossom(g,f,x,y,k,T,L,glow){
 const i=f.crop,cut=f.step==='cut',spawn=f.step==='plant',water=f.step==='water'
 if(spawn){
   for(let j=0;j<7;j++){
     g.fillStyle=colors[i]
     g.fillRect(x+round(cos(j*3.45)*10*k),y+round(6*k-13*sin(k*PI)+sin(j*3.45)*5),2,2)
   }
 }else if(cut){
   const a=k*k*(3-2*k)
   const u=round(x+a*(pearl.x-L+(i-1)*11-x))
   const v=round(y-12+a*(pearl.y*Y-T-48-y)-44*sin(k*PI))
   glow(g,u,v,18,'255,210,142',.56)
   petal(g,u,v,i,true)
 }else{
   for(let j=0;j<(water?21:11);j++){
     const a=j*4.789+k*.66,r=(8+14*k)
     g.fillStyle=j%3?(water?'#afffff':colors[i]||'#ffce60'):'#fffbea'
     const u=x+round(cos(a)*r),v=y+round(sin(a)*r*.52-(15+2*(j%7))*sin(k*PI*.76))
     g.fillRect(u,v,2,3)
   }
 }
}
