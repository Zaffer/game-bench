import {readCards} from './cardtable.js'
import {readPlot} from './garden.js'
import {readSky} from './orrery.js'
import {available,patterns} from './loom.js'
import {hasAnchor} from './salvage.js'
import {relics,known} from './tokens.js'
import {readBeams} from './mine.js'
import {fresh} from './sim.js'
import {species} from './fishing.js'
import {features,braziers,islands} from './world.js'

// Save only durable things. A reloaded party starts together at the light,
// without projectiles or combat clocks left behind by another session.
const count=(v,limit=1e9,dflt=0)=>Number.isSafeInteger(v)&&v>=0&&v<=limit?v:dflt
const level=(v,dflt)=>Number.isFinite(v)&&v>=0&&v<=1?v:dflt
const owns=(data,id)=>Array.isArray(data)&&data.includes(id)
export function options(raw){
 const o=raw||{}
 return {music:level(o.music,.6),sfx:level(o.sfx,.8),mute:o.mute===true,
  guide:o.guide!==false,split:o.split===true,shake:o.shake!==false,vibration:o.vibration!==false,deadzone:[.1,.16,.23,.3].includes(o.deadzone)?o.deadzone:.16,zoom:[.84,1,1.2].includes(o.zoom)?o.zoom:1}
}
export function restoreProgress(raw){
 if(raw?.version!==1||!Array.isArray(raw.open))return null
 const p=fresh()
 for(const key of ['kills','scrap','herbs','fish','depth'])p[key]=count(raw[key],1e9,p[key])
 for(const key of ['arms','coat','glass','gems'])p[key]=count(raw[key],3)
 for(const key of ['east','west','memorial','prism','won','lantern'])p[key]=raw[key]===true
 p.sighting=count(raw.sighting,2)
 p.lesson=count(raw.lesson,2)
 p.steel=count(raw.steel,7)
 if(p.won){
  p.depth=Math.max(1,p.depth)
  p.relics=count(raw.relics,(1<<relics.length)-1)
  p.nights=count(raw.nights)
  p.squalls=count(raw.squalls)
  p.seals=count(raw.seals,7)
  if(p.relics){
    for(let i=0;i<4;i++){
      const chosen=count(raw.equipped?.[i],relics.length-1)
      p.equipped[i]=known(p,chosen)?chosen:relics.findIndex((r,k)=>known(p,k))
    }
  }
  p.cups=count(raw.cups)
  p.plot=readPlot(raw.plot)
  p.sky=readSky(p,raw.sky)
  if(Number.isFinite(raw.best)&&raw.best>0&&raw.best<=151)p.best=raw.best
  p.cloth=count(raw.cloth,31)&30
  p.east=p.west=true
 }else p.depth=0
 p.tide=Number(p.east)+Number(p.west)
 p.time=Number.isFinite(raw.time)&&raw.time>0&&raw.time<1e10?raw.time:0
 p.pip=count(raw.pip,7)
 if(!(p.pip&1))p.pip=0
 p.trick=count(raw.trick,2)
 if(!(p.pip&(1<<p.trick)))p.trick=0
 p.follows=!!p.pip&&raw.follows===true
 p.works=count(raw.works,7)
 for(let i=0;i<4;i++)p.guards[i]=count(raw.guards?.[i],32)
 p.tow=count(raw.tow,3)
 for(let i=0;i<4;i++)if(count(raw.tea?.[i],2))p.tea[i]=raw.tea[i]
 p.charms={}
 for(const f of features){
  if(f.type==='chest'&&owns(raw.open,f.id))p.open.push(f.id)
  const expiry=raw.picked?.[f.id]
  if(f.type==='herb'&&Number.isFinite(expiry)&&expiry>p.time&&expiry<=p.time+151)p.picked[f.id]=expiry
 }
 const last=hasAnchor(p)?3:2
 p.rune=count(raw.rune,last)
 for(let i=1;i<4;i++)p.charms[i]=count(raw.charms?.[i],last)
 for(let i=1;i<islands.length;i++)if(owns(raw.visited,i))p.visited.push(i)
 for(const fish of species){
  const length=count(raw.records?.[fish.id],fish.high)
  if(length>=fish.low)p.records[fish.id]=length
 }
 p.watch=count(raw.watch,3)
 p.fires=braziers.filter(f=>p.watch===3||p.watch===2&&owns(raw.fires,f.id)).map(f=>f.id)
 p.beams=readBeams(raw)
 if(raw.cards)p.cards=readCards(p,raw.cards)
 if(p.won){
  for(let id=0;id<4;id++){
    const choice=count(raw.dress?.[id],patterns.length-1)
    if(available(p,choice))p.dress[id]=choice
  }
 }
 return p
}
