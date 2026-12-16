import {D,angle,Y,clamp} from './world.js'
import {sun,tints,columns,ranges} from './watch.js'
const {sin,cos,round,floor,PI}=Math
const tau=PI*2
const dyes=[
 ['#241425','#55254c','#a53272','#f4598a','#ffab93','#ffebbc'],
 ['#0c1a34','#314373','#4075aa','#45cfce','#adf6cd','#fffbd7'],
 ['#1e1230','#382150','#6a3894','#ae50df','#ff8459','#fff6a0']
]
function rect(g,x,y,w,h,c){
 g.fillStyle=c;g.fillRect(round(x),round(y),w,h)
}
// Each wing folds toward the thorax with a slight delay between
// the long leading edge and the smaller hindwing.
export function drawMoth(g,m,x,y,t,glow){
 const k=m.morph,big=k===2,r=big?1.43:k===1?.83:1
 const c=dyes[k],frame=t*(big?14:k?24:19)+m.id*2.1
 const flap=sin(frame),tilt=cos(m.face)
 const high=big&&m.cool<.91
 y+=round(sin(t*4.8+m.id)*2)-13
 glow(g,x,y,high?38:24,big?'182,57,255':k?'78,231,255':'255,75,131',.3)
 if(high){
   g.strokeStyle='#ff6e69';g.lineWidth=1.5
   g.beginPath();g.arc(x,y,11+19*m.cool,0,tau);g.stroke()
   for(let i=0;i<7;i++){
     const a=angle(m,sun)+i*tau/7
     rect(g,x+cos(a)*28,y+sin(a)*16,3,3,'#ffe07c')
   }
 }
 g.save();g.translate(x,y)
 if(tilt<0)g.scale(-1,1)
 const ink=c[0]
 for(const side of [-1,1]){
   const fold=(.77+.2*flap)*r*(side===1?1-.2*Math.abs(tilt):1)
   for(let j=0;j<17*fold;j++){
     const d=j/fold
     const crest=round((-7-d*.4+Math.max(0,d-14)*1.77+Math.max(0,d-9)*flap+3*flap)*r)
     const v=round((3-d*.12-Math.max(0,d-11)*1.46+flap*.46*d)*r)
     const u=side*(j+2)
     const height=Math.max(3,v-crest)
     if(d<11){
       const h=round((11-.46*d+flap*.26*d+2*cos(d*1.15))*r)
       rect(g,u,0,1,h,ink)
       if(d<10)rect(g,u,1,1,h-3,c[d>8?3:2])
       if(d>2&&d<7)rect(g,u,3,1,round((5-Math.abs(5-d))*r),c[d>3&&d<6?1:4])
     }
     rect(g,u,crest,1,height+1,ink)
     if(d<15.9){
       rect(g,u,crest+1,1,height-2,c[1])
       rect(g,u,crest+2,1,Math.max(1,height-5),c[d>13?2:3])
       if(d<13.6)rect(g,u,crest+1,1,2,c[4])
       if(d>5&&d<14){
         const a=(d-9.5)/4.5,b=round((1-a*a)*height*.54)
         rect(g,u,crest+floor(height*.54-b/2),1,b,c[0])
         if(b>4)rect(g,u,crest+floor(height*.54-b/2)+1,1,b-3,c[5])
         if(b>6)rect(g,u,crest+floor(height*.54),1,2,c[2])
       }
     }
   }
   // Bronze feelers and split tail
   for(let j=0;j<6;j++){
     rect(g,2*side+side*j,-5-j*.84,1,2,ink)
     rect(g,side*(3+j*.6),6+j*r,2,2,c[1])
   }
   rect(g,7*side,-10,2,2,c[5])
 }
 const h=round(6*r)
 rect(g,-3,-h,7,h+6,ink);rect(g,-2,3,5,h,ink)
 for(let j=0;j<h;j++)rect(g,-1,1+j,3,1,c[j%3?4:1])
 rect(g,-3,-5,7,6,c[2]);rect(g,-2,-5,5,4,c[4])
 rect(g,-1,-4,3,4,c[5])
 rect(g,-2,-1,5,3,ink);rect(g,-1,0,1,1,c[5]);rect(g,2,0,1,1,c[5])
 if(m.flash)rect(g,-2,-5,5,7,'#ffffff')
 g.restore()
}

