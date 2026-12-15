import {stone} from './stone.js'
import {terrain,random,Z,river,bank,bridges,nearRoad,roads,clamp} from './world.js'
const size=256,cache=new Map()
const colors=[
 ['#214741','#2c5743','#356343','#487344','#628449','#82a054','#acc060'],
 ['#502d36','#623236','#753c32','#915037','#b06438','#d8873c','#ffbc47'],
 ['#153448','#1c4651','#225754','#2d695f','#418879','#76af8e','#9bd692'],
 ['#2d2344','#362c50','#473665','#58447a','#795492','#b16eac','#e894bb'],
 ['#192b3b','#26394b','#334a57','#455e67','#58757b','#719691','#97b691']]
const earth=['#523731','#684435','#785039','#906643','#a6774a','#bc8c59','#dcac6c']
const sea=['#0a2739','#0b394d','#0e4d61','#136373','#198291','#29a6a2','#63c9b6','#c2f2ce']
function ground(i,j){
 const id=i*200+j
 if(cache.has(id))return cache.get(id)
 const c=document.createElement('canvas')
 c.width=c.height=size
 const g=c.getContext('2d'),x0=i*size,y0=j*size
 if(x0>8000){stone(g,x0,y0,size);cache.set(id,c);if(cache.size>50)cache.delete(cache.keys().next().value);return c}
 const list=roads.filter(a=>x0+size>Math.min(a.x,a.x+a.u)-100&&x0<Math.max(a.x,a.x+a.u)+100&&y0+size>Math.min(a.y,a.y+a.v)*Z-100&&y0<Math.max(a.y,a.y+a.v)*Z+100)
 // Multi-scale soil patches, broken flagstones and leaves. Seed every strip separately for seamless edges.
 function rect(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
 for(let layer=0;layer<4;layer++){
 let step=[8,4,3,6][layer]
 for(let v=Math.floor((y0-24)/step)*step;v<y0+size+24;v+=step){
 let rand=random(v*8932+layer*345),n=k=>Math.floor(rand()*k)
 for(let u=Math.floor((x0-24)/step)*step;u<x0+size+24;u+=step){
 let x=u-x0,y=v-y0
 let Y=v/Z
 let path=nearRoad(u,Y,list)+4*Math.sin(v*.1+u*.05)+2*Math.sin(u*.2-v*.12)-Math.max(0,50-Math.hypot(u+25,Y)*.45)
 let b=bank(u,Y)+2*Math.sin(v*.14)+2*Math.cos(v*.3+u*.04)
 let t=terrain(u,Y),a=colors[t]
 let m=Math.sin(u/40+Math.sin(v/20))+Math.cos(v/42)+Math.sin(u*.074+v*.082)*.54
 let f=clamp(Math.round(2.35+m*.6),1,4)
 if(!layer){
 rect(path<39?earth[3]:a[f],x,y,8,8)
 }else if(layer==1){
 let z=path+n(10)-5,k=z<40?earth:a
 let h=z<40?clamp(Math.floor(4.4-z/15+n(2)),2,5):clamp(f+n(3)-1,1,5)
 rect(k[h],x-3,y-1,9,5);rect(k[h],x-1,y-2,5,7)
 }else if(layer==2){
 x+=n(3);y+=n(3)
 if(path>35+n(9)){
 if(!n(2)){
 let h=clamp(f+n(4)-1,0,6)
 rect(a[h],x,y,n(5)+1,1)
 if(n(3)==1){
 rect(a[h],x+2,y-2,1,3);rect(a[h],x+4,y-1,1,2)
 rect(a[clamp(h+1,0,6)],x+2,y-3,1,1)
 }
 }
 if(!n(65)){
 let c=['#fed151','#fff2b0','#fc8e42','#c9a3ee','#ffee85'][n(5)]
 for(let k=0;k<4;k++){
 let X=x+n(12),V=y+n(8);rect(a[0],X,V,2,3);rect(c,X,V,2,1);rect(c,X,V-1,1,1)
 }
 }
 }else{
 if(n(3)==0)rect(earth[n(5)+1],x,y,n(4)+1,1)
 if(n(9)==0){
 let w=n(6)+5,k=n(3)+3
 rect(earth[1],x,y,w,4);rect(earth[k],x-1,y,w+2,3)
 rect(earth[k+1],x,y-1,w,1);rect(earth[k-1],x,y+2,w,1)
 }
 }
 }else if(b<9&&b>-46){
 let k=n(3)+1
 rect('#172835',x-5,y-2,12,7);rect(['','#3a4648','#57594c','#475759'][k],x-4,y-4,9,6)
 rect(['','#69746b','#92917b','#76887b'][k],x-3,y-4,7,2)
 if(b>1){rect(a[f],x-4,y-5,9,3);rect(a[5],x-1,y-6,5,1)}
 }
 }
 }
 }
 for(let y=-10;y<size+8;y+=2){
 let v=y+y0,Y=(v-7)/Z,rx=river(Y)-x0
 if(rx<-100||rx>size+100)continue
 let rand=random(v*931+39),n=k=>Math.floor(rand()*k)
 let w=51+5*Math.sin(Y/38)+n(4)+3*Math.sin(v*.23)
 for(let x=Math.floor(rx-w);x<rx+w;x+=3){
 let m=w-Math.abs(rx-x),h=clamp(Math.floor(4-m/16)+n(2),1,5)
 rect(sea[h],x,y,4,2)
 if(n(13)==0||m<4)rect(sea[clamp(h+n(3),0,7)],x,y,n(8)+2,1)
 }
 }
 for(const a of bridges){
 let X=Math.round(a.x)-x0,Y=Math.round(a.y*Z)-y0
 if(X<-160||X>size+160||Y<-130||Y>size+130)continue
 let rand=random(442)
 function line(x,y,u,v,color,width){
  const k=Math.max(Math.abs(x-u),Math.abs(y-v))
  for(let l=0;l<=k;l++)rect(color,Math.round(X+x+(u-x)*l/k),Math.round(Y+y+(v-y)*l/k),width,width)
 }
 function proj(u,v){return [u-v,(u*.76+v)*Z]}
 for(let v=17;v<33;v++)line(...proj(-70,v),...proj(70,v),v>28?'#130f1a':'#3a2020',5)
 for(let v of [-24,20])line(...proj(-70,v),...proj(70,v),'#271e27',8)
 for(let u=-70;u<=70;u+=7){
 let C=['#8c4933','#a96038','#b87342','#965535'][Math.floor(rand()*4)]
 let end=24+Math.floor(rand()*2)
 line(...proj(u,-end),...proj(u,end),'#351f25',6)
 line(...proj(u,-end),...proj(u,end),C,5)
 line(...proj(u,-end),...proj(u,end),'#e8a25b',1)
 for(let v of [-18,19])rect('#372331',X+u-v+1,Y+Math.round((u*.76+v)*Z)+2,2,2)
 }
 for(let v of [-24,23]){
 line(...proj(-69,v),...proj(73,v),'#291c26',5)
 line(...proj(-69,v),...proj(73,v),'#804530',3)
 line(...proj(-69,v),...proj(73,v),'#ca7b3f',1)
 }
 }
 cache.set(id,c)
 if(cache.size>50)cache.delete(cache.keys().next().value)
 return c
}
export function drawGround(ctx,x,y,w,h){
 for(let i=Math.floor(x/size);i<=(x+w)/size;i++)
 for(let j=Math.floor(y/size);j<=(y+h)/size;j++)
 ctx.drawImage(ground(i,j),i*size-x,j*size-y)
}
