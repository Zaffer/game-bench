import {paint,size} from './tiles.js'
// Prepaint a margin around the visible area without competing with input or simulation.
// A teleport or unavailable worker takes the synchronous path for the first frame.
const tiles=new Map(),pending=new Set()
let worker=null,last=''
function put(id,tile){
 if(tiles.has(id)){tile.close?.();return}
 tiles.set(id,tile)
 if(tiles.size>54){
 const old=tiles.keys().next().value
 tiles.get(old).close?.()
 tiles.delete(old)
 }
}
try{
 worker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module',name:'emberwake-vale:terrain'})
 worker.onmessage=({data:{id,bitmap}})=>{pending.delete(id);put(id,bitmap)}
 worker.onerror=()=>{worker?.terminate();worker=null;pending.clear()}
}catch{}
export function drawGround(ctx,x,y,w,h){
 const l=Math.floor(x/size),r=Math.floor((x+w)/size),t=Math.floor(y/size),b=Math.floor((y+h)/size)
 for(let i=l;i<=r;i++)for(let j=t;j<=b;j++){
 const id=i*200+j
 if(!tiles.has(id))put(id,paint(i,j))
 const tile=tiles.get(id)
 tiles.delete(id);tiles.set(id,tile)
 ctx.drawImage(tile,i*size-x,j*size-y)
 }
 if(!worker)return
 let view=[l,r,t,b].join()
 if(view==last)return
 last=view
 for(let i=l-1;i<=r+1;i++)for(let j=t-1;j<=b+1;j++){
 let id=i*200+j
 if(tiles.has(id)||pending.has(id))continue
 pending.add(id);worker.postMessage([i,j])
 }
}
