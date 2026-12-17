// The Lantern Cup uses ordinary sailboat physics. A close pass counts
// as soon as the boat hits the inner light. A wide pass counts as the
// boat turns out of the ring, so a skipper can cut the corner instead.
import {D,angle,below} from './world.js'
import {sail} from './sail.js'
import {unsafe} from './works.js'

export const track=[
 [0,1400],[-516,1500],[-584,779],[-1300,835],[-1624,1315],
 [-2050,2024],[-1465,2460],[-813,2165],[-565,3055],[-378,3712],
 [414,3710],[781,3195],[564,2440],[1230,2220],[1830,2507],
 [2064,1510],[1533,1034],[758,1425],[0,730]
].map(([x,y],i)=>({x,y,no:i+1}))
export const finish=track.at(-1),ring=98,core=40
export const raceCommands=['cup0','cup1','cupJoin','cupWithdraw','cupStart']
export const racing=a=>a?.lap!=null
export const startLine=(cup,id)=>cup?.phase==='line'&&cup.lead===id
export const raceGoal=a=>track[a.lap]||finish
export const timeText=t=>Math.max(0,t).toFixed(2)+'s'
export const places=['1st','2nd','3rd','4th','5th']
export function raceTask(s,a){
 const c=s.cup
 if(!c)return ''
 if(c.phase==='line')return c.lead===a.id?'Signal when ready · '+c.ids.length+' aboard':'Waiting for P'+(c.lead+1)+' to start'
 if(c.t<0)return 'Ready  ·  '+Math.min(3,Math.ceil(-c.t))
 if(a.place){
   const other=spectator(s,a)
   return places[a.place-1]+'  ·  '+timeText(a.finish)+(other?'  ·  Watching P'+(other.id+1):'')
 }
 return places[standing(s,a)]+'  ·  '+(a.lap+1)+' / '+track.length+'  ·  '+c.t.toFixed(1)+'s'
}
export function spectator(s,a){
 if(!a.place||!s.cup||s.cup.t-a.finish<1.7)return
 return s.players.find(b=>racing(b)&&!b.place)
}
export function standing(s,a){
 let n=0
 for(const id of [...s.cup.ids,4]){
   const b=id===4?s.cup.lio:s.players[id]
   if(b&&b!==a&&(b.lap>a.lap||b.lap===a.lap&&D(b,raceGoal(b))<D(a,raceGoal(a))))n++
 }
 return n
}
function sound(s,type,a,extra){
 s.events.push({type,x:a.x,y:a.y,player:a.id,...extra})
}
function lineUp(a,lane){
 Object.assign(a,{boat:true,x:lane*54,y:finish.y,zone:0,move:0,face:Math.PI*.5,heading:Math.PI*.5,
   lap:0,cores:0,closest:null,boost:0,breeze:0,inv:1,dash:0,landing:null,roll:0,swing:0,chain:0,repel:0,
   cast:0,delay:0,fish:null,vx:0,vy:0,course:null})
}
function free(a){
 delete a.lap;delete a.cores;delete a.place;delete a.finish;delete a.closest;delete a.breeze
 a.boost=a.roll=a.move=a.vx=a.vy=0
}
export function withdraw(s,a){
 const c=s.cup
 if(!c||!racing(a))return
 free(a)
 c.ids=c.ids.filter(id=>id!==a.id)
 if(!c.ids.length){s.cup=null;return}
 if(c.lead===a.id)c.lead=c.ids[0]
 if(c.phase==='line')lineFleet(s)
}
function lineFleet(s){
 const c=s.cup
 for(const [i,id] of [...c.ids,4].entries()){
   lineUp(id===4?c.lio:s.players[id],i-c.ids.length*.5)
 }
}
export function enterCup(s,a,cmd){
 if(!s.p.won||a.down)return
 const c=s.cup
 if(cmd==='cupWithdraw'){withdraw(s,a);return}
 if(cmd==='cupStart'){
   if(!startLine(c,a.id))return
   c.phase='run';c.t=-3.2
   sound(s,'buoy',a)
   return
 }
 if(c&&c.phase!=='line'||racing(a))return
 if(unsafe(s,a)||below(a)){
   sound(s,'message',a,{text:'Reach a safe stretch of coast before racing.'})
   return
 }
 if(c&&cmd!=='cupJoin'||!c&&cmd!=='cup0'&&cmd!=='cup1')return
 if(!c){
   s.cup={phase:'line',lead:a.id,t:0,hard:cmd==='cup1',lio:{id:4,kind:'cutter',walk:0},ids:[],results:[]}
   sound(s,'invitation',a)
 }
 s.cup.ids.push(a.id)
 lineFleet(s)
 sound(s,'castoff',a)
}
// Lio reads the current leg, looks ahead to the next turn and counters
// lateral slip. On the Sunday course she tends to go wide and rests the
// sail between long legs. Neither pace depends on the players' positions.
export function pilot(c,a){
 const h=raceGoal(a),next=track[a.lap+1]||h,d=D(a,h)
 const turn=angle(h,next),cut=Math.min(1,150/d)*(c.hard?44:65)
 const x=h.x+Math.cos(turn)*cut,y=h.y+Math.sin(turn)*cut
 const dir=Math.atan2(y-a.y-a.vy*.075,x-a.x-a.vx*.075)
 const k=c.hard?1:c.t<.47?0:.83
 const dash=!a.roll&&d>(c.hard?270:580)&&c.t>(c.hard?.12:.73)&&Math.cos(dir-a.face)>.76
 return {x:k*Math.cos(dir),y:k*Math.sin(dir),dash}
}
// Boat and boost belong to the predicting skipper. Only the host can
// stamp a finish time, award brass or announce a crossing to the crew.
export function pass(s,a){
 const c=s.cup
 if(a.place)return
 if(s.preview&&a.lap===track.length-1)return
 const h=raceGoal(a),d=D(a,h)
 if(d>ring&&a.closest==null)return
 // Keep the chance to earn a core while the hull is approaching.
 // Stopping under a lantern counts too, including the finish.
 if(d>core&&(a.closest==null||d<a.closest&&Math.hypot(a.vx,a.vy)>6)){
   a.closest=d
   return
 }
 a.lap++;a.closest=null
 const bull=d<=core
 if(bull){
   a.breeze=.91;a.cores++
   a.roll=Math.min(.14,a.roll)
 }
 if(a.lap<track.length){
   if(!s.preview)sound(s,'buoy',a,{bull,no:a.lap})
   return
 }
 a.place=c.results.length+1
 a.finish=c.t
 a.vx=a.vy=a.boost=a.move=a.breeze=0
 const record=a.id!==4&&(!s.p.best||c.t<s.p.best)
 if(record)s.p.best=c.t
 if(a.place===1&&a.id!==4){
   s.p.cups++
   s.p.scrap+=6
 }
 c.results.push({id:a.id,time:c.t,cores:a.cores,record})
 sound(s,'post',a,{place:a.place,record})
}
export function cupStep(s,dt){
 const c=s.cup
 if(!c)return
 const before=c.t
 c.t+=dt
 if(c.phase==='line'){
   if(c.t>180){
     for(const id of c.ids)free(s.players[id])
     s.cup=null
   }
   return
 }
 if(before<0&&Math.ceil(before)!==Math.ceil(c.t))sound(s,c.t>0?'signalHorn':'buoy',c.lio,{face:Math.PI*.5})
 if(c.t<0)return
 const a=c.lio
 if(!a.place){
   a.roll=Math.max(0,a.roll-dt)
   sail(s,a,pilot(c,a),dt)
   pass(s,a)
 }
 for(const id of c.ids)pass(s,s.players[id])
 // End on the last human crossing. Lio flies a distance pennant when
 // the crew finishes first. Give the last boat time for a flourish.
 if(c.t<150&&c.ids.some(id=>!s.players[id].place||c.t-s.players[id].finish<1.95))return
 const results=c.results.slice()
 if(!a.place)results.push({id:4,cores:a.cores,passed:a.lap,time:null})
 for(const id of c.ids){
   const b=s.players[id]
   if(!b.place)results.push({id,cores:b.cores,passed:b.lap,time:null})
   free(b)
 }
 s.podium={results,hard:c.hard,ids:c.ids}
 s.cup=null
 sound(s,'podium',a)
}
