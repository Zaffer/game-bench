// Room graph and isometric paving grid for the drowned city.
export const depths=['','The Brassworks','Orin’s Crossing','The Root Archive','The Drowned Nave']
export const origin=i=>10000+6100*i
export const below=x=>x<10000?0:Math.round((x-10000)/6100)
export const TILE=22,PITCH=25
export const tones=[
 null,
 ['#160f1d','#35202c','#502d33','#693842','#894646','#b66b4b','#ed965d','#ffcc75'],
 ['#071a2b','#122d44','#1c4057','#22546a','#347184','#57939a','#71baba','#81fcf4'],
 ['#1a102c','#2d2144','#413259','#57406e','#76547f','#a17197','#c998b5','#ffbcef'],
 ['#0d1727','#1d283a','#303d51','#3b5265','#536970','#7c8e89','#b6ab87','#ffd691']
]
const plans=[
 null,
 ['01598cd', '51267bfea','045','123','9a','67','a6','89','45','9d','ae','cd'],
 ['04512673','598cd','9abfe','ab7','de','26','48','89','56','bf','cd'],
 ['012673','04598cd','9aefb7','12','56','89','ae','ba','cd','bf','26','de'],
 ['04512673','48cd9abfe','89','56a','de','9d','bf','7b','ae','26','15']
]
export const chambers=[
 null,[3,8,15,13,10],[12,3,14,15,6],[3,13,15,7,5],[3,12,14,11,9]
]
export const grid=[null]
export const worldPoint=(i,u,v)=>({x:origin(i)+(u-v)*TILE,y:(u+v-3*PITCH)*TILE})
export function tilePoint(i,x,y){
 let a=(x-origin(i))/TILE,b=y/TILE+3*PITCH
 return [Math.round((b+a)/2),Math.round((b-a)/2)]
}
export const room=(i,n)=>worldPoint(i,n%4*PITCH,Math.floor(n/4)*PITCH)
export const key=(u,v)=>(u+70)*256+v+70
export function floor(i,x,y){let [u,v]=tilePoint(i,x,y);return grid[i].tiles.has(key(u,v))}
export function roomAt(i,{x,y}){
 let [u,v]=tilePoint(i,x,y)
 return Math.max(0,Math.min(3,Math.round(u/PITCH)))+Math.max(0,Math.min(3,Math.round(v/PITCH)))*4
}
for(let i=1;i<=4;i++){
 const tiles=new Set(),edges=[],links=Array.from({length:16},()=>[])
 const pave=(u,v,w)=>{for(let x=u-w;x<=u+w;x++)for(let y=v-w;y<=v+w;y++)tiles.add(key(x,y))}
 for(let n=0;n<16;n++)pave(n%4*PITCH,Math.floor(n/4)*PITCH,8)
 for(let chain of plans[i]){
 for(let j=1;j<chain.length;j++){
 const from=parseInt(chain[j-1],16),to=parseInt(chain[j],16)
 if(links[from].includes(to))continue
 if(Math.abs(from%4-to%4)+Math.abs((from>>2)-(to>>2))!=1)throw Error('Room link '+from+' to '+to)
 links[from].push(to);links[to].push(from);edges.push([from,to])
 let u=(from%4)*PITCH,v=Math.floor(from/4)*PITCH
 for(let k=0;k<PITCH;k++)pave(u+k*(to%4-from%4),v+k*((to>>2)-(from>>2)),2)
 }
 }
 grid.push({tiles,edges,links})
}
export function nextRoom(i,start,end){
 let paths=[[start]],visited=new Set([start])
 while(paths.length){
 let a=paths.shift(),n=a.at(-1)
 if(n==end)return a[1]??end
 for(let k of grid[i].links[n])if(!visited.has(k)){visited.add(k);paths.push([...a,k])}
 }
 return end
}
export function hint(i,p,objective){
 if(!i||!objective)return objective
 const from=roomAt(i,p),to=roomAt(i,objective)
 if(from==to)return objective
 return room(i,nextRoom(i,from,to))
}
// Draw in the caller's world transform for both map scales.
export function chart(c,i,s,scale){
 let color=tones[i]
 for(let [a,b] of grid[i].edges){
 let A=room(i,a),B=room(i,b)
 c.lineWidth=98*scale;c.strokeStyle=color[4];c.beginPath();c.moveTo(A.x*scale,A.y*scale);c.lineTo(B.x*scale,B.y*scale);c.stroke()
 }
 for(let n=0;n<16;n++){
 let {x,y}=room(i,n),k=chambers[i].indexOf(n)
 c.save();c.translate(x*scale,y*scale);c.scale(scale,scale);c.rotate(Math.PI/4)
 c.fillStyle=color[3];c.fillRect(-196,-196,392,392)
 c.lineWidth=13;c.strokeStyle=color[5];c.strokeRect(-196,-196,392,392)
 if(k>=0||n==0){
 c.fillStyle=n===0?'#faf2c5':k==4?'#84adff':k==3?'#ff9469':(s.locks[i]&(1<<k))?'#6ac39b':'#fed866'
 c.fillRect(-69,-69,138,138)
 }
 c.restore()
 }
}
