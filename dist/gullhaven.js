import {D,angle,clamp,lio} from './world.js'
const {sin,cos,round}=Math
const walks={
 baker:[[-98,6,3],[-34,18,1],[-66,74,6],[-110,36,1]],
 sailor:[[18,161,5],[13,170,1],[50,94,3],[89,60,1],[48,152,2],[9,183,2]]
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
 items.push({x:81,y:350,kind:'skiff',face:3})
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
