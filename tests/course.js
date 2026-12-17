import assert from 'node:assert/strict'
import {track,finish,ring,pilot,racing,cupStep,spectator} from '../dist/regatta.js'
import {coast,D} from '../dist/world.js'
import {underway} from '../dist/sail.js'
import {fresh,create,tick,player,action,projectKeeper} from '../dist/sim.js'
import {restoreProgress} from '../dist/storage.js'
import {fabrics} from '../dist/loom.js'
let f=finish,len=0
for(const b of track){
 for(let i=0;i<=1;i+=.004){
   const x=f.x+(b.x-f.x)*i,y=f.y+(b.y-f.y)*i
   assert.ok(underway(x,y)&&coast(x,y,2)<-40,'grounded on leg '+b.no)
 }
 for(let a=0;a<Math.PI*2;a+=.03){
   const x=b.x+ring*Math.cos(a),y=b.y+ring*Math.sin(a)
   assert.ok(underway(x,y),'shallow turn '+b.no)
 }
 len+=D(f,b)
 f=b
}
const dt=1/120
function fleet(n,hard){
 const s=create({...fresh(),won:true,tide:2,west:true,east:true,depth:1})
 for(let id=0;id<n;id++){
   const a=s.players[id]=player(id,s.p)
   action(s,a,id?'cupJoin':'cup'+hard)
 }
 assert.equal(s.cup.ids.length,n)
 return s
}
function run(n=1,hard=0,mode='match'){
 const s=fleet(n,hard),c=s.cup
 const starting=s.p.scrap
 action(s,s.players[0],'use')
 let prev=0,stag=0
 while(s.cup&&s.t<160){
   const commands=s.players.map(a=>{
     if(mode==='match')return pilot(c,a)
     if(mode==='idle')return {}
     const h=track[a.lap]
     if(!h)return {}
     const dx=h.x-a.x,dy=h.y-a.y
     const keys=mode==='keys'
     const dir=Math.atan2(dy,dx)
     return {x:keys?Math.abs(dx)>Math.abs(dy)*.4?Math.sign(dx):0:Math.cos(dir),
       y:keys?Math.abs(dy)>Math.abs(dx)*.4?.87*Math.sign(dy):0:Math.sin(dir),dash:!a.roll&&D(a,h)>130}
   })
   tick(s,commands,dt)
   if(prev===c.lio.lap&&!c.lio.place)stag++
   else stag=0
   assert.ok(stag<1100,'Lio stalled')
   prev=c.lio.lap
   s.events=[]
 }
 assert.ok(!s.cup&&s.podium.results.length===n+1)
 assert.ok(!s.players.some(racing))
 const win=c.results[0].id!==4
 assert.equal(s.p.cups,Number(win))
 assert.equal(s.p.scrap,starting+(win?6:0))
 if(mode==='idle'){
   assert.equal(s.p.best,0)
   assert.equal(s.podium.results[1].time,null)
 }else{
   assert.ok(s.p.best>40&&s.p.best<63)
   assert.equal(c.results.filter(r=>r.id!==4).length,n)
 }
 assert.ok(c.lio.lap>=14)
 if(mode==='match'||mode==='idle')assert.ok(Math.abs(c.lio.finish-(hard?49:62))<1)
 if(mode==='analog'||mode==='keys'){
   assert.equal(c.results[0].cores,track.length)
   assert.ok(win)
   action(s,s.players[0],fabrics[6])
   assert.equal(restoreProgress(s.p).dress[0],6)
   assert.equal(restoreProgress({...s.p,cups:0}).dress[0],0)
   assert.equal(restoreProgress(s.p).best,s.p.best)
 }
}
for(const hard of [0,1]){
 for(const n of [1,2,3,4])run(n,hard)
 for(const mode of ['keys','analog','idle'])run(1,hard,mode)
}
// Start, hand off the lead, leave, pass or decline invitations while busy.
{
 const s=fleet(3,1),[a,b,d]=s.players
 action(s,b,'use')
 assert.equal(s.cup.phase,'line')
 action(s,a,'cupWithdraw')
 assert.equal(s.cup.lead,b.id)
 assert.deepEqual(s.cup.ids,[1,2])
 a.down=4
 action(s,a,'cupJoin');assert.ok(!racing(a))
 a.down=0;a.boat=false;a.y=-4700
 action(s,a,'cupJoin');assert.ok(!racing(a))
 a.y=10;s.mobs=[{x:a.x,y:10,state:'rush'}]
 action(s,a,'cupJoin');assert.ok(!racing(a))
 s.mobs=[]
 action(s,b,'use')
 action(s,a,'cupJoin');assert.ok(!racing(a))
 action(s,b,'home');assert.ok(racing(b))
 action(s,d,'cupWithdraw')
 action(s,b,'cupWithdraw')
 assert.equal(s.cup,null)
 assert.ok(!s.players.some(racing))
 action(s,a,'cup0')
 s.cup.t=181
 cupStep(s,dt)
 assert.equal(s.cup,null)
}
// Guest previews move through intermediate buoys. Only the host records
// a result, pays out and decides when to offer a spectator view.
{
 const s=fleet(2,0),[a,b]=s.players
 action(s,a,'use')
 s.cup.t=44
 const before=structuredClone(s.p),cup=structuredClone(s.cup)
 for(const h of track){
   Object.assign(a,{x:h.x,y:h.y})
   assert.deepEqual(projectKeeper(s,a,{}),[])
   assert.equal(a.lap,Math.min(h.no,track.length-1))
 }
 assert.deepEqual(before,s.p)
 assert.deepEqual(cup,s.cup)
 cupStep(s,dt)
 assert.equal(a.place,1)
 assert.equal(spectator(s,a),undefined)
 s.cup.t+=2
 assert.equal(spectator(s,a),b)
 action(s,b,'cupWithdraw')
 cupStep(s,dt)
 assert.equal(s.cup,null)
}
console.log('Lantern Cup ·',track.length,'buoys ·',Math.round(len),'units · 14 heats, authority, rewards, departures and timeout passed')

// Braking inside a wide gate still counts. No need to sail backwards
// or wait for floating point drift to move the hull out again.
for(const mark of track){
 const s=fleet(1,0),a=s.players[0]
 action(s,a,'use')
 s.cup.t=61
 Object.assign(a,{x:mark.x+90,y:mark.y,lap:mark.no-1,vx:0,vy:0})
 for(let j=0;j<5;j++)cupStep(s,dt)
 assert.equal(a.lap,mark.no)
 assert.equal(a.cores,0)
 if(mark===finish)assert.equal(a.place,1)
}
// The west side of Tempest Crown used to strand a boat when the player
// held Down toward ring ten. Approach with several keyboard offsets.
for(let i=-400;i<=-270;i+=2){
 const s=fleet(1,0),a=s.players[0]
 action(s,a,'use')
 s.cup.t=30
 Object.assign(a,{x:i,y:3055,lap:9})
 for(let j=0;j<580&&a.lap===9;j++){
   tick(s,[{x:0,y:1,dash:!(j%208)}],dt)
   assert(underway(a.x,a.y))
 }
 assert.equal(a.lap,10,'grounded at '+i)
}
console.log('Stopped in 19 gates and rounded the Crown from 66 starts')
