// Pearl Cay. No harvest depends on wall time. Moisture, cuttings and
// the crank angle survive a journey back to the mainland or a reload.
import {D,beds,mill,pearl} from './world.js'
import {known,discover} from './tokens.js'
import {flareTime} from './combat.js'

const age=n=>Number.isFinite(n)&&n>=0&&n<=1?n:-1
const complete=g=>g.growth.every(n=>n===1)
const count=g=>g.growth.filter(n=>n>=0).length
const clipped=(g,i)=>!!(g.cut&1<<i)
const masks=[1,2,4]
const clippedCount=g=>masks.filter(n=>n&g.cut).length
export function readPlot(raw){
 const g={
   growth:beds.map((_,i)=>age(raw?.growth?.[i])),
   cut:0,flow:false,
   elapsed:Number.isFinite(raw?.elapsed)&&raw.elapsed>=0?raw.elapsed%5:0,
   doses:Array.from({length:4},(_,i)=>[1,2].includes(raw?.doses?.[i])?raw.doses[i]:0)
 }
 for(let i=0;i<3;i++)if(g.growth[i]===1&&Number.isInteger(raw?.cut)&&clipped(raw,i))g.cut|=1<<i
 g.flow=raw?.flow===true&&!complete(g)
 return g
}
export function plotStatus(p){
 const g=p.plot
 return {running:g.flow,brews:[...g.doses],pump:{x:mill.x,y:mill.y},shell:{x:pearl.x,y:pearl.y},
    beds:beds.map(({x,y,name},i)=>({x,y,name,stage:clipped(g,i)?'cut':g.growth[i]===1?'ripe':g.growth[i]<0?'empty':g.growth[i]<.36?'seed':'leaf',water:Math.max(0,Math.floor(100*g.growth[i]))}))}
}
export function plotInteraction(p,f){
 const g=p.plot
 if(f===pearl)return g.cut===7?(known(p,0)?'Brew tide tea':'Lift the pearl'):'Examine the shell'
 if(f===mill)return !g.flow&&!complete(g)?'Start the tide pump':'Inspect the pump'
 const i=beds.indexOf(f)
 if(clipped(g,i))return 'Check '+f.name.toLowerCase()
 return (g.growth[i]<0?'Sow ':g.growth[i]===1?'Harvest ':'Tend ')+f.name.toLowerCase()
}
const tips=[
 'Dash by the mint to stir its leaves.',
 'The fern will unfurl in the cold water.',
 'Fire a flare by the buds for a burst of light.'
]
export function plotWay(p,a){
 if(p.plot.cut===7)return pearl
 const g=p.plot
 let j=-1
 for(let i=0;i<3;i++)if(g.growth[i]<0&&(j===-1||D(beds[i],a)<D(beds[j],a)))j=i
 if(j!==-1)return beds[j]
 if(!g.flow&&!complete(g))return mill
 const i=g.growth.findIndex((n,i)=>n===1&&!clipped(g,i))
 return i<0?beds[g.growth.indexOf(Math.min(...g.growth))]||pearl:beds[i]
}
export function plotGoal(p,a){
 const g=p.plot
 if(g.cut===7)return known(p,0)?'Brew tide tea in the shell':'Bring the blooms to the shell'
 const total=count(g)
 if(total<3)return total||g.flow?'Sow all three beds · '+total+' / 3':known(p,0)?'Grow three blooms for tide tea':'Sow the three garden beds'
 if(!g.flow&&!complete(g))return 'Start the tide pump'
 const j=beds.findIndex((f,i)=>g.growth[i]<1&&D(a,f)<51)
 if(j>=0&&j!==1)return j?'Flare to coax starglass':'Dash to stir the mint'
 if(g.growth.some((n,i)=>n===1&&!clipped(g,i)))return 'Harvest the flowers · '+clippedCount(g)+' / 3'
 if(g.growth[0]<1)return 'Dash near windmint to help it grow'
 if(g.growth[2]<1)return 'Fire a flare by the starglass'
 return 'Frost fern drinks from the tide'
}
function emit(s,f,type,extra){
 s.events.push({type,x:f.x,y:f.y,...extra})
}
export function tend(s,a,f){
 const p=s.p,g=p.plot
 const say=text=>emit(s,a,'message',{player:a.id,text})
 const change=(type,i)=>emit(s,f,'cultivate',{player:a.id,step:type,crop:i})
 if(f.type==='pearl'){
   if(g.cut!==7){
     say('Three petals carved in the shell. '+clippedCount(g)+' of 3 flowers gathered.')
     return
   }
   g.doses.fill(2)
   g.growth.fill(-1)
   g.cut=0;g.flow=false
   change('brew')
   if(!known(p,0))discover(s,a,'pearl')
   else say('Tide tea · Each keeper’s next two flasks restore charge, give haste and chill foes.')
   return
 }
 if(f.type==='mill'){
   if(complete(g)){say('The pump rests. Bring the flowers to the shell.');return}
   if(g.flow){say('The pump runs until the last bed blooms.');return}
   g.flow=true;change('water')
   say('Cold water stirs the seeds. A breeze and a flare speed the bloom.')
   return
 }
 const i=beds.findIndex(b=>b.id===f.id)
 if(i<0)return
 if(clipped(g,i)){say('The roots need a rest. Steep all three flowers in the shell.');return}
 if(g.growth[i]<0){
   g.growth[i]=0
   change('plant',i)
   if(g.flow)say(tips[i])
   return
 }
 if(g.growth[i]===1){
   g.cut|=1<<i
   p.herbs++
   change('cut',i)
   say(beds[i].name+' · '+clippedCount(g)+' of 3 · +1 tidewort')
   return
 }
 say(g.flow?tips[i]:'The earth is dry. Start the pump at the east shore.')
}
export function water(s,dt,team){
 const g=s.p.plot
 g.elapsed=(g.elapsed+dt)%5
 for(let i=0;i<3;i++){
   const f=beds[i],n=g.growth[i]
   if(n<0||n>=1)continue
   const help=i!==1&&team.some(a=>!a.boat&&!a.down&&D(a,f)<55&&(i===0?a.dash>0:a.cast>flareTime-.15))
   // A breeze or a bit of light opens a leafing plant straight away.
   // The patient route also works if nobody is on this island.
   g.growth[i]=help?1:Math.min(1,n+dt/(i===1?6:16))
   if(g.growth[i]===1&&team.some(a=>D(a,f)<255)){
     emit(s,f,'cultivate',{step:'bloom',crop:i})
   }
 }
 if(complete(g))g.flow=false
}
