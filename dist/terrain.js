import {chunk,size} from './raster.js'
import {Y,shaft,clamp} from './world.js'

// A frame can always fall back to synchronous software rasterization.
// Normally the worker has already painted the next strip, the next tide
// at a nearby bell, and the view at the other end of the cave stair.
const cache=new Map(),flight=new Set()
const capacity=152
let worker
function keep(key,entry){
 if(cache.has(key)){entry.canvas.close?.();return}
 while(cache.size>=capacity){
   const oldest=cache.keys().next().value
   cache.get(oldest).canvas.close?.()
   cache.delete(oldest)
 }
 cache.set(key,entry)
}
function stop(){
 worker?.terminate();worker=null;flight.clear()
}
if(typeof Worker==='function'&&typeof OffscreenCanvas==='function'){
 try{
   worker=new Worker('./tiles.js',{type:'module',name:'brinewake:terrain'})
   worker.onerror=stop
   worker.onmessage=({data})=>{
     if(!data){stop();return}
     const {key,canvas,water}=data
     flight.delete(key)
     keep(key,{canvas,water})
   }
 }catch{stop()}
}
// Underground and southern chunks have identical terrain at every tide.
function address(i,j,tide){
 if(j>=1||j<-7||Math.abs(i)>7)tide=0
 return (tide*256+j)*256+i
}
function request(i,j,tide){
 const key=address(i,j,tide)
 if(cache.has(key)||flight.has(key)||flight.size>=96)return
 flight.add(key);worker.postMessage({key,i,j,tide})
}
function prepare(x,y,w,h,tide,margin){
 const minX=Math.floor((x-w/2)/size),maxX=Math.floor((x+w/2)/size)
 const minY=Math.floor((y-h/2)/size),maxY=Math.floor((y+h/2)/size)
 for(let k=0;k<=margin;k++){
   for(let j=minY-k;j<=maxY+k;j++)for(let i=minX-k;i<=maxX+k;i++){
     if(!k||i===minX-k||i===maxX+k||j===minY-k||j===maxY+k)request(i,j,tide)
   }
 }
}
export function prime(tide,zoom){
 if(!worker)return
 const aspect=innerWidth/innerHeight,h=clamp(570/aspect,304,510)/zoom
 prepare(0,7,Math.max(292,h*aspect),Math.max(h,292/aspect),tide,1)
}
export function forecast(s,a,w,h){
 if(!worker)return
 const tide=s.p.tide
 if(Math.abs(Math.abs(a.x)-855)<330&&Math.abs(a.y+795)<360&&tide<2&&!(a.x<0?s.p.west:s.p.east)){
   prepare(a.x,a.y*Y-8,w,h,tide+1,1)
   prepare(0,7,w,h,tide+1,0)
 }
 if(Math.abs(a.x-shaft.x)<370&&Math.abs(a.y-shaft.y)<350)prepare(0,-3230*Y-8,w,h,tide,1)
 if(Math.abs(a.x)<300&&Math.abs(a.y+3150)<300)prepare(shaft.x,(shaft.y+46)*Y-8,w,h,tide,1)
 prepare(0,7,w,h,tide,0)
}
export function terrain(g,left,top,w,h,t,tide,dawn=false){
 if(worker)prepare(left+w/2,top+h/2,w,h,tide,1)
 for(let j=Math.floor(top/size);j*size<top+h;j++)for(let i=Math.floor(left/size);i*size<left+w;i++){
   const key=address(i,j,tide)
   const tile=cache.get(key)
   if(!tile)keep(key,chunk(i,j,tide))
   else if(!tile.used||t-tile.used>1){
     cache.delete(key);cache.set(key,tile);tile.used=t
   }
   const {canvas,water}=cache.get(key)
   const x=i*size-left,y=j*size-top
   const light=dawn&&j>=-5&&j<=1
   const chop=Math.sin(t*.71+j)*29
   g.drawImage(canvas,x,y)
   for(let k=0;k<water.length;k+=3){
    const a=Math.sin(t*2.4+k*4+j)
    if(a<.28)continue
    const gleam=light&&a>.81&&Math.abs(water[k]+i*size-(water[k+1]+j*size)*.54+chop+142)<40+Math.sin(k*45+t)*71
    g.fillStyle=gleam?a>.986?'#fffbaad1':'#ffe99984':water[k+2]?'#b1fff3ab':a>.97?'#90eee9ac':'#6dbbc84a'
    g.fillRect(x+water[k]+Math.floor(a*3),y+water[k+1],Math.floor(2+a*4),1)
   }
 }
}
