import assert from 'node:assert/strict'
import {create,action,fresh,player,tick} from '../dist/sim.js'
import {fabric,available,patterns,fabrics} from '../dist/loom.js'
import {restoreProgress} from '../dist/storage.js'
const s=create({...fresh(),scrap:45})
const p=s.p,a=s.players[0],b=s.players[1]=player(1,p)
assert.equal(fabric(p,1),0)
action(s,b,fabrics[1])
assert.equal(p.scrap,45)
p.won=true;p.west=true;p.east=true;p.tide=2;p.depth=1
for(let i=1;i<=4;i++){
 const cost=patterns[i].price,total=p.scrap
 b.y=-920
 action(s,b,fabrics[i])
 assert.equal(p.scrap,total)
 b.y=39
 action(s,b,fabrics[i])
 assert.equal(p.scrap,total-cost)
 assert.equal(fabric(p,1),i)
 assert.notEqual(fabric(p,0),i)
 action(s,a,fabrics[i])
 assert.equal(p.scrap,total-cost)
 assert.equal(fabric(p,0),i)
 assert.equal(fabric(restoreProgress(p),1),i)
}
assert.equal(p.scrap,0)
assert.equal(p.cloth,30)
assert.equal(available(p,5),false)
action(s,b,fabrics[5])
assert.equal(fabric(p,1),4)
p.relics=31
action(s,b,fabrics[5])
assert.equal(fabric(p,1),5)
assert.equal(fabric(restoreProgress(p),1),5)
assert.equal(fabric(restoreProgress({...p,relics:2}),1),0)
assert.equal(fabric(restoreProgress({...p,cloth:0}),0),0)
tick(s,[],1/120)
console.log('Crew purchase, order independence, changing at sea, award and save validation passed')
