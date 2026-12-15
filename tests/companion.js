import {makeGame,spawn,tick,command,near,interact,maxHp} from '../dist/game.js'
import {pt,sites,walkable,dist} from '../dist/world.js'
import assert from 'node:assert/strict'
const g=makeGame(),p=g.players[0],s=g.s
let spot=sites.find(a=>a.type=='fish')
function visit(a){
 for(let j=-39;j<=39;j+=9)for(let k=-39;k<=39;k+=9){
 if(walkable(a.x+j,a.y+k)){p.x=a.x+j;p.y=a.y+k;if(near(g,p)?.id==a.id)return}
 }
 throw Error('No fishing spot')
}
for(let n=0;n<3;n++){
 visit(spot);command(g,p,'catch',n)
 visit(sites[0]);interact(g,p);command(g,p,'train',n)
 assert(s.trained[n])
 if(n==1){
 let b=spawn(g,0,pt(p.x+45,p.y));b.phase='wind';b.wait=1
 }
 if(n==2)p.hp=15
 const old=s.bond
 for(let j=0;j<270&&old==s.bond;j++)tick(g,[{}],1/90)
 assert(s.bond>old,'Trick '+n)
 if(n==0)assert(s.bag[0]>1||s.bag[3]>1)
 if(n==1)assert(g.foes[0].hp<g.foes[0].max)
 if(n==2)assert(p.hp>15)
 console.log(['track','pounce','guardian'][n],'OK')
}
assert.equal(s.fish.reduce((a,b)=>a+b,0),0)
assert.deepEqual(makeGame(JSON.parse(JSON.stringify(s))).s.trained,[true,true,true])
