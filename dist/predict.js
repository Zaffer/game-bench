// Guests draw their movement immediately, then reconcile buffered inputs against host frames.
import {one,move} from './game.js'
import {dist,len} from './world.js'
const runSpeed=151
function motion(p,i,dt){
 if(p.hp<=0)return
 let x=i.x||0,y=i.y||0,speed=Math.min(1,len(x,y)),v=one(x,y)
 if(!p.roll&&i.roll){p.dash=.155;p.roll=.87;p.dashV=speed?v:p.aim}
 p.roll=Math.max(0,p.roll-dt)
 p.dash=Math.max(0,p.dash-dt)
 let d=dt*(p.swing>0?101:runSpeed)*speed
 if(speed){p.run+=d*.095;if(!p.swing){p.aim=i.aim||v;if(Math.abs(p.aim.x)>.1)p.face=Math.sign(p.aim.x)}}
 else p.run=0
 let n=Math.max(1,Math.ceil(dt*90))
 for(let j=0;j<n;j++){
 if(p.dash>0)move(p,p.dashV.x*455*dt/n,p.dashV.y*455*dt/n)
 else move(p,v.x*d/n,v.y*d/n)
 }
}
export function prediction(){
 let history=[],ack=0,time=0
 return {
 clear(){history=[];ack=time=0},
 receive(next,seq,previous){
 ack=seq
 let now=performance.now()
 history=history.filter(i=>i.seq>ack&&now-i.at<180)
 if(!previous||dist(previous,next)>90||next.hp<=0){history=[];return}
 for(let a of history)motion(next,a.i,a.dt)
 let d=dist(next,previous)
 if(d>0&&d<22){
 let k=next.run||d>6?.38:.66
 next.x+=k*(previous.x-next.x);next.y+=k*(previous.y-next.y)
 }
 },
 frame(p,i,dt,seq){
 time=performance.now()
 let j={x:i.x,y:i.y,aim:i.aim,roll:i.roll}
 history.push({seq,i:j,dt,at:time})
 if(history.length>36)history.shift()
 motion(p,j,dt)
 }
 }
}
