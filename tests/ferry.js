import {create,action,tick,target,player} from '../dist/sim.js'
import {capstan} from '../dist/world.js'
import {hauling,canHaul} from '../dist/ferry.js'
import {restoreProgress} from '../dist/storage.js'
import assert from 'node:assert/strict'
let s=create(),a=s.players[0]
function run(n=1){
 for(let i=0;i<n;i++)tick(s,[{},{}],1/120)
}
a.x=capstan.x-24;a.y=capstan.y
assert.equal(target(s,a),null)
Object.assign(s.p,{tide:2,west:true,east:true})
assert.equal(target(s,a).type,'capstan')
action(s,a,'use')
assert(hauling(s))
run(80)
action(s,a,'use')
assert.equal(s.p.tow,0)
assert(s.events.some(e=>e.type==='block'))
for(let i=0;i<56;i++){
 run(30);action(s,a,'use')
}
assert.equal(s.p.tow,0,'Continuous quarter-second presses caught a crest')
for(const tow of [0,1,2])for(const interval of [14,24,30,36,44,54,65]){
 s=create({...s.p,tow})
 a=s.players[0]
 Object.assign(a,{x:capstan.x-21,y:capstan.y})
 const b=s.players[1]=player(1,s.p,{x:capstan.x+26,y:capstan.y})
 action(s,a,'use')
 for(let i=0;i<24;i++){
   run(interval);action(s,i%2?a:b,'use')
 }
 assert.equal(s.p.tow,tow,'Chattering the ratchet caught a crest at '+interval+' on turn '+tow)
 for(let i=0;i<420&&!canHaul(s);i++)run()
 assert(canHaul(s))
 action(s,a,'use');run(12);action(s,b,'use')
 assert.equal(s.p.tow,tow+1)
 assert(!s.haul?.slack)
}
s=create({...s.p,tow:0});a=s.players[0]
Object.assign(a,{x:capstan.x-24,y:capstan.y})
for(let n=0;n<3;n++){
 if(!hauling(s))action(s,a,'use')
 for(let i=0;i<420&&!canHaul(s);i++)run()
 assert(canHaul(s))
 action(s,a,'use');assert.equal(s.p.tow,n+1)
 s=create(restoreProgress(s.p));a=s.players[0]
 a.x=capstan.x-30;a.y=capstan.y
}
assert.equal(s.p.tow,3)
assert.equal(target(s,a),null)
a.x=0;a.y=-1462
s.players[1]=player(1,s.p,{x:70,y:30})
action(s,a,'use')
assert.equal(s.trial,1)
assert.ok(s.lifeline)
a.hp=0;a.down=12;run()
assert.ok(a.hp>0&&!a.down&&s.trial&&!s.lifeline)
a.hp=0;a.down=12;run()
assert.ok(!s.trial&&a.down>0)
console.log('Capstan, early pulls, tide windows, all saved turns, one crew recovery and split party passed')
