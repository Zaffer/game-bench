import {D,angle,clamp,lio} from './world.js'
const {sin,cos,round}=Math
const walks={
 baker:[[-98,6,3],[-34,18,1],[-66,74,6],[-110,36,1]],
 sailor:[[18,161,5],[13,170,1],[37,103,3],[56,62,1],[36,123,2],[9,183,2]]
}
// A schedule shared by all cameras and peers, including late arrivals.
export function resident(kind,t){
 const route=walks[kind],speed=24
 const legs=route.map(([x,y,pause],i)=>{
   const [u,v]=route[(i+1)%route.length]
   return {x,y,pause,dx:u-x,dy:v-y,duration:Math.hypot(u-x,v-y)/speed}
 })
 t%=legs.reduce((n,l)=>n+l.pause+l.duration,0)
 for(let leg of legs){
   const {x,y,dx,dy,pause,duration}=leg
   if(t<pause+duration){
     const u=clamp((t-pause)/duration,0,1)
     return {x:x+u*dx,y:y+u*dy,face:u?Math.atan2(dy,dx):1.4+sin(t*1.3)*.6,move:u?1:0,kind}
   }
   t-=pause+duration
 }
}
export function homecoming(s,a,items){
 if(!s.p.won||D(a,lio)>1250)return
 items.push({...lio,kind:'lio',face:D(a,lio)<82?angle(lio,a):1.89})
 for(const k of ['baker','sailor'])items.push(resident(k,s.t))
}
// Lanterns lift from the landing into a breeze. Reflections stay in
// the water and break up as the paper lights clear the jetty.
export function lanterns(g,s,view,sprite,glow){
 const age=s.t-s.ceremony
 if(!(age>=0&&age<29)||Math.abs(view.cx)>650||Math.abs(view.cy-100)>480)return
 const opacity=clamp(Math.min(age*.65,(29-age)*.35),0,1)
 g.fillStyle='rgba(13,12,62,'+opacity*.42+')'
 g.fillRect(0,0,g.canvas.width,g.canvas.height)
 for(let i=50;i>=0;i--){
   let t=age-(i?1.7+i*.3:0)
   if(t<0||t>12)continue
   const center=round((i?sin(7.41*i)*200:22)-view.left)
   const start=round((i?157+cos(i)*24:123)-view.top)
   const x=round(center+t*(3+sin(i)*3)+t*.62*sin(t+i))
   const y=round(start-t*(8+4*sin(i*7))-.97*t*t)
   const size=i?13+(i%5)*2:26
   g.globalAlpha=opacity*clamp(Math.min(t*2,(12-t)*.7),0,1)
   sprite(g,47,x,y,size)
   const intensity=.39+.10*sin(i+t*7)
   glow(g,x,y-size*.42,size*1.7,'255,136,42',intensity)
   if(t<8){
     g.fillStyle='rgba(255,182,74,'+(8-t)*.064+')'
     const base=round(219-view.top+t*4)
     for(let j=0;j<9;j++){
       const dx=round(sin(j+t*6)*4)
       g.fillRect(x-5+dx,base+j*3,round(6+cos(t+j)*4),1)
     }
   }
 }
 g.globalAlpha=1
}

// Brass-banded stools, green baize, ivory cards and the painted sign.
export function cardSpot(g,x,y,t,near){
 function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function top(x,y,w,h,c){
   for(let i=0;i<h;i++){
     const r=round(w*Math.sqrt(1-((2*i+1)/h-1)**2))
     box(x-r,y+i,2*r,1,c)
   }
 }
 g.save();g.translate(round(x),round(y))
 top(0,-6,29,16,'#18132875')
 for(let j of [-1,1]){
   box(j*22-5,-2,10,9,'#271625')
   for(let k=0;k<3;k++)box(j*22-4+k*3,-1,2,6,k===1?'#834638':'#673131')
   top(j*22,-5,7,8,'#241323')
   top(j*22,-5,6,6,'#ce7a43')
   top(j*22,-6,6,6,'#67312f')
   top(j*22,-6,5,5,'#a25437')
   box(j*22-3,-5,6,1,'#db9758')
 }
 box(-11,-11,22,12,'#261724')
 for(let i=-10;i<=8;i+=3){
   let h=round(3-i*i*.034)
   box(i,-6,3,9+h,'#2b1824')
   box(i,-6,2,7+h,i<-4?'#9b4936':'#74312f')
   box(i,-4+h,2,1,'#d37d44')
 }
 for(let i of [5,3,1,0])top(0,-23+i,20,21,['#573130','#edb354','#ae4c2a','#5b2e21','#4a2332','#251322'][i])
 top(0,-22,18,18,'#163437')
 top(0,-21,17,16,'#216454')
 top(0,-20,15,14,'#448559')
 top(0,-19,14,12,'#267965')
 for(let i=-1;i<=1;i++){
   g.save()
   g.translate(i*5,-13+Math.abs(i));g.rotate(.32*i)
   box(-4,-4,8,11,'#26172b')
   box(-3,-4,6,9,'#db9249')
   box(-3,-4,6,7,'#ffeaaa')
   box(-1,-3,2,5,i?'#cd3e31':'#295379')
   box(-2,-2,4,3,i?'#cd3e31':'#295379')
   box(-1,-2,1,1,'#ffeba5')
   g.restore()
 }
 for(let [x,y] of [[9,-13],[12,-14],[11,-16],[-11,-12],[-13,-10],[-12,-12]]){
   box(x,y,4,3,'#66312c');box(x,y,3,2,'#ed9536');box(x,y,3,1,'#ffdc72')
 }
 for(let i of [-1,1]){
   box(i*14-2,-9,5,2,'#52272e')
   box(i*14-1,-9,3,2,'#f8ce6b')
 }
 if(near){
   const dy=round(1.5*sin(t*3))
   g.translate(0,dy-35)
   box(-6,-7,12,16,'#341635')
   box(-5,-6,10,14,'#ffc96f')
   box(-4,-5,8,12,'#164445')
   for(let i=-3;i<=3;i++)box(Math.abs(i)-3,1+i,7-2*Math.abs(i),'#ffdb61')
   box(-1,-1,2,2,'#fff8c6')
   box(-11,1,3,1,'#fff4b2');box(-10,0,1,3,'#fff4b2')
   box(8,-5,3,1,'#fff4b2');box(9,-6,1,3,'#fff4b2')
 }
 g.restore()
}
