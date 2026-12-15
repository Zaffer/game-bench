import {TILE,tones,worldPoint,tilePoint,below,grid,key} from './depths.js'
import {Z,random} from './geography.js'
export function stone(g,x,y,size){
 let region=below(x+size/2)||1
 region=Math.max(1,Math.min(4,region))
 let C=tones[region],tiles=grid[region].tiles
 function box(k,u,v,w,h){g.fillStyle=k;g.fillRect(u,v,w,h)}
 let rand=random(x*3+y*4),n=k=>Math.floor(rand()*k)
 box(C[0],0,0,size,size)
 for(let i=0;i<280;i++){
 let u=n(size),v=n(size);box(i%5?'#172135':'#1b3441',u,v,n(16),1)
 }
 let [a,b]=tilePoint(region,x+size/2,(y+size/2)/Z)
 let d=TILE,h=Math.round(TILE*Z)
 for(let sum=a+b-17;sum<a+b+17;sum++)for(let u=a-13;u<=a+13;u++){
 let v=sum-u
 if(!tiles.has(key(u,v)))continue
 let p=worldPoint(region,u,v),X=Math.round(p.x-x),Y=Math.round(p.y*Z-y)
 if(X<-29||X>size+29||Y<-80||Y>size+20)continue
 let rnd=random(31*u+539*v),r=k=>Math.floor(rnd()*k)
 for(let side of [-1,1]){
 if(tiles.has(key(u+(side==1?1:0),v+(side==-1?1:0))))continue
 for(let j=0;j<d;j++){
 let q=Y+Math.round((1-j/d)*h)
 box(C[0],X+j*side,q,1,46)
 for(let k=0;k<5;k++){
 let z=1+Number(side==-1&&k<3)
 box(C[z],X+j*side,q+1+k*8,1,7)
 if((j+7*k)%15==1)box(C[0],X+j*side,q+k*8,1,8)
 }
 box(C[5],X+j*side,q+2,1,2)
 if(j%9==0)box(C[3],X+j*side,q+4,1,6)
 }
 }
 let z=2+r(2)
 let trim=(u+100)%25==8||(u+100)%25==17||(v+100)%25==8||(v+100)%25==17
 for(let j=-h;j<=h;j++){
 let l=Math.round((1-Math.abs(j)/(h+1))*d)
 box(C[0],X-l-1,Y+j,l*2+3,1)
 if(l>1)box(C[trim?4:z],X-l+1,Y+j,l*2-1,1)
 if(j<0)box(C[trim?6:z+1],X-l,Y+j,2,1)
 if(trim&&l>6)box(C[2],X-l+5,Y+j,l*2-9,1)
 }
 for(let j=0;j<10;j++){
 let k=r(17)-8,l=r(15)-8
 box(C[r(3)+2],X+k+l,Y+Math.round((k-l)*.6),r(4)+1,1)
 }
 }
}
