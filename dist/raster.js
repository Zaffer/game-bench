import {Y,islands,rng,coast,minPath,region,clamp,mix} from './world.js'

export const size=192
function blend(a,b,t){
 t=clamp(t,0,1)
 return (mix(a>>16,b>>16,t)<<16)|(mix((a>>8)&255,(b>>8)&255,t)<<8)|mix(a&255,b&255,t)
}
function hash(x,y){
 let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0
 h=Math.imul(h^(h>>>13),1274126177)
 return ((h^(h>>>16))>>>0)/4294967296
}
function noise(x,y,n){
 x/=n;y/=n
 const a=Math.floor(x),b=Math.floor(y)
 return mix(mix(hash(a,b),hash(a+1,b),x-a),mix(hash(a,b+1),hash(a+1,b+1),x-a),y-b)
}
function groundPath(x,y,tide){
 let p=minPath(x,y,tide)
 if(Math.abs(x)<290&&y>-195&&y<275)p=Math.min(p,Math.abs(x),Math.hypot(x*.47,y+15)+3)
 return p
}
const zones=[
 [0x204439,0x85a748,0x906950,0xd7ae74,['#3c692c','#748937','#a5b944','#dfb640']],
 [0x423334,0xb07735,0x654237,0xc58b52,['#702f26','#ae4b25','#e5751a','#fcaf28']],
 [0x19434a,0x609c74,0x606767,0xb7bd9f,['#225549','#398369','#5bbfa0','#9bd7bf']],
 [0x15283b,0x4e6572,0x343343,0x7d7882,['#26354a','#475469','#62667d','#85858e']],
 [0x1e1536,0x4d3a62,0x373151,0x806181,['#35264c','#503361','#804792','#a67cb2']],
 [0x956552,0xffe891,0xd79775,0xf8ddb2,['#9e7355','#d78056','#e9ba71','#fdd48e']],
 [0x5d3737,0xe7bc42,0x624841,0xc49660,['#91422d','#b66a2b','#db9123','#f6d85d']],
 [0x11162b,0x375274,0x20243c,0x526687,['#162836','#1d384a','#2e566a','#436579']],
 [0x143944,0x58a46c,0x735459,0xc9a27c,['#285650','#39866b','#78ba71','#c2ca65']],
 [0x271f30,0x745050,0x3e2b38,0x876854,['#46293b','#884439','#a25a36','#da803b']]
]
export function chunk(cx,cy,tide){
 const ox=cx*size,oy=cy*size
 const canvas=typeof document==='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas')
 if(canvas.width!==size)canvas.width=canvas.height=size
 const g=canvas.getContext('2d'),buf=g.createImageData(size,size),data=buf.data,water=[]
 const rand=rng((cx+171)*771343+(cy+1134)*7343)
 // The coastline field is sampled on a 4px grid. Surface grain stays at 1px.
 const n=size/4+1,f=new Float32Array(n*n),path=new Float32Array(n*n),zone=new Uint8Array(n*n)
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
   const x=ox+i*4,y=(oy+j*4)/Y
   f[k]=coast(x,y,tide)
   if(f[k]<-14)continue
   path[k]=groundPath(x,y,tide)
   zone[k]=islands[region(x+(noise(x,y,37)-.5)*70,y+(noise(x+72,y,41)-.5)*70)][4]
 }
 const interp=(a,k,dx,dy)=>mix(mix(a[k],a[k+1],dx),mix(a[k+n],a[k+n+1],dx),dy)
 const details=[]
 for(let j=0,l=0;j<size;j++)for(let i=0;i<size;i++,l+=4){
  const x=i+ox,y=j+oy, k=(j>>2)*n+(i>>2),fx=(i&3)*.25,fy=(j&3)*.25
  const grain=hash(x,y),v=noise(x,y*1.8,27),sm=noise(x,y*2,7)
  const d=interp(f,k,fx,fy)+(sm-.5)*5+(grain-.5)*1.5
  let c
  if(d<0){
   let depth=clamp(-d*.022+v*.45-.18,0,1)
   const wave=noise(x,y*6,18)+v*.18
   c=blend(blend(0x31988f,0x155a70,depth*1.7),0x092c50,depth*.92-wave*.28)
   if(y>630*Y){
     // Sand shelves, kelp and deep channels make the archipelago legible
     // even well beyond the coast. Local noise uses world coordinates.
     const sand=clamp((x+200)/1400,0,1),far=clamp((y/Y-630)/800,0,1)
     const contour=noise(x,y*2,174)+v*.28
     c=blend(c,blend(0x104b72,0x1e9e9b,sand),far*(.23+contour*.54))
     if(contour>.73)c=blend(c,0x67dfbc,(contour-.73)*far*(sand+.12))
     const night=clamp((y/Y-2340-Math.abs(x)*.36)*.0011,0,1)
     c=blend(c,0x141638,night*.68)
     if(d>-97)c=blend(c,blend(0x27a2b0,0x8ffcdc,sand),clamp(1+d/97,0,1)*.49)
   }
   if(y<-2700*Y)c=blend(c,0x080622,.65)
   if(d>-3||(-d>7&&-d<10&&wave>.59))c=blend(0x55b7bc,0xc8f1dc,grain*.6+wave-.48)
   else if(wave>.94)c=blend(c,0x72d4ce,.28)
   if(grain>.993)water.push(i,j,d>-14?1:0)
  }else if(d<11){
   const h=hash(Math.floor((x+y*.25)/6),Math.floor(y/4))
   c=blend(0x1a2f3c,0x647579,h*.55+sm*.5)
   if(y>630*Y&&x>470)c=blend(0x749f95,0xffda8e,(d+v*3)/10)
   else if(d<2)c=0x182e40
   if(d>9)c=blend(c,0xdbbc88,grain*.67)
  }else{
   const z=zone[k],colors=zones[z]
   const p=interp(path,k,fx,fy)+(sm-.5)*14+(v-.5)*21+grain*2
   let t=(sm*.23+noise(x,y*2,70)*.23+v*.55+grain*.12-.21)*1.4
   c=blend(colors[0],colors[1],Math.floor(t*8)/8)
   if(p<39){
    // Diamonds follow the paths, with courses edged in dark mortar.
    const a=x+y/Y,b=x-y/Y, u=Math.floor(a/14),w=Math.floor(b/14)
    const stone=hash(u,w),mx=a-u*14,my=b-w*14
    const road=blend(colors[2],colors[3],stone*.22+sm*.25+grain*.08+v*.5)
    const wear=clamp((32-p)/14+v*.25,0,1)
    c=blend(c,road,wear)
    if(stone>.17&&p<29){
     if(mx<1.3||my<1.3)c=blend(c,0x261f32,wear*.32)
     else if(mx>12||my>12)c=blend(c,0xffdeaa,wear*.27)
    }
   }
   if(d<18)c=blend(c,0xcfa26f,(18-d)*.08)
   if(grain>.965&&p>23&&d>17)details.push(i,j,z,t)
   if(grain<.006&&p<29)details.push(i,j,-1,t)
  }
  data[l]=c>>16;data[l+1]=(c>>8)&255;data[l+2]=c&255;data[l+3]=255
 }
 g.putImageData(buf,0,0)
 for(let k=0;k<details.length;k+=4){
   const x=details[k],y=details[k+1],z=details[k+2],t=details[k+3]
   if(z===-1){
     g.fillStyle='#25183242';g.fillRect(x,y,3,2);g.fillStyle='#ffebaf77';g.fillRect(x,y,2,1)
     continue
   }
   const h=1+Math.floor(rand()*4)
   g.fillStyle='#07132555';g.fillRect(x-1,y,4,1)
   g.fillStyle=zones[z][4][clamp(Math.floor(t*3+rand()),0,3)]
   g.fillRect(x,y-h,1,h);g.fillRect(x+1,y-1,2,1);g.fillRect(x+2,y-3,1,2)
   if(rand()>.935){
     g.fillStyle=['#f9c251','#fa9140','#ebace0','#97f0eb','#52d9ec','#ff714b','#feef99','#33a4ee','#ff9fb4','#ff832f'][z];g.fillRect(x-1,y-h,3,2)
     g.fillStyle='#fff4cd';g.fillRect(x,y-h,1,1)
   }
 }
 return {canvas,water}
}
