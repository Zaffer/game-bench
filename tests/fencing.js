import assert from 'node:assert/strict'
import {create,fresh,player,tick,action,target,projectKeeper} from '../dist/sim.js'
import {glade,rack,D,angle,rng} from '../dist/world.js'
import {restoreProgress} from '../dist/storage.js'
import {beginCall} from '../dist/calling.js'
import {fenceStep,reach,gold} from '../dist/fencing.js'
Math.random=rng(7166)
const dt=1/120
function prepare(num=1){
 const p={...fresh(),tide:2,east:true,west:true}
 const s=create(p)
 for(let i=0;i<num;i++)s.players[i]=player(i,p,{x:rack.x+14-i*28,y:rack.y+23,zone:12})
 assert.equal(target(s,s.players[0]).type,'rack')
 action(s,s.players[0],'sparEdda')
 assert.ok(!s.bout)
 s.mobs=s.mobs.filter(m=>m.zone!==12)
 return s
}
function duo(){
 const s=prepare(2),[a,b]=s.players
 action(s,a,'sparAccept')
 assert.ok(!s.bout)
 action(s,a,'sparOffer')
 assert.equal(s.request,0)
 action(s,a,'sparAccept')
 assert.ok(!s.bout)
 action(s,b,'sparEdda')
 assert.ok(!s.bout)
 action(s,b,'sparAccept')
 assert.deepEqual(s.bout.ids,[0,1])
 for(let i=0;i<151;i++)tick(s,[],dt)
 return s
}
{
 const s=prepare(2),[a,b]=s.players
 action(s,b,'sparOffer')
 b.x+=116
 tick(s,[],dt)
 assert.equal(s.request,null)
 action(s,a,'sparAccept')
 assert.ok(!s.bout)
}
for(const first of [0,1]){
 const s=duo(),a=s.players[first],b=s.players[1-first]
 b.x=a.x+(first?40:-40)
 function step(i,j){tick(s,first?[j,i]:[i,j],dt)}
 for(let n=0;n<44;n++)step({hit:true},{hit:true})
 assert.deepEqual(s.bout.score,[0,0])
 assert.match(s.bout.result,/Draw/)
 for(let n=0;n<295;n++)step({}, {})
 b.x=a.x+(first?40:-40)
 for(let n=0;n<28;n++)step({hit:true},{})
 assert.ok(gold(a.fence))
 step({hit:true},{hit:true})
 assert.match(s.bout.result,/Counter/)
 assert.equal(s.bout.score[1-first],1)
 for(let n=0;n<295;n++)step({}, {})
 b.x=a.x+(first?40:-40)
 for(let n=0;n<30;n++)step({hit:true},{})
 step({}, {dash:true,x:first?1:-1})
 for(let n=0;n<30;n++)step({},{})
 assert.ok(!s.bout.result)
 assert.ok(a.fence.rest>.12)
 assert.ok(b.roll>.1)
 const state=structuredClone(s)
 const shadow=structuredClone(a)
 projectKeeper(s,shadow,{x:1})
 assert.deepEqual(s,state)
 for(let n=0;n<135;n++)step({x:1},{})
 assert.ok(D(glade,a)<=105.01)
 action(s,b,'sparStop')
 assert.ok(!s.bout&&!a.fence&&!b.fence)
}
{
 const s=duo(),[a,b]=s.players
 const clock=s.t
 action(s,a,'home')
 action(s,b,'cupStart')
 assert.ok(a.fence&&b.fence)
 for(let n=0;n<4000&&s.bout;n++){
   const dx=b.x-a.x
   tick(s,[{x:dx>40?1:0,hit:dx<=49,heal:true},{}],dt)
 }
 assert.ok(!s.bout&&s.t-clock<18)
 assert.ok(!s.p.lesson&&!s.p.won)
 assert.equal(a.vials,3)
 assert.equal(a.hp,100)
 assert.equal(b.hp,100)
 assert.equal(a.mp,100)
 assert.equal(b.mp,100)
}
{
 const s=duo(),[a,b]=s.players
 for(let n=0;n<1520&&!s.bout.result;n++)tick(s,[{x:a.x<550?1:0},{}],dt)
 assert.match(s.bout.result,/Centre/)
 assert.equal(s.bout.score[0],1)
}
function challenge(hard,plan){
 const s=prepare(),a=s.players[0]
 action(s,a,hard?'sparCaptain':'sparEdda')
 const b=s.bout,m=b.ai
 let cmd={},next=0,dashes=0
 for(let j=0;j<12000&&s.bout;j++){
   const d=D(a,m),v=angle(a,m),x=Math.cos(v),y=Math.sin(v)
   const e=m.fence,close=d<42
   const ready=e.left&&e.left<.2&&d<reach(e)
   const move=close?{}:{x,y}
   if(j>=next){
     next=j+Math.round(7+Math.random()*15)
     if(plan==='wait')cmd=ready?{hit:true}:{}
     if(plan==='mash')cmd={flare:true}
     if(plan==='rush')cmd={...move,hit:true}
     if(plan==='evade')cmd=ready?{dash:true,x,y}:{...move,hit:close}
     if(plan==='read')cmd=ready?{hit:true}:e.left?{}:e.rest>.13?{hit:d<55,flare:d>=55&&d<103}:{...move,hit:d<48}
   }
   fenceStep(s,[cmd],dt)
   assert.ok(D(m,glade)<105.01&&D(a,glade)<105.01)
   for(const ev of s.events)if(ev.owner===4&&ev.type==='dash')dashes++
   s.events=[]
 }
 assert.ok(!s.bout)
 assert.equal(!!s.p.lesson,b.score[0]===3)
 if(s.p.lesson){
   const p=restoreProgress(s.p),saved=create(p)
   assert.equal(p.lesson,hard?2:1)
   assert.ok(!saved.mobs.some(m=>m.zone===12))
   beginCall(saved,{x:10,y:-1455,hp:500})
   assert.equal(saved.call.radius,58)
 }
 return {won:b.score[0]===3,dashes}
}
for(const hard of [false,true]){
 const results={}
 for(const style of ['still','wait','mash','rush','evade','read']){
   const trials=Array.from({length:64},()=>challenge(hard,style))
   results[style]=trials.filter(t=>t.won).length
 }
 console.log(hard?'Captain':'Practice',results)
 assert.ok(!results.still)
 assert.ok(results.read>55)
 if(hard)assert.ok(results.wait<10&&results.evade>25&&results.mash<29)
 else assert.ok(results.wait>55&&results.rush>40)
}
console.log('Duel consent, symmetry, cues, draw, dodge, centre, replay, resources, AI choices and saved benefit passed')
