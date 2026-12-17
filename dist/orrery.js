// Three geared dials. A gear pulls its right-hand neighbour through
// one tooth backwards. The last drum drives only the sighting lens.
import {dial,drums,rng,D} from './world.js'
import {known,discover} from './tokens.js'

export const bearings=['north','east','south','west']
const index=f=>drums.findIndex(b=>b.id===f.id)
function design(round){
 if(!round)return {face:[2,3,1],gold:[0,0,0]}
 const pick=rng((round*19381)^0x771919)
 const gold=drums.map(()=>Math.floor(pick()*4))
 const face=gold.map(n=>(n+1+Math.floor(pick()*3))%4)
 return {face,gold}
}
// Compute the lower bound in physical turns. Once the leftmost drum is
// correct, any further revolution costs four and leaves its neighbour
// unchanged. This holds for the next pair as well.
export function remaining(sky){
 let previous=0
 return sky.face.map((n,i)=>previous=(sky.gold[i]+previous+4-n)%4)
}
const sum=a=>a.reduce((x,y)=>x+y,0)
export const alignedSky=sky=>sky.face.every((v,i)=>v===sky.gold[i])
export function readSky(p,raw){
 const owned=p&&known(p,1)
 const round=owned&&Number.isSafeInteger(raw?.round)&&raw.round>=0&&raw.round<=1e8?raw.round:0
 const sky=design(round)
 const par=sum(remaining(sky))
 if(Array.isArray(raw?.face)&&raw.face.length===3&&raw.face.every(n=>Number.isInteger(n)&&n>=0&&n<4)){
   sky.face=[...raw.face]
 }else if(owned)sky.face=[...sky.gold]
 if(!owned&&alignedSky(sky))sky.face=design(0).face
 const used=Number.isSafeInteger(raw?.turns)&&raw.turns>=0&&raw.turns<=1e8?raw.turns:0
 const wind=owned&&Number.isFinite(raw?.wind)&&raw.wind>0&&raw.wind<=120?raw.wind:0
 return {...sky,round,turns:used,par,wind}
}
export function skyStatus(p){
 const sky=p.sky
 return {complete:alignedSky(sky),turns:sky.turns,par:sky.par,readings:sky.round+Number(alignedSky(sky)),tailwind:Math.ceil(sky.wind),
   hub:{x:dial.x,y:dial.y},dials:drums.map(({name,x,y},i)=>({name,x,y,facing:bearings[sky.face[i]],target:bearings[sky.gold[i]]}))}
}
export function skyWay(p){
 const {face,gold}=p.sky
 return drums[face.findIndex((n,i)=>n!==gold[i])]||dial
}
export function skyPrompt(p,f){
 const sky=p.sky
 if(f===dial)return alignedSky(sky)?'Chart a new sky':'Read the orrery'
 const i=index(f)
 return 'Turn '+f.name.toLowerCase()+' · '+bearings[sky.face[i]]
}
export function skyTask(p,a){
 const sky=p.sky
 if(!sky.turns&&alignedSky(sky))return 'The orrery hums'
 if(alignedSky(sky))return (sky.par===sky.turns?'Perfect reading':'Aligned')+' · '+sky.turns+' turns'
 const near=drums.find(f=>D(f,a)<=43)
 if(near){
   const i=index(near)
   return near.name+' · '+(sky.face[i]===sky.gold[i]?'Aligned':'Aim '+bearings[sky.gold[i]])+(i===2?'':' · Moves '+drums[i+1].name.toLowerCase())
 }
 return sky.turns>sky.par+3?'Start with the '+skyWay(p).name.toLowerCase():'Match the gold notches · '+sky.face.filter((v,i)=>v===sky.gold[i]).length+' / 3'
}
export function windSky(s,a,f){
 const p=s.p,sky=p.sky
 const say=text=>s.events.push({type:'message',x:a.x,y:a.y,player:a.id,text})
 const done=alignedSky(sky)
 if(f.type==='dial'){
   if(!done){
     say('Sun pulls moon. Moon pulls star. Align them from left to right.')
     s.sighting=s.t+11
     return
   }
   if(s.t-s.zenith<2)return
   const round=sky.round+1
   p.sky=readSky(p,{...design(round),round,wind:sky.wind})
   s.turns=null
   s.events.push({type:'craft',x:dial.x,y:dial.y})
   say('New reading · Match the notches in '+p.sky.par+' turns for a bonus.')
   return
 }
 const i=index(f)
 if(i<0||done)return
 sky.turns++
 s.turns??={}
 for(const j of i===2?[i]:[i,i+1]){
   const n=sky.face[j],dir=i===j?1:-1
   sky.face[j]=(n+dir+4)%4
   s.turns[j]={time:s.t,dir}
   s.events.push({type:'gear',x:drums[j].x,y:drums[j].y,i:j,good:sky.face[j]===sky.gold[j]})
 }
 if(!alignedSky(sky))return
 s.zenith=s.t
 const first=!known(p,1),perfect=sky.turns===sky.par
 sky.wind=120
 s.events.push({type:'zenith',x:dial.x,y:dial.y,player:a.id})
 if(first)discover(s,a,'dial')
 else{
   p.scrap+=perfect?4:1
   say((perfect?'True reading · +4 brass':'The sky turns · +1 brass')+' · Two minutes of fair wind for everyone.')
 }
}
