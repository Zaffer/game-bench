import {fresh,create,player,action,tick,runeOf} from '../dist/sim.js'
import assert from 'node:assert/strict'
const s=create(),p=s.p,a=s.players[0]
const b=s.players[1]=player(1,p,{x:0,y:45})
action(s,b,'cycle')
assert.equal(runeOf(p,0),0)
assert.equal(runeOf(p,1),1)
const crab=s.mobs.find(m=>m.kind==='crab')
s.mobs=[crab]
Object.assign(crab,{x:38,y:26,homeX:38,homeY:26,state:'stun',timer:9})
tick(s,[{},{flare:true}],1/120)
assert.equal(s.bolts[0].rune,1)
action(s,b,'cycle')
assert.equal(s.bolts[0].rune,1)
for(let i=0;i<25;i++)tick(s,[],1/120)
assert(crab.slow>2)
tick(s,[{flare:true}],1/120)
for(let i=0;i<25;i++)tick(s,[],1/120)
assert.equal(crab.slow,0)
assert(s.events.some(e=>e.type==='thaw'))
assert(b.mp>75)
a.hp=73;b.hp=63
b.combo=2;b.chain=.65
tick(s,[{},{hit:true}],1/120)
for(let i=0;i<10;i++)tick(s,[],1/120)
assert.equal(a.hp,77)
assert.equal(b.hp,64)
console.log('Separate charms, projectile ownership, shatter, refund and shared Briar heal passed')