export function drawWatch(g,s,L,T,team,items,glow,oval,mark){
 const w=s.watch,t=s.t
 if(!w||Math.abs(L+g.canvas.width/2-sun.x)>g.canvas.width/2+380||Math.abs(T+g.canvas.height/2-sun.y*Y)>g.canvas.height/2+233)return
 const x=round(sun.x-L),y=round(sun.y*Y-T)
 g.fillStyle='rgba(13,9,46,.35)'
 g.fillRect(0,0,g.canvas.width,g.canvas.height)
 for(let r of [28,46,51,124]){
   oval(g,x,y,r,'#1b193896',Y,3)
   oval(g,x,y,r,'#eac47482',Y,1)
 }
 for(let i=0;i<72;i++){
   const a=i*PI/36+t*.027,d=124
   const u=x+cos(a)*d,v=y+sin(a)*d*Y
   rect(g,u,v,i%6?1:3,i%6?2:4,'#fdfaab')
 }
 for(const c of columns){
   const u=round(c.x-L),v=round(c.y*Y-T),a=angle(c,sun)
   const i=c.i,n=w.slots[i]
   for(let j=27;j<D(c,sun)-40;j+=6){
     const d=j+(t*19)%6
     rect(g,u+cos(a)*d,v+sin(a)*Y*d,2,2,tints[n])
   }
   if(team.some(b=>!b.boat&&D(c,b)<42)&&n)oval(g,u,v,ranges[n],tints[n]+'a6',Y,1.4)
   oval(g,u,v,21,'#201e36')
   oval(g,u,v,21,tints[n],Y,1.5)
   oval(g,u,v,16,'#4b3f47')
   oval(g,u,v,11,'#211934')
   if(n)items.push({...c,kind:'prism',size:33})
   else if(!w.live)mark(g,u,v-9,t,'#ffe277')
   const shot=w.guns[i],d=t-shot.at
   if(n&&d<.18)for(const [tx,ty] of shot.to){
     g.beginPath()
     g.moveTo(u,v-19);g.lineTo(tx-L,ty*Y-T-15)
     g.lineWidth=5;g.strokeStyle=tints[n]+'80';g.stroke()
     g.lineWidth=d<.08?2:1;g.strokeStyle=d<.05?'#fff9cf':tints[n];g.stroke()
   }
 }
 items.push({...sun,kind:'heart',size:44})
 if(!w.live)return
 for(const m of s.mobs)if(m.kind==='moth'&&m.link!=null&&m.state!=='stun'){
   const block=m.link===true?null:s.players[m.link]
   const tx=block?block.x-L:x,ty=block?block.y*Y-T-12:y-26
   const mx=m.x-L,my=m.y*Y-T-14
   g.beginPath();g.moveTo(mx,my);g.lineTo(tx,ty)
   g.lineWidth=6;g.strokeStyle=block?'#74f5f063':'#c42b717e';g.stroke()
   g.lineWidth=1.75;g.strokeStyle=block?'#b2fffb':'#fc81b3';g.stroke()
   for(let i=0;i<7;i++){
     const k=(t*.75+i/7)%1
     rect(g,tx+(mx-tx)*k,ty+(my-ty)*k,2,2,block?'#ffffff':'#ffe6a8')
   }
   if(block)oval(g,round(tx),round(ty),14,'#71e9d8',1,1.75)
 }
 for(const entry of w.swarm){
   const d=entry.at-t
   if(d>1.59)break
   const u=round(entry.x-L),v=round(entry.y*Y-T)
   oval(g,u,v,11+14*d,'#fe9876',Y,1.5)
   const dir=angle(entry,sun)
   for(let j=0;j<3;j++){
     const l=j*8+18
     rect(g,u+l*cos(dir),v+l*sin(dir)*Y,3,2,'#ffe689')
   }
 }
}
export function drawPrism(g,s,p,x,y,glow,oval,mark){
 const w=s.watch,core=p.kind==='heart',t=s.t
 const n=core?0:w.slots[p.i],col=core?'#ffcf71':tints[n]
 oval(g,x,y,core?20:11,'#1f1830')
 for(let j=0;j<7;j++){
   const width=(core?15:9)-j
   rect(g,x-width,y-j*2,width*2,2,['#483448','#fcd770','#bd784c','#483348','#543f54','#ffdb74','#472932'][j])
 }
 const a=core?t:t+p.i,cy=y-(core?26:20)+round(sin(a*3)*2)
 const r=core?14:9
 for(let i=-r;i<=r;i++){
   const width=round((r-Math.abs(i))*.7)
   rect(g,x-width-2,cy+i,2*width+5,1,'#201934')
   rect(g,x-width,cy+i,width*2+1,1,col)
   rect(g,x-width,cy+i,Math.ceil(width*.8),1,'#ffffe2')
 }
 glow(g,x,cy,core?46:29,core?'255,206,98':n===1?'255,105,41':n===2?'73,238,255':'217,100,255',.56)
 if(core&&!w.live)mark(g,x,y-48,t,'#fffac1')
 if(!core)for(let j=0;j<n;j++)rect(g,x-(n-1)*3+j*6-1,y-4,3,3,col)
}
