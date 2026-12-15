import {readdirSync,readFileSync,statSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {crossing,walkable,sites,bridges,underways,dist,pt,random} from '../dist/world.js'
import {sprites} from '../dist/atlas.js'
import {grid,room,depths} from '../dist/depths.js'
import {makeGame,maxHp,command,spawn,interact,near,tick} from '../dist/game.js'
import {plan} from './route.js'
const g=makeGame(),s=g.s,p=g.players[0]
Math.random=random(444)
let names=new Set()
s.stage.fill(4);s.ending="dawn"
for(let a of sites){
 if(a.s)assert(sprites[a.s])
 names.add(a.type)
 let good=false
 for(let j=0;j<24;j++){
 p.x=a.x+40*Math.cos(Math.PI*j/12)
 p.y=a.y+40*Math.sin(Math.PI*j/12)
 if(walkable(p.x,p.y)&&near(g,p)?.id==a.id){good=true;break}
 }
 assert(good,'Site '+a.id+' unreachable')
}
for(let i=1;i<=4;i++){
 let d=underways[i]
 for(let n=0;n<16;n++){
 let start=room(i,n)
 start.y+=39
 for(let k of grid[i].links[n]){
 if(n>k)continue
 const path=plan(start,room(i,k))
 assert(path.length&&path.length<25,'Room edge '+n+' → '+k)
 }
 }
}
console.log('PASS',sites.length,'accessible sites,',names.size,'interaction types,',grid.slice(1).reduce((s,a)=>s+a.edges.length,0),'room links')
for(const b of bridges)for(let d of [-1,1]){
 const far=pt(b.x+88*d,b.y+67*d)
 const near=pt(b.x-88*d,b.y-67*d)
 assert.deepEqual(crossing(near,far),far)
 assert.equal(crossing(far,far),undefined)
 for(let j=-88;j<=88;j++)assert(walkable(b.x+j,b.y+.76*j))
}
console.log('PASS compass and collision across all bridges both ways')
p.x=0;p.y=0;let kinds={}
for(let t=0;t<6;t++){
 let a=spawn(g,t,pt(15,-23))
 a.wait=0
 tick(g,[{}],.016)
 kinds[a.kind]=(kinds[a.kind]||0)+1
 assert.equal(a.phase,'wind')
 assert(a.wind>.28)
 g.foes=[]
}
assert(Object.keys(kinds).length>=3)
console.log('PASS telegraphs and attack families',kinds)
let files=readdirSync('dist'),size=files.reduce((n,f)=>n+statSync('dist/'+f).size,0)
assert(size<20000000)
for(let f of readdirSync('src')){
 assert(readFileSync('src/'+f).equals(readFileSync('dist/'+f)),f+' is stale')
}
const manifest=JSON.parse(readFileSync('dist/manifest.webmanifest'))
assert.equal(manifest.scope,'./')
for(let icon of manifest.icons){
 let png=readFileSync('dist/'+icon.src)
 assert.equal(icon.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20))
}
assert.equal(JSON.parse(readFileSync('dist/game.json')).id,'emberwake-vale')
console.log('PASS static copy, icons, manifest and size',size)
