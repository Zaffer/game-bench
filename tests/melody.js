import {create,action,tick,player} from '../dist/sim.js'
import {features,angle} from '../dist/world.js'
import assert from 'node:assert/strict'
const s=create(),a=s.players[0]
s.mobs=[]
function run(n,input={}){
 for(let i=0;i<n;i++)tick(s,[input],1/120)
}
function by(i,d=28){
 a.x=features[i].x;a.y=features[i].y+d
}
by(6);action(s,a,'use')
assert(!s.east)
by(4,48);action(s,a,'use')
run(400)
assert.equal(s.beat,4)
assert.deepEqual(s.events.filter(e=>e.type.startsWith('crystal')).slice(1).map(e=>e.type.at(-1)),['1','3','2','3'])
by(7);action(s,a,'use')
assert(s.coach&&s.east===1)
by(6);run(110,{hit:true})
assert.equal(s.east,2)
by(8);action(s,a,'use')
const b=player(1,s.p,{x:a.x+1,y:a.y})
s.players[1]=b
action(s,b,'use')
assert.equal(s.east,3)
a.x=855;a.y=-710
s.p.prism=true
for(const i of [7,8]){
 run(100,{aim:angle(a,features[i]),flare:true})
 run(42)
}
assert(s.p.east)
assert.equal(s.p.tide,1)
by(6);action(s,a,'use')
assert.equal(s.p.tide,1)
assert.equal(s.events.at(-1).type,'crystal1')
console.log('Melody demonstration, wrong note, held sword, shared notes, flares, prism and continued play passed')
