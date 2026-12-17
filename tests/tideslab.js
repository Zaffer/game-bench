import {deal,analyse,prints,starters} from '../dist/tides.js'
import {rng} from '../dist/world.js'
const rand=rng(323)
function take(cards){
 const a=cards.slice()
 for(let i=0;i<4;i++){
   const j=i+Math.floor(rand()*(cards.length-i))
   const t=a[i];a[i]=a[j];a[j]=t
 }
 return a.slice(0,4)
}
const all=prints.map((_,i)=>i)
const count=Number(process.argv[2])||260
const pairs=Array.from({length:count},()=>[take(all),take(all)])
function bench(pairs,order){
 const results=[0,0,0]
 const cards=prints.map(()=>[0,0,0])
 let options=0,forced=0,nodes=0
 const start=performance.now()
 for(let [a,b] of pairs){
   const m=deal(a,b)
   if(order)m.order=order
   const res=analyse(m),rows=res.rows,score=Math.sign(rows[0].value)
   const moves=rows.filter(r=>Math.sign(r.value)===score).length
   results[1+score]++
   if(moves===1)forced++
   options+=moves
   nodes+=res.nodes
   for(let i of a)cards[i][score+1]++
   for(let i of b)cards[i][1-score]++
 }
 const rate=v=>Math.round(1000*v/pairs.length)/10
 const rates=cards.map(([l,d,w],i)=>prints[i].name+' '+Math.round(100*(w+d*.5)/(l+d+w)))
 console.log(order||'default',results,rate(results[2]),'% won ·',rate(results[1]),'% draws ·',rate(forced),'% forced ·',rate(options)/100,'plays ·',Math.round(nodes/pairs.length),'nodes ·',Math.round((performance.now()-start)*100/pairs.length)*.01,'ms')
 if(!order)console.log(rates.join('  '))
}
for(const order of process.argv.slice(3))bench(pairs,order)
if(process.argv.length<=3){
 bench(pairs)
 bench(pairs.map(([_,b])=>[take(starters),b]))
}
