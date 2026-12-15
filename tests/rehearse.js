import {itinerary} from './tour.js'
import {makeGame,tick,near,target,command,price} from '../dist/game.js'
import {random} from '../dist/world.js'
import assert from 'node:assert/strict'
for(let extra of [true,false]){
 const g=makeGame(),s=g.s,drive=itinerary(extra)
 const p=g.players[0]
 Math.random=random(328)
 let page='',last='',complete=false
 g.menu=k=>{page=k}
 for(let n=0;n<36000;n++){
 let actions=['goal0','goal1','goal2','goal3','train0','train1','train2']
 if(s.forge<8&&s.coins>=price(s))actions.push('forge')
 if(s.fish.some(Boolean)&&s.bag.some(Boolean)||s.bag[0]&&s.bag[1])actions.push('cook')
 if(s.bag[2]&&s.bag[3])actions.push('brew')
 let i=drive({world:s,player:p,near:near(g,p),enemies:g.foes,objective:target(s),trial:g.event,menu:page,actions:actions.map(k=>[k])})
 if(i=='finished'||(!extra&&s.ending)){complete=true;break}
 if(typeof i=='string'){
 let match=i.match(/^(goal|ending|skill|train)(\d)$/)
 if(match){
 command(g,p,match[1],+match[2])
 if(match[1]=='goal')page=''
 }else if(i=='Tab')page='journal'
 else if(i=='cast')command(g,p,'catch',0)
 else if(['forge','cook','brew','rematch'].includes(i)){
 command(g,p,i)
 if(i=='rematch')page=''
 }else if(i=='back'||i=='resume')page=page=='pip'?'camp':''
 else page=i
 continue
 }
 for(let k=0;k<6;k++){
 tick(g,[i],1/90)
 i.roll=i.act=i.heal=i.pulse=false
 if(page)break
 }
 }
 console.log('tour',extra,s.stage,s.level,s.time,s.ending,s.rank,s.known,s.relics,s.discover,s.bond)
 if(!complete)throw Error(JSON.stringify([page,p,g.event,s]))
 assert(s.ending)
 if(extra)assert(s.relics.every(Boolean)&&s.trained.every(Boolean)&&s.known.length==5&&s.rank==2)
}
