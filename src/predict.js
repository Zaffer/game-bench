// Replay controls only against the controlled avatar. Hits, projectiles, healing,
// inventory and progression always arrive from the shared host simulation.
import {one,move,attackAim,beginSwing} from './game.js'
import {dist,len} from './world.js'
function motion(p,i,dt,g,live=false){
 if(p.hp<=0)return
 let x=i.x||0,y=i.y||0,speed=Math.min(1,len(x,y)),v=one(x,y)
 for(let k of ['roll','dash','swing','cd','chain','buffer','pulse'])p[k]=Math.max(0,(p[k]||0)-dt)
 p.mp=Math.min(100,p.mp+dt*(g.s.food>0?23:14))
 let aim=attackAim(p,i,g.foes,speed,v)
 if(!p.swing&&len(aim.x,aim.y)>.1)p.aim=aim
 if(i.roll)p.buffer=.15
 if(!p.roll&&p.buffer){
 p.buffer=0;p.dash=.155;p.roll=g.s.relics[3]?.61:.87
 p.dashV=speed?v:p.aim;p.swing=0
 if(live)g.sound('roll')
 }
 let d=dt*(p.swing>0?101:151)*speed
 if(!p.dash)p.run=speed?p.run+d*.095:0
 let n=Math.max(1,Math.ceil(dt*90))
 for(let j=0;j<n;j++){
 if(p.dash>0)move(p,p.dashV.x*455*dt/n,p.dashV.y*455*dt/n)
 else move(p,v.x*d/n,v.y*d/n)
 }
 if(beginSwing(p,i,aim,g.s,dt)&&live)g.sound(p.weapon?'bow':p.combo==2?'heavy':'cut')
 if(p.localPulse)p.localPulse+=dt
 if(p.localPulse>.19)p.localPulse=0
 if(i.pulse&&!p.pulse){
 p.pulse=g.s.skills.includes(2)?4:6;p.mp=100;p.localPulse=dt
 if(live)g.sound('pulse')
 }
 if(Math.abs(p.aim.x)>.1)p.face=Math.sign(p.aim.x)
}
export function prediction(){
 let history=[]
 return {
 clear(){history=[]},
 receive(next,ack,previous,g){
 const now=performance.now()
 history=history.filter(i=>i.seq>ack&&now-i.at<240)
 if(!previous||dist(previous,next)>90||next.hp<=0){history=[];return}
 for(let a of history)motion(next,a.i,a.dt,g)
 const d=dist(next,previous)
 if(d>0&&d<22){
 const k=next.run||d>6?.38:.66
 next.x+=k*(previous.x-next.x);next.y+=k*(previous.y-next.y)
 }
 },
 frame(p,i,dt,seq,g){
 const j={x:i.x,y:i.y,aim:i.aim,roll:i.roll,atk:i.atk,bow:i.bow,pulse:i.pulse}
 history.push({seq,i:j,dt,at:performance.now()})
 if(history.length>36)history.shift()
 motion(p,j,dt,g,true)
 }
 }
}
