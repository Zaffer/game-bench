import {makeGame,tick,near,interact,command,maxHp,available,spawn,freePoint} from '../dist/game.js'
import {sites,random,dist,pt} from '../dist/world.js'
import {policy} from './route.js'
import assert from 'node:assert/strict'
Math.random=random(2483)
const vaults=sites.filter(a=>a.type=='vault')
for(let k=1;k<=4;k++){
 const a=vaults.find(a=>a.id%4==k-1),g=makeGame(),p=g.players[0]
 Object.assign(p,freePoint(pt(a.x,a.y+37)))
 interact(g,p)
 const e=g.event
 assert.equal(e.region,k)
 tick(g,[{}],.01)
 e.elapsed=1.2
 tick(g,[{}],.01)
 const {x,y,begin,span}=e.sign
 const b=spawn(g,3,pt(x,y),{event:true})
 b.hp=200
 Object.assign(p,{x,y,hp:50,mp:50,pulse:5})
 e.elapsed=begin+span
 tick(g,[{}],.01)
 if(k==1)assert(p.hp===30&&b.hp===25)
 if(k==2)assert(p.hp===92&&b.hp===242)
 if(k==3)assert(b.stun>3&&p.hp===50)
 if(k==4)assert(!p.pulse&&p.mp===100)
}
console.log('PASS vault signs affect heroes and enemies')
const g=makeGame(),s=g.s,p=g.players[0]
Object.assign(s,{ending:'dawn',level:22,stage:[4,4,4,4],locks:[0,7,7,7,7],skills:[0,1,2,3,4,5],forge:6})
for(const a of vaults.concat(sites.filter(a=>a.type=='bell'))){
 const n=s.rank,drive=policy()
 Object.assign(p,freePoint(pt(a.x,a.y+37)),{hp:maxHp(s)})
 assert.equal(near(g,p).id,a.id)
 interact(g,p)
 if(a.type=='bell')command(g,p,'rematch')
 for(let j=0;j<18000&&g.event;j++){
 let input=drive({world:s,player:p,objective:a,trial:g.event,enemies:g.foes,near:near(g,p)})
 tick(g,[input],.01)
 }
 assert.equal(s.rank,n+1,'Rank after site '+a.id+' '+JSON.stringify([g.event?.text,a.x,a.y,p.x,p.y,g.foes.map(f=>[f.type,Math.floor(dist(f,p))])]))
 if(a.type=='vault')assert(!available(s,a))
}
console.log('PASS',vaults.length,'ruins and four ranked guardians in succession',s.kills,'enemies',Math.round(s.time),'simulated seconds')
