import {policy} from './route.js'
import {makeGame,tick,near,target,command,fresh} from '../dist/game.js'
import {random} from '../dist/world.js'
const g=makeGame(),drive=policy()
Math.random=random(328)
let page='',last='',p=g.players[0]
g.s.mode=+process.argv[2]||0
g.menu=k=>{page=k}
g.send=t=>{if(t.includes('retry')||t.includes('Fallen'))console.log(t)}
for(let n=0;n<36000&&!g.s.ending;n++){
 let i=drive({world:g.s,player:p,near:near(g,p),enemies:g.foes,objective:target(g.s),trial:g.event,menu:page})
 if(typeof i=='string'){
 if(i.startsWith('skill'))command(g,p,'skill',+i.at(-1))
 else if(i=='ending0')command(g,p,'ending',0)
 else page=i=='resume'?'':i
 continue
 }
 for(let k=0;k<6;k++){
 tick(g,[i],1/90)
 i.roll=i.act=i.heal=i.pulse=false
 if(page)break
 }
 let name=g.s.stage.join('')+(g.event?' trial':' travel')
 if(last!=name){console.log(name,Math.round(g.s.time),g.s.level,g.s.kills);last=name}
}
if(!g.s.ending)throw Error('Did not finish at '+JSON.stringify({p,g:g.event}))
