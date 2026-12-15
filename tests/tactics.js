import {makeGame,makePlayer,tick,spawn,hurt,maxHp,command,interact,near,freePoint,cap} from '../dist/game.js'
import {pt,sites,dist,camps,walkable,random} from '../dist/world.js'
import assert from 'node:assert/strict'
Math.random=random(400)
function world(){
 let g=makeGame()
 g.s.stage=[4,4,4,4]
 return g
}
for(let i=1;i<=4;i++){
 let g=world(),p=g.players[0],q=makePlayer(1,-22,11)
 g.players.push(q)
 command(g,p,'song',i)
 assert.equal(g.s.songs[0],i)
 let foe=spawn(g,3,pt(69,20),{anchor:true})
 tick(g,[{pulse:true},{}],.01)
 let hp=foe.hp
 if(i==1){
 assert.equal(p.hot,3)
 tick(g,[{bow:true},{}],.01)
 assert.equal(p.hot,2)
 for(let j=0;j<24;j++)tick(g,[{},{}],.01)
 assert(hp-foe.hp>=47)
 }
 if(i==2){
 hurt(g,q,60,pt(1,0));assert(q.hp==100);assert.equal(q.shield,0)
 assert(p.shield>0)
 }
 if(i==3||i==4){
 for(let j=0;j<144;j++)tick(g,[{},{}],.01)
 assert(foe.hp<hp)
 }
}
console.log('PASS all bell songs')
let g=world(),p=g.players[0]
tick(g,[{x:1,roll:true}],.01)
hurt(g,p,40,pt(1,0));assert(p.hp==100&&p.roll<.2)
g.shots.push({x:72,y:15,vx:-62,vy:0,dmg:10,own:false,life:1})
tick(g,[{pulse:true}],.01);assert(g.shots[0].own&&g.shots[0].vx>0)
for(let i=0;i<45;i++)tick(g,[{}],.01)
g.players.push(makePlayer(1,p.x+17,p.y))
hurt(g,p,180,pt(1,0));assert(p.down>0)
interact(g,g.players[1]);assert(p.hp>0&&p.down==0)
console.log('PASS perfect dodge, projectile reflection, revive')
g=makeGame()
for(let i=0;i<120;i++)tick(g,[{x:1}],1/120)
assert(g.players[0].x>80)
g.players[0].hp=0
tick(g,[{}],.01)
assert(g.players[0].hp==100)
g=world();p=g.players[0]
g.s.level=20;g.s.forge=5;g.s.skills=[0,1,2,3,4,5];p.hp=maxHp(g.s)
command(g,p,'ending',1)
assert(g.s.ending==='keeper')
let site=sites.find(a=>a.type=='bell')
p.x=site.x;p.y=site.y+41
interact(g,p);command(g,p,'rematch');assert.equal(g.event.stage,5)
let r=g.s.rank
for(let i=0;i<13000&&g.event;i++){
 let b=g.foes.filter(a=>!a.ward).sort((a,b)=>dist(p,a)-dist(p,b))[0]
 let d=b?dist(p,b):0
 tick(g,[{x:d>34?(b.x-p.x)/d:0,y:d>34?(b.y-p.y)/d:0,bow:d>54,atk:d<=54,pulse:d<120,heal:p.hp<98}],.01)
}
assert(g.s.rank>r)
console.log('PASS recovery, choice, ranked rematch')
