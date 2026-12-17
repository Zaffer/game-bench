import {four,deal,starters,prints,choose,play,analyse,points,outcome,rivals,turn} from '../dist/tides.js'
import {rng} from '../dist/world.js'
import assert from 'node:assert/strict'
const random=rng(137)
const count=+process.argv[2]||150
const opts=[-1,0,1,2,3]
for(const skill of opts){
 const stats=[]
 for(let i=0;i<3;i++){
   const result=[0,0,0]
   const begins=[0,0]
   for(let j=0;j<count;j++){
     const a=four(starters,random),b=four(rivals[i].deck,random)
     const m=deal(a,b,j%2)
     for(let t=0;t<8;t++){
       const q=turn(m)?i:skill
       const move=q===-1?analyse(m,1).rows[0]:q===3?analyse(m).rows[0]:choose(m,q,random)
       assert(play(m,move.k,move.lane))
     }
     const score=outcome(m)
     result[score+1]++
     if(score===1)begins[j%2]++
   }
   stats.push([rivals[i].name,Math.round(100*(result[2]+result[1]*.5)/count)+'%',begins.join('/')].join(' '))
 }
 console.log(['Greedy','Pip','Mara','Lio','Perfect'][skill+1],stats.join('  '))
}
