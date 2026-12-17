// Direct steering toward the next island without using a route planner.
// Measure how often foliage, props or the edge itself stop useful motion.
import {routes,walkable,coast,obstacle,stride,angle,D} from '../dist/world.js'
import assert from 'node:assert/strict'
const rate=115/120
const verbose=process.argv.includes('-v')
function run(keys){
 const report={started:0,arrived:0,stopped:0,prop:0,shore:0,other:0,slow:0}
 const missed=[]
 for(const [i,r] of routes.entries())for(const sign of [1,-1])for(let side=-102;side<=102;side+=12){
   const len=Math.hypot(r.dx,r.dy),u=r.dx/len,v=r.dy/len
   const from=sign>0?.18:.82
   const a={kind:'keeper',x:r.x+from*r.dx-v*side,y:r.y+from*r.dy+u*side}
   if(!walkable(a.x,a.y,r.level))continue
   report.started++
   const end=sign>0?.84:.16
   const b={x:r.x+r.dx*end,y:r.y+r.dy*end}
   const start=D(a,b)
   let seed=start,stalled=0
   for(let t=0;t<start*1.7+72;t+=14){
     const dx=b.x-a.x,dy=b.y-a.y
     const dir=keys?Math.atan2(Math.abs(dy)>Math.abs(dx)*.36?.87*Math.sign(dy):0,Math.abs(dx)>Math.abs(dy)*.47?Math.sign(dx):0):angle(a,b)
     for(let j=0;j<14;j++){
       const x=a.x,y=a.y
       stride(a,rate*Math.cos(dir),rate*Math.sin(dir),r.level)
       assert.ok(walkable(a.x,a.y,r.level))
       assert.ok(Math.hypot(a.x-x,a.y-y)<=rate+.05,'unintended acceleration')
     }
     const d=D(a,b)
     if(d<32){report.arrived++;if(t>start*1.25)report.slow++;break}
     if(seed-d<.9)stalled++
     else stalled=0
     seed=d
     if(stalled>=4){
       report.stopped++
       const p=obstacle(a.x,a.y,9)
       const kind=p?'prop':coast(a.x,a.y,r.level)<12?'shore':'other'
       report[kind]++
       missed.push([i,sign,side,kind,Math.round(a.x),Math.round(a.y),p?.kind])
       break
     }
   }
 }
 console.log(keys?'Keyboard':'Stick',JSON.stringify(report))
 if(verbose)console.log(JSON.stringify(missed))
 return report
}
for(const k of [false,true]){
 const r=run(k)
 assert.ok(r.started>=600&&r.arrived>r.started*(k?.97:.99))
}
// A slightly south-of-centre starting point at the inn used to catch
// a sustained diagonal keypress on either end of the very first road.
for(const sign of [-1,1]){
 for(let y=-70;y<=90;y+=4){
   const a={x:0,y}
   for(let i=0;i<1350;i++)stride(a,sign*.72,-.626,0)
   assert.ok(sign*a.x>600&&a.y<-540)
 }
}
console.log('82 sustained diagonals to the two bells passed')
