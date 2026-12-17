import {crossing,answerLamp} from './captain.js'
import {peal,resonate,stopped,glance} from './resonance.js'
import {castLoose,sever,turnReel,gilded} from './reel.js'
import {inYard,workHammer,temper,smithGoal,forgePrompt,stepPress,nextGrate} from './foundry.js'
import {hammer} from './world.js'
import {fenceCommands,fenceAction,fenceStep,endBout,predictBout,guarded,lessonTask} from './fencing.js'
import {glade,rack} from './world.js'
import {singing,verse,nextVerse,sing,warm,fireAnswer,answerWave,songTip} from './verse.js'
import {cardAction,table,pruneTables} from './cardtable.js'
import {readPlot,plotInteraction,tend,water} from './garden.js'
import {readSky,alignedSky,skyPrompt,windSky} from './orrery.js'
import {shining,crest,cutStep} from './crescent.js'
import {tones,lamp,beginCall,answer,flareNote,listen,inCourt,callTip} from './calling.js'
import {raceCommands,racing,enterCup,raceGoal,raceTask,startLine,cupStep,pass} from './regatta.js'
import {outfit,fabrics} from './loom.js'
import {hasAnchor,found,salvage} from './salvage.js'
import {dropAnchor,anchorStep,caught} from './anchor.js'
import {stormStep,closeStorm,tempestTask,tempestWay,atCrown,wakeStorm} from './tempest.js'
import {watchTask,watchWay,watchPrompt,stargaze,refocus,watchStep} from './watch.js'
import {reefGoal,reefTarget,callPups,reefStep} from './sanctuary.js'
import {equip,known,wears,relics,mend} from './tokens.js'
import {ports,outer,sail,seaTarget,makeWay,interest,sailTask,setCourse} from './sail.js'
import {boathouse} from './world.js'
import {incoming,bounce,covered,hear,hunt,tetherStep,collision} from './packs.js'
import {pins,reachesPin,takeStrain,undertow,brace} from './court.js'
import {pull,updateFerry,inReach,hauling,canHaul} from './ferry.js'
import {softSide,canCounter,counterTime,impactDelay,healTime,flareTime,flareCost,dashTime,chill,reach,halfArc,volley,shotGap,shotRadius,shotLife,shotSpeed,spokes,rushSpeed,rushTime,rushRadius,diveRadius} from './combat.js'
import {prices,improve,repaired,teaOf,unsafe,workCommands} from './works.js'
import {reach as caveReach,litGate,loadMine,interact,gate,caveGoal,caveTarget,aligned,pushDir,direction} from './mine.js'
import {below,ore,pool,lio} from './world.js'
import {land,album} from './fishing.js'
import {companion,mark,trick,updateFox} from './pip.js'
import {D,angle,clamp,islands,features,braziers,move,stride,walkable,region} from './world.js'

export const colors=['#ff735b','#ef93ff','#57ebcc','#ffcb55']
export const names=['Rowan','Briar','Finn','Sol']
export {tones}
export function fresh(){
 return {version:1,sighting:0,best:0,cups:0,cloth:0,dress:[0,0,0,0],relics:0,equipped:{},guards:[0,0,0,0],seals:0,nights:0,squalls:0,pip:0,follows:false,trick:0,time:0,west:false,east:false,tide:0,won:false,lantern:false,depth:0,
  steel:0,lesson:0,works:0,tow:0,tea:{},plot:readPlot(),sky:readSky(),scrap:0,herbs:2,fish:0,records:{},open:[],picked:{},kills:0,
  arms:0,coat:0,glass:0,rune:0,visited:[0],memorial:false,rest:0}
}
export const runeNames=['Ember','Rime','Briar','Anchor']
export const runeOf=(p,id)=>id?p.charms?.[id]??0:p.rune
export const maxHP=p=>100+20*p.coat+(album(p)===4?20:0)
export const maxHeal=p=>3+p.coat
export const party=s=>s.players.filter(Boolean)
export const hungry=s=>party(s).some(b=>b.down||b.hp<maxHP(s.p)||b.vials<maxHeal(s.p)||b.mp<99||repaired(s.p,0)&&b.ward<32)
export function player(id,p,at={x:0,y:26}){
 return {id,x:at.x,y:at.y,kind:'keeper',hp:maxHP(p),vials:maxHeal(p),mp:100,face:Math.PI/2,
  ward:p.guards?.[id]||0,haste:0,flash:0,inv:0,swing:0,delay:0,combo:0,chain:0,dash:0,roll:0,cast:0,drink:0,down:0,walk:0,step:0,move:0,zone:at.zone||0,fish:null,...(at.boat?{boat:true,vx:0,vy:0,boost:0,course:at.course,face:at.face}:{})}
}
export function create(p=fresh()){
 loadMine(p)
 for(let key in p.picked)if(p.picked[key]<p.time)delete p.picked[key]
 const s={p,fox:companion(),players:[player(0,p)],mobs:[],bolts:[],waves:[],surges:[],events:[],west:0,fires:[],east:0,trial:0,t:p.time,seq:1,loss:0}
 for(let [i,spec] of [[1,'chc'],[2,'whc'],[3,'chw'],[4,'wrh'],[5,'hrcw'],[7,'c'],[8,'ch'],[9,'Chh'],[10,'Wcc'],[11,'Hwh'],[12,'Cwr'],[14,'Wch'],[15,'Hrr'],[16,'rwC']]){
   if(i===2&&(p.west||p.watch)||i===4&&p.east||i===12&&p.lesson||i===11&&p.steel)continue
   const [cx,cy]=islands[i]
   for(let j=0;j<spec.length;j++){
     const a=(j+.12)*Math.PI*2/spec.length
     spawn(s,spec[j],cx+Math.cos(a)*75,cy+Math.sin(a)*77,i)
   }
 }
 return s
}
const stats={n:['ray',2670,109,26],f:['moth',90,27,15],c:['crab',112,48,18],h:['hound',78,86,15],w:['wisp',68,57,12],r:['heron',104,78,21],m:['maw',2010,84,36],s:['siren',675,56,16],b:['warden',1890,58,27]}
function spawn(s,k,x,y,zone,group=''){
 const [kind,hp,speed,power]=stats[k.toLowerCase()],elite=k.toUpperCase()===k
 const base=Math.floor(hp*(elite?2.25:1)*(group==='boss'?1+s.p.depth*.23:1))
 const max=base
 if(!walkable(x,y,2,6)){
   seek:for(let r=8;r<=80;r+=8)for(let j=0;j<10;j++){
     const u=x+r*Math.cos(j*.628),v=y+r*Math.sin(j*.628)
     if(walkable(u,v,2,6)){x=u;y=v;break seek}
   }
 }
 const a={id:s.seq++,kind,elite,x,y,zone,homeX:x,homeY:y,base,max,hp:max,speed,power,face:Math.PI/2,state:'idle',timer:.3,
  flash:0,slow:0,move:0,group,turn:0,walk:0,action:'',attack:0,vx:0,vy:0}
 s.mobs.push(a)
 return a
}
export function active(s,m){
 return !(m.zone===5&&s.p.tide<1||(m.zone===6||m.zone===11||m.zone===12)&&s.p.tide<2)
}
export function emit(s,type,a,extra={}){
 s.events.push({type,x:a.x,y:a.y,...extra})
}
function msg(s,a,text){emit(s,'message',a,{text})}
const radius=m=>m.kind==='ray'?29:m.kind==='moth'?(m.morph===2?18:11):m.kind==='maw'?24:m.kind==='warden'?19:m.kind==='siren'?17:m.elite?14:9
export function target(s,a){
 if(a.down)return
 if(a.fence)return
 if(racing(a))return startLine(s.cup,a.id)?{type:'cupStart',name:'Start the race'}:null
 if(a.boat)return seaTarget(a)
 const friend=s.players.find(b=>b&&b.down&&D(a,b)<50)
 if(friend)return {type:'revive',name:'Revive '+names[friend.id],id:friend.id}
 if(a.fish)return {type:'reel',name:'Reel in'}
 if(a.zone===19&&s.watch)return watchPrompt(s,a)||seaTarget(a)
 let closest=null,min=1e5
 for(const f of features){
  if(f.id>=boathouse.id&&f.id<rack.id&&!s.p.won)continue
  if(f.type==='capstan'){
    if(inReach(s,a))return {...f,name:hauling(s)?canHaul(s)?'Haul now!':'Wait for the crest':f.name}
    continue
  }
  if(f.type==='shrine'&&s.storm)continue
  if(f.type==='drum'&&alignedSky(s.p.sky))continue
  if(f.type==='garden'&&!repaired(s.p,2))continue
  if(f.type==='lio'&&(!s.p.won||s.t-s.ceremony<24)||f.id===2&&s.t-s.ceremony<24&&D(a,f)>30)continue
  const d=D(a,f)
  if(d>(caveReach[f.type]||{hammer:66,dome:76,shrine:76,lagoon:69,shed:58,mirror:51,home:76,board:52,garden:62,forge:78,anchor:58,west:65,east:65}[f.type]||43)||d>=min)continue
  if(f.type==='chest'&&s.p.open.includes(f.id)||f.type==='herb'&&s.p.picked[f.id]>s.t)continue
  if(f.type==='west'&&(s.west||s.p.west)||f.type==='east'&&s.p.east||f.type==='anchor'&&s.trial)continue
  if(f.type==='mirror'){
    if(aligned(s.p,f.order))continue
    return {...f,name:'Push light '+direction[pushDir(a,f)]}
  }
  if(f.type==='pool'&&(s.angler||s.p.prism)||f.type==='ore'&&s.p.gems&(1<<ore.indexOf(f)))continue
  if(f.type==='brazier'&&(s.west!==2||s.fires.includes(f.id)))continue
  if(f.type==='brazier')return f
  min=d;closest=f
 }
 if(closest===hammer)return {...hammer,name:forgePrompt(s)}
 if(D(a,table)<Math.min(min,49))return table
 if(closest&&['mill','bed','pearl'].includes(closest.type))return {...closest,name:plotInteraction(s.p,closest)}
 if(closest&&(closest.type==='dial'||closest.type==='drum'))return {...closest,name:skyPrompt(s.p,closest)}
 if(!closest&&D(a,s.fox)<36&&!s.p.follows)return {type:'fox',name:s.p.pip?'Call Pip':'Befriend Pip'}
 return closest||seaTarget(a)
}
export function objective(s,a=s.players[0]){
 if(s.p.tide>=2&&inYard(a))return smithGoal(s,a)
 if(a.fence||D(a,glade)<226&&s.p.tide>=2)return lessonTask(s,a)
 if(racing(a))return raceTask(s,a)
 if(below(a))return caveGoal(s,a)
 if(atCrown(a))return tempestTask(s,a)
 if(!a.boat&&a.zone===19)return watchTask(s)
 if(!a.boat&&a.zone===18)return reefGoal(s,a)
 if(outer(a))return sailTask(s.p,a)
 const p=s.p
 if(s.call&&inCourt(a))return callTip(s,a)+' · '+s.call.index+' / 4'
 const pin=mooring(s)
 if(pin&&s.mobs.some(m=>m.locked&&m.state==='haul'))return 'Edda pulls the '+pin.label+' chain taut'
 if(pin)return reachesPin(a,pin)?'In reach · Strike the '+pin.label+' pin!':'Strike the '+pin.label+' pin or counter Edda'
 if(s.reel&&inCourt(a))return gilded(s.reel,a)?'Cut the chain now!':'Cross between the brass rings'
 if(p.won)return s.trial?'Survive the deep · '+(p.depth+1):!p.lantern?'Meet Lio at the south pier':s.t-s.ceremony<29?'A light for Edda':'Free sail  ·  Cast off west of the pier'
 if(s.trial)return 'Break the Warden’s hold'
 // A keeper in the abbey can still perform the melody while a second
 // keeper fights at the west bell. Each view leads with its local job.
 if(!p.east&&a.x>292&&(s.west||s.east)){
   return s.east?'Play the chimes  ·  '+(s.east-1)+' / 4':'Sound the eastern bell'
 }
 if(!p.west&&a.x< -292&&s.east&&!s.west)return 'Sound the western bell'
 if(s.west===2&&s.fires.length<2)return 'Light both braziers  ·  '+s.fires.length+' / 2'
 if(s.west===3){
   const m=s.mobs.find(m=>m.kind==='siren')
   return m?songTip(s,m,a):'Silence the siren'
 }
 if(s.west)return 'Defend Ember Watch  ·  Wave '+s.west+' / 3'
 if(s.east)return 'Play the chimes  ·  '+(s.east-1)+' / 4'
 if(hauling(s)&&inReach(s,a))return 'Haul at the crest · '+p.tow+' / 3'
 if(p.tide===2)return 'Wake the anchor in the Drowned Court'
 if(p.west)return 'Sound the eastern bell'
 if(p.east)return 'Sound the western bell'
 return 'Ring the two shore bells'
}
export function waypoint(s,a){
 if(s.p.tide>=2&&inYard(a)&&s.p.steel!==7)return nextGrate(s)
 if(D(a,glade)<226&&s.p.tide>=2&&!s.bout)return rack
 if(racing(a))return raceGoal(a)
 if(below(a))return caveTarget(s,a)
 if(atCrown(a))return tempestWay(s,a)
 if(!a.boat&&a.zone===19)return watchWay(s,a)
 if(!a.boat&&a.zone===18)return reefTarget(s,a)
 if(outer(a))return interest(s.p,a)
 if(s.p.won&&s.p.lantern&&!s.trial)return boathouse
 const p=s.p
 if(p.won&&!p.lantern&&!s.trial)return lio
 if(p.tide>=2)return s.call&&inCourt(a)?lamp(s.call):mooring(s)||features[5]
 if(!p.east&&a.x>292)return features[4]
 if(!p.west&&a.x< -292&&!s.west)return features[3]
 if(s.west===2&&s.fires.length<2)return braziers.find(f=>!s.fires.includes(f.id))
 if(p.west||s.east)return features[4]
 if(p.east||s.west)return features[3]
 return features[a.x>0?4:3]
}
// Guard is paid for in fish or flasks. Save the remaining amount per
// keeper whenever it changes, including hits that absorb the last point.
function protect(p,a,n){
 a.ward=n
 p.guards[a.id]=n
}
function restore(s,a){
 a.hp=maxHP(s.p);a.mp=100;a.vials=maxHeal(s.p);a.down=0;a.inv=2
}
// Each linked branch can carry a keeper back to the last pool of light.
// A companion fishing elsewhere stays exactly where they are.
function returnToLight(s,a){
 const mine=litGate(s.p,a)
 const fire=!s.p.west&&!s.west&&s.p.fires?.length&&D(a,features[3])<315&&
   features[s.p.fires[a.id%s.p.fires.length]]
 if(fire){
   a.x=fire.x+(a.id<2?-17:17)
   a.y=fire.y+(s.p.fires.length===1&&a.id%2?-25:25)
   a.zone=2
 }else{
   a.x=mine?[-37,37,-37,37][a.id]:20*a.id
   a.y=mine?(a.id>1?-4328:-4351):28
   a.zone=mine?16:0
 }
 a.dash=0;a.repel=0;a.landing=null
 const vials=a.vials
 restore(s,a)
 if(mine&&s.angler){a.hp=Math.ceil(a.hp*.6);a.vials=vials}
 emit(s,'revive',a,{player:a.id})
 const text=fire?s.p.watch===3?'The fires held. Ring again, then dash through her song.':'The fire held. Ring again to resume the watch.':
  mine?'The lenses drew you back to the open seal.':'Back at the light · Gear, finds and cleared waves kept'
 emit(s,'message',a,{player:a.id,text})
}
function ring(s,a,side){
 const p=s.p
 p[side]=true;p.tide++;s[side]=0;s.ebb=s.t
 for(let b of party(s))restore(s,b)
 emit(s,'bell',a);emit(s,'signal',a,{side})
}
const instruments=features.slice(6,9)
function soundChime(s,f){
  ;(s.ringing??={})[f.tone]=s.t
  emit(s,'crystal'+f.tone,f)
}
function playChime(s,f){
  // A second keeper can hit the same note on the same beat.
  if(s.lastTone===f.tone&&s.t-s.lastPlay<(s.east?.58:.16))return
  s.lastTone=f.tone;s.lastPlay=s.t
  soundChime(s,f)
  if(s.p.east)return
  if(!s.east){msg(s,f,'The bell holds the melody. Ring it first.');return}
  s.beat=4
  if(f.tone===tones[s.east-1]){
    if(++s.east>tones.length)ring(s,f,'east')
  }else{
    s.east=f.tone===tones[0]?2:1
    s.coach=true
    msg(s,f,'Follow the ripple at the next chime.')
  }
}
// Only deliberate attacks can play. Collateral shots and held combos never
// erase the melody. Players can play freely after the abbey is awake.
function attackChime(s,x,reach){
 if(!(s.east||s.p.east)||x.x<665||x.x>1030||x.y< -805||x.y> -555)return false
 if(s.mobs.some(m=>m.zone===4&&m.hp>0&&m.state!=='idle'))return false
 const f=instruments.find(f=>D(f,x)<reach)
 if(!f)return false
 playChime(s,f)
 return true
}
export function action(s,a,cmd){
 const p=s.p
 if(!a||a.down)return
 if(fenceCommands.includes(cmd)){fenceAction(s,a,cmd);return}
 if(a.fence){
   if(cmd==='use')emit(s,'spar',a,{player:a.id})
   return
 }
 if(raceCommands.includes(cmd)){enterCup(s,a,cmd);return}
 if(racing(a)){
   if(cmd==='use')enterCup(s,a,'cupStart')
   return
 }
 if(cmd.startsWith('cards/'))return cardAction(s,a,cmd)
 if(['pet','share','recall','lesson0','lesson1','lesson2'].includes(cmd)){trick(s,cmd,a);return}
 if(cmd==='stargaze'){stargaze(s,a);return}
 if(cmd.startsWith('equip')){
   const index=relics.findIndex(r=>'equip'+r.key===cmd)
   if(index>=0&&known(p,index)){equip(p,a.id,index);emit(s,'craft',a)}
   return
 }
 if(cmd.startsWith('course')){
   const h=ports.find(h=>h.key===cmd)
   if(h)setCourse(s,a,h)
   return
 }
 if(fabrics.includes(cmd)){outfit(s,a,cmd);return}
 if(workCommands.includes(cmd)){improve(s,a,cmd);return}
 if(cmd==='lantern'){
  if(!p.won||D(a,lio)>66||s.t-s.ceremony<29)return
  p.lantern=true;s.ceremony=s.t;s.chord=0
  emit(s,'ferry',lio)
  return
 }
 if(cmd==='home'||cmd==='pier'&&p.won){
  if(unsafe(s,a)){msg(s,a,'Too dangerous to travel');return}
  a.x=cmd==='pier'?[10,65,-27,90][a.id]:a.id*21
  a.y=cmd==='pier'?[248,241,233,251][a.id]:26
  a.zone=0;a.dash=0;a.landing=null;a.fish=null;a.boat=false;a.boost=0;a.course=null;restore(s,a)
  if(cmd==='pier')a.face=angle(a,lio)
  else emit(s,'heal',a)
  return
 }
 if(cmd==='cycle'){
   const next=(runeOf(p,a.id)+1)%(hasAnchor(p)?4:3)
   if(!a.id)p.rune=next
   else (p.charms??={})[a.id]=next
   emit(s,'craft',a);return
 }
 if(cmd==='aid'&&p.herbs>0&&a.vials<maxHeal(p)){
  p.herbs--;a.vials++;emit(s,'craft',a);return
 }
 if(cmd==='meal'&&p.fish>0&&hungry(s)){p.fish--
  for(let b of party(s)){
   restore(s,b)
   if(repaired(p,0))protect(p,b,32)
  }
  emit(s,'heal',a);return}
 if(cmd!=='use'){
  let cost=prices[p[cmd]]
  if(['arms','coat','glass'].includes(cmd)&&p[cmd]<3&&p.scrap>=cost&&D(a,features[1])<85){
   p.scrap-=cost;p[cmd]++;emit(s,'craft',a)
   if(cmd==='coat')for(let b of party(s)){b.hp+=20;b.vials++}
  }
  return
 }
 const f=target(s,a)
 if(!f)return
 switch(f.type){
 case 'hammer':workHammer(s,a);break
 case 'rack':
   if(guarded(s))msg(s,a,'Clear the practice circle first.')
   else emit(s,'spar',a,{player:a.id})
   break
 case 'shrine':wakeStorm(s,a,spawn);break
 case 'dome':emit(s,'dome',a,{player:a.id});break
 case 'lens':case 'begin':refocus(s,a,f);break
 case 'lagoon':callPups(s,a);break
 case 'bed':case 'mill':case 'pearl':tend(s,a,f);break
 case 'drum':case 'dial':windSky(s,a,f);break
 case 'shed':case 'castoff':case 'land':
   if(unsafe(s,a))msg(s,a,'Shake off your pursuers first.')
   else makeWay(s,a,f)
   break
 case 'shaft':case 'exitShaft':case 'mirror':case 'ore':case 'pool':
   interact(s,a,f,spawn);break
 case 'revive':{
   const b=s.players[f.id]
   b.down=0;b.hp=maxHP(p)*.6;b.inv=2;emit(s,'revive',b);break
 }
 case 'fox':trick(s,p.pip?'recall':'meet',a);break
 case 'home':
   restore(s,a);emit(s,'heal',a);msg(s,a,p.won?'All hands home. The light still burns.':'Lightkeeper’s rest  ·  Health & flasks restored');break
 case 'pier':
   a.face=Math.PI/4;a.fish={time:0,wait:1.5+Math.random()*2.8,spot:f.id};emit(s,'fish',a,{player:a.id});break
 case 'reel':{
   const t=a.fish.time-a.fish.wait
   if(t>=0&&t<1.3){
    const catchInfo=land(p,a.fish.spot,t)
    if(catchInfo.complete)for(let b of party(s))if(!b.down)b.hp+=20
    emit(s,'catch',a,{...catchInfo,player:a.id})
    emit(s,'pick',a)
   }else msg(s,a,'Too soon. Wait for the splash!')
   a.fish=null;break
 }
 case 'chest':
   salvage(s,a,f);break
 case 'herb':
   p.herbs++;p.picked[f.id]=s.t+150;emit(s,'pick',a);msg(s,a,'Tidewort  ·  Brew a flask in your pack');break
 case 'capstan':pull(s,a);break
 case 'lio':emit(s,'lio',lio,{player:a.id});break
 case 'table':case 'board':case 'garden':case 'forge':emit(s,f.type,a,{player:a.id});break
 case 'west':
   if(s.mobs.some(m=>m.zone===2)){msg(s,a,'Clear the creatures around the bell');break}
   s.west=p.watch||1;s.fires=p.fires||[];s.waveTime=1;emit(s,'bell',a)
   msg(s,a,s.west===1?'The bell drew a pack from the water. Hold the watch!':s.west===2?'Finish lighting the braziers. Hold the watch!':'The siren returns. Dash through her waves!')
   break
 case 'brazier':
   s.fires.push(f.id);p.fires=s.fires.slice();emit(s,'cast',f)
   for(const m of s.mobs)if(m.group==='west'&&D(m,f)<124){damage(s,m,64,angle(f,m),190)}
   for(const b of party(s))if(!b.down&&D(b,f)<180){
     b.hp=Math.min(maxHP(p),b.hp+18)
     emit(s,'heal',b)
   }
   emit(s,'bell',f)
   msg(s,f,'Fire heals the crew and shields you from bolts.')
   break
 case 'east':
   emit(s,'bell',a);s.east=1;s.song=s.t;s.beat=0
   msg(s,a,'Echo the bell. Use the pipes up close or aim flares at them.');break
 case 'crystal':playChime(s,f);break
 case 'stone':
   p.memorial=true;msg(s,a,'Edda Vale, first captain · “Two short whistles and I’ll find you.”');break
 case 'anchor':
   s.trial=1;s.lifeline=p.tow===3&&!p.won;spawn(s,'b',0,-1380,6,'boss');emit(s,'thunder',a);msg(s,a,'The chain pulls tight. Edda still holds on.');break
 }
}
// The ferry chain can be cut at the pin, or sent back through Edda's
// gauntlets with a timed counter. Keeper damage alone cannot bypass it.
export function mooring(s){
 if(!s.trial)return null
 const m=s.mobs.find(m=>m.kind==='warden')
 return m?.locked?pins[m.freed||0]:null
}
function release(s,m,at){
 if(!m.locked)return
 emit(s,'snap',at)
 m.locked=false;m.freed=(m.freed||0)+1
 setState(m,'stun',at===m?1.45:2.14)
 m.turn=2
 m.nextBlow=0
 if(m.freed===1){
   castLoose(s,m)
   msg(s,at,s.reel?'Loose chain! Dash through or cut it on gold.':'The first chain gives. Edda staggers.')
 }
 else{
   beginCall(s,m)
   msg(s,m,'Two whistles. Lio’s calling her home.')
 }
}
function calmCourt(s){
 s.trial=0;s.sweeps=[];s.call=null;s.reel=null
 const away=b=>D(b,features[5])>410
 s.surges=s.surges.filter(away);s.waves=s.waves.filter(away)
 for(const b of s.bolts)if(!b.side&&!away(b))b.time=0
}
function damage(s,m,n,dir,k=50){
 if(m.hp<=0)return
 if(singing(m)){
   n=Math.max(1,Math.floor(n*.16))
   if(!m.deflect||s.t-m.deflect>.47){m.deflect=s.t;emit(s,'block',m)}
 }
 if(m.kind==='ray'){
   if(m.charged||m.state==='fall'){
     if(!m.deflect||s.t-m.deflect>.25){m.deflect=s.t;emit(s,'block',m)}
     return
   }
   if(m.state==='stun')n=Math.ceil(n*1.15)
   if(m.bits!==7){
     const two=(m.bits&(m.bits-1))!==0
     n=Math.min(n,Math.max(0,m.hp-Math.floor(m.max*(two?.36:.68))))
     if(!n){emit(s,'block',m);return}
   }
 }
 if(m.kind==='maw'){
   if(m.state==='submerge')return
   if(!softSide(m,dir)){
     if(!m.blocked||s.t-m.blocked>.26){m.blocked=s.t;emit(s,'block',m)}
     return
   }
   if(m.state==='stun')n=Math.round(n*1.28)
 }
 if(m.kind==='warden'){
   if(m.state==='submerge'||m.locked||m.state==='listen')return
   if(m.state==='wind'||m.state==='rush')n=Math.ceil(n*.56)
   if(m.state==='stun')n=Math.ceil(n*1.24)
 }
 if(m.guardedBy){
   n=Math.ceil(n*.31)
   if(!m.deflect||s.t-m.deflect>.35){
     m.deflect=s.t
     emit(s,'block',m)
   }
 }
 if((k===65||k===190||k===110)&&stopped(m,dir)){
   glance(s,m,emit)
   n=Math.ceil(n*(k===110?.12:k===190?.29:.17))
   k=0
 }
 const before=m.hp
 m.hp-=n;m.flash=.12
 if(m.hp>0&&nextVerse(m))verse(s,m)
 if(m.kind==='warden'&&m.freed!==2){
   const threshold=Math.floor(m.max*(m.freed?.31:.68))
   if(m.hp<=threshold){
    m.hp=threshold
    const pin=pins[m.freed||0]
    emit(s,'lock',pin)
    msg(s,m,'Strike the pin, or pause your swings and counter on gold.')
    takeStrain(s,m,pin)
   }
 }
 if(m.kind!=='ray'&&m.kind!=='warden'&&m.kind!=='siren'&&m.kind!=='maw'){
   m.vx=Math.cos(dir)*k;m.vy=Math.sin(dir)*k
 }
 if(m.hp>0||m.kind!=='warden')emit(s,m.hp<=0?'kill':'hit',m,{n:Math.round(before-Math.max(0,m.hp)),target:m.id,dir,high:m.kind==='maw'||undefined})
 if(m.hp>0)return
 const p=s.p
 if(m.kind!=='warden')p.kills++
 if(!s.taughtCut&&!p.won&&(m.zone===1||m.zone===3)&&!s.mobs.some(b=>b.hp>0&&b.zone===m.zone)){
   s.taughtCut=true
   msg(s,m,'After two swings, pause. Strike on the blue glint to send a wave.')
 }
 p.scrap+=m.kind==='moth'?Number(m.morph===2):m.elite?4:1
 if(m.kind==='maw'){
   s.bolts=s.bolts.filter(b=>!below(b)||b.side);s.waves=s.waves.filter(b=>!below(b));s.surges=s.surges.filter(b=>!below(b))
   p.prism=true;p.scrap+=8;s.angler=false
   emit(s,'prism',m)
   for(let b of party(s))if(below(b))restore(s,b)
 }
 if(m.kind==='ray'){
   closeStorm(s,party(s).find(atCrown)||m)
   for(let b of party(s))if(atCrown(b))restore(s,b)
 }
 if(m.kind==='warden'){
  calmCourt(s)
  p.depth++;p.scrap+=6
  const first=!p.won;p.won=true
  if(first&&s.bout)endBout(s,s.players[s.bout.ids[0]])
  emit(s,'win',m,{first})
  for(const b of party(s)){restore(s,b);if(first)b.inv=6}
 }
}
function hurt(s,a,n){
 if(a.down||a.fence)return
 if(a.inv>0){
   if(a.dash>0&&!a.perfect){
     a.perfect=true;a.roll=.15;a.mp=Math.min(100,a.mp+25);a.empower=2
     emit(s,'perfect',a,{player:a.id});mend(s,a,maxHP(s.p))
     if(wears(s.p,a.id,'shrine')){
       for(const m of s.mobs)if(m.hp>0&&active(s,m)&&D(a,m)<158){
         damage(s,m,48,angle(a,m),45)
         emit(s,'lightning',m)
       }
     }
   }
   return
 }
 if(a.ward){
   const absorbed=Math.min(n,a.ward)
   protect(s.p,a,a.ward-absorbed);n-=absorbed
   if(!n){a.inv=.62;emit(s,'block',a);return}
 }
 a.hp=Math.max(0,a.hp-n);a.flash=.22;a.inv=.62;a.fish=null
 if(!a.hp){a.down=12;emit(s,'down',a,{player:a.id})}
 else emit(s,'hurt',a,{n,player:a.id})
}
const unit=(x,y)=>{
 const len=Math.hypot(x,y)||1
 return [x/len,y/len]
}
const decay=(a,keys,dt)=>{for(const key of keys)if(a[key]>0)a[key]=Math.max(0,a[key]-dt)}
function nearest(s,a,range){
 let best=null,d=range
 for(const m of s.mobs){
  if(m.hp<=0||!active(s,m)||m.state==='listen')continue
  const l=D(m,a)-radius(m)
  if(l<d){best=m;d=l}
 }
 return best
}
function fire(s,a,dir,speed,n,side){
 s.bolts.push({x:a.x,y:a.y,vx:Math.cos(dir)*speed,vy:Math.sin(dir)*speed,n,side,...(side?{rune:runeOf(s.p,a.id),source:a.id}:{}),time:shotLife})
}
// Elemental reactions depend on the charm at the instant the bolt was
// launched. Changing gear during flight cannot rewrite an existing attack.
function thaw(s,m,source){
 if(!m.slow||m.hp<=0||m.locked||m.state==='submerge')return 0
 m.slow=0
 emit(s,'thaw',m,{high:m.kind==='maw'})
 const ally=s.players[m.chiller]
 if(ally&&source!==ally.id&&!ally.down)ally.mp=Math.min(100,ally.mp+6)
 return 24
}
function strike(s,a){
 const p=s.p,heavy=a.combo===3
 emit(s,'swing',a,{face:a.face,heavy,reverse:a.combo===2,wave:a.crescent,owner:a.id})
 if(a.crescent)crest(s,a)
 a.empower=0
 if(s.preview)return
 if(heavy&&wears(p,a.id,'dome')){
   for(const offset of [-.42,0,.42])fire(s,a,a.face+offset,220,17,true)
   emit(s,'cast',a)
 }
 if(a.precise)attackChime(s,a,46)
 if(s.reel&&sever(s,a,emit))mend(s,a,maxHP(p))
 const pin=mooring(s)
 if(pin&&reachesPin(a,pin,heavy)){
   const warden=s.mobs.find(m=>m.kind==='warden')
   if(warden.state!=='haul')release(s,warden,pin)
 }
 for(const m of s.mobs){
  if(!active(s,m)||m.hp<=0||m.state==='submerge')continue
  const d=D(a,m),dir=angle(a,m)
  if(d>radius(m)+(heavy?47:38)||m.state!=='listen'&&!heavy&&d>15&&Math.cos(dir-a.face)<.08)continue
  if(m.state==='listen'){
    if(answer(s,a,m))mend(s,a,maxHP(s.p))
    continue
  }
  const guard=stopped(m,dir)
  const parry=a.precise&&(!m.locked||a.poised)&&m.state==='wind'&&m.timer<counterTime&&canCounter(m)
  if(m.locked&&!parry){
    if(m.state==='wind'&&m.action==='sweep'){
      a.repel=.2;a.away=angle(m,a)
      emit(s,'block',a)
    }
    continue
  }
  if(parry){
   if(m.locked)release(s,m,m)
   mend(s,a,maxHP(s.p))
   emit(s,'parry',m,{player:a.id});a.mp=Math.min(100,a.mp+26);a.inv=.25
   if(m.state==='listen')continue
   a.empower=2
   peal(s,a,m.x,m.y,m.id)
   setState(m,'stun',m.kind==='warden'?1.7:m.kind==='maw'?2.75:1.35)
  }
  const raw=15+5*p.arms+(heavy?16:0)
  damage(s,m,Math.ceil(raw*(parry?2.5:1)),dir,heavy?190:65)
  if(!parry&&guard)continue
  if(heavy)mark(s,a,m)
  a.mp=Math.min(100,a.mp+4)
  if(runeOf(p,a.id)===2&&!m.locked&&m.state!=='submerge'){
    a.hp=Math.min(maxHP(p),a.hp+1)
    if(heavy){
      for(const b of party(s))if(b!==a&&!b.down&&D(a,b)<120&&b.hp<maxHP(p)){
        b.hp=Math.min(maxHP(p),b.hp+4);emit(s,'heal',b)
      }
    }
  }
 }
 for(const b of s.bolts){
  if(b.side||D(a,b)>42||(b.x-a.x)*b.vx+(b.y-a.y)*b.vy>0)continue
  if(!a.precise){
    if(heavy){b.time=0;emit(s,'block',b);break}
    continue
  }
  b.side=true;b.rune=runeOf(p,a.id);b.source=a.id;b.vx=Math.cos(a.face)*232;b.vy=Math.sin(a.face)*232;b.n=45;b.time=1
  a.empower=2;peal(s,a,b.x,b.y,null);emit(s,'parry',b,{player:a.id});mend(s,a,maxHP(s.p));break
 }
}
// Local prediction can push the guest, but must never move another actor.
function separate(s,team,onFoot,dt,only){
 const p=s.p
 // Give solid creatures a footprint. A rolling keeper can pass through,
 // then settle into melee reach without being buried under a large sprite.
 for(const m of s.mobs){
   if(m.hp<=0||m.kind==='ray'&&m.state!=='stun'||m.kind==='moth'||m.state==='submerge'||m.state==='haul'||m.state==='dive'||m.state==='rush'||m.state==='idle')continue
   for(const a of onFoot){
     if(only&&a!==only)continue
     if(a.down||a.dash||Math.abs(a.x-m.x)>40)continue
     // A firm shoulder keeps a running keeper at sword's length even
     // against the Angler's pull. The dash still passes right through.
     const heavy=m.kind==='maw'||m.kind==='warden'
     const r=radius(m)+(heavy?15:8),d=D(a,m)
     if(d>=r)continue
     const t=angle(m,a),push=Math.min((heavy?280:125)*dt,r-d)
     const fraction=m.kind==='ray'||singing(m)?1:m.kind==='warden'||m.kind==='maw'||m.kind==='siren'?.96:.48
     move(a,Math.cos(t)*push*fraction,Math.sin(t)*push*fraction,s.p.tide)
     if(!only)move(m,-Math.cos(t)*push*(1-fraction),-Math.sin(t)*push*(1-fraction),s.p.tide,6)
   }
 }
 // Let allies roll through each other and squeeze past on bridges. At
 // rest, ease them just far enough apart to read both silhouettes.
 for(let i=0;i<team.length;i++)for(let j=0;j<i;j++){
   const a=team[i],b=team[j]
   if(only&&a!==only&&b!==only)continue
   if(a.fence||b.fence||a.boat||b.boat||a.down||b.down||a.dash||b.dash||Math.abs(a.x-b.x)>22)continue
   const d=D(a,b)
   if(d<22){
     const dir=angle(b,a),push=Math.min(dt*44,(22-d)*.5)
     const dx=Math.cos(dir)*push,dy=Math.sin(dir)*push
     if(!only||only===a)move(a,dx,dy,p.tide)
     if(!only||only===b)move(b,-dx,-dy,p.tide)
   }
 }
}
// Client-side prediction has no authority to modify enemies, inventory,
// discovery or fishing. Use the exact same movement and cooldown code.
export function projectKeeper(s,a,input){
 if(a.fence)return predictBout(s,a,input)
 const projected={...s,p:{...s.p,visited:[]},events:[],bolts:[],preview:true}
 playerStep(projected,a,{...input,use:false,heal:false},1/120)
 gate(projected,a)
 if(!a.boat)separate(projected,party(s),[a],1/120,a)
 return projected.events
}
function playerStep(s,a,i,dt){
 const p=s.p
 decay(a,['flash','inv','roll','delay','cast','drink','chain','empower','intent','haste','settle'],dt)
 if(a.down){
   a.landing=null
   a.down=Math.max(0,a.down-dt)
   if(!a.down)returnToLight(s,a)
   return
 }
 if(i.use)action(s,a,'use')
 if(racing(a)){
   if(s.cup?.phase==='run'&&s.cup.t>=0&&!a.place){
     sail(s,a,i,dt,raceGoal(a))
     if(s.preview)pass(s,a)
   }
   return
 }
 if(a.boat){sail(s,a,i,dt);return}
 if(a.fish){
   const f=a.fish
   if(f.time<f.wait&&f.time+dt>=f.wait)emit(s,'fish',a,{player:a.id})
   f.time+=dt
   if(f.time>f.wait+1.3){a.fish=null;msg(s,a,'It got away…')}
 }
 if(i.heal&&a.vials&&!a.drink&&a.hp<maxHP(p)){
   a.hp=Math.min(maxHP(p),a.hp+52+(p.gems&1?10:0)+(found(p,6)?6:0));a.vials--;a.drink=found(p,2)?.42:healTime;emit(s,'heal',a)
   if(wears(p,a.id,'lagoon')&&!s.preview){
     for(const b of party(s))if(!b.down&&D(b,a)<155){
       protect(p,b,Math.max(20,b.ward))
       if(b!==a)emit(s,'heal',b)
     }
   }
   const brew=p.plot.doses[a.id]>0
   if(brew||repaired(p,2)){
     const tea=teaOf(p,a.id)
     if(brew)p.plot.doses[a.id]--
     if(brew||tea===0)a.mp=100
     if(brew||tea===1)a.haste=8
     if(brew||tea===2){
       for(const m of s.mobs)if(active(s,m)&&D(a,m)<240){m.slow=4;m.chiller=a.id}
       emit(s,'frost',a)
     }
   }
 }
 a.mp=Math.min(100,a.mp+dt*(9+(warm(s,a)?28:0)+3*p.glass+(p.gems&2?3:0)))
 let dx=i.x||0,dy=i.y||0,len=Math.min(1,Math.hypot(dx,dy))
 if(len||i.hit||i.dash||i.flare)a.fish=null
 let dir=Math.atan2(dy,dx)
 const freshHit=i.hit&&!a.holding
 if(freshHit)a.intent=.17
 if(freshHit&&!a.delay&&!a.dash&&s.press&&!s.preview)temper(s,a)
 a.holding=!!i.hit
 if(!i.flare)a.flaring=false
 if(i.dash&&!a.roll){
  a.perfect=false
  a.primed=wears(p,a.id,'dial')
  a.dash=.145;a.inv=.255;a.roll=dashTime(p);a.swing=0;a.delay=0
  a.face=len?dir:i.aim??a.face
  a.dd=a.face;emit(s,'dash',a,{owner:a.id,heading:a.dd})
 }
 if(a.repel){
   if(a.dash)a.repel=0
   else{
     const push=dt*a.repel*2100
     move(a,Math.cos(a.away)*push,Math.sin(a.away)*push,p.tide)
     a.repel=Math.max(0,a.repel-dt)
   }
 }
 if(a.dash>0){
   // Buffer fresh attacks until the first step with both feet down.
   // Keep the aim of a released click. A live stick can still redirect.
   if(freshHit||i.flare&&!a.flaring){
     const q=a.landing??={}
     if(freshHit)q.hit=true
     if(i.flare&&!a.flaring)q.flare=true
     if(i.aim!=null)q.aim=i.aim
   }
   a.dash=Math.max(0,a.dash-dt)
   move(a,Math.cos(a.dd)*dt*392,Math.sin(a.dd)*dt*392,p.tide)
   return
 }
 if(a.landing){
   const q=a.landing
   i={...i,hit:i.hit||q.hit,flare:i.flare||q.flare,aim:i.aim??q.aim}
   a.landing=null
 }
 if(a.swing>0){
   a.swing=Math.max(0,a.swing-dt)
   if(a.swing<=.23-impactDelay&&!a.struck){a.struck=true;strike(s,a)}
 }
 if(!a.swing){
   if(len)a.face=dir
   if(i.aim!=null)a.face=i.aim
 }
 const cost=a.primed&&wears(p,a.id,'dial')?flareCost*.5:flareCost
 if(i.flare&&!a.cast&&a.mp>=cost){
  a.primed=false;a.mp-=cost;a.cast=flareTime
  const m=nearest(s,a,240)
  a.face=i.aim??(m?angle(a,m):a.face)
  fire(s,a,a.face,252,28+8*p.glass,true)
  const hearth=warm(s,a)
  if(hearth)s.bolts[s.bolts.length-1].lit=hearth.id
  if(runeOf(p,a.id)===3)s.bolts[s.bolts.length-1].anchor=true
  if(!a.flaring){
    s.bolts[s.bolts.length-1].tune=true
    if(s.call&&!s.preview)flareNote(s,a)
    if(s.dory&&!s.preview)answerLamp(s,a,protect)
  }
  a.flaring=true
  if(p.prism){
    for(let side of [-1,1])fire(s,a,a.face+side*.32,260,11+3*p.glass,true)
  }
  emit(s,'cast',a,{owner:a.id})
 }
 if(shining(a)&&a.chain+dt>.5&&!a.empower)emit(s,'glint',a,{owner:a.id})
 if(i.hit&&!a.delay){
   a.crescent=!!a.empower||!!a.intent&&shining(a)
   const m=nearest(s,a,a.crescent?168:63)
   a.face=i.aim??(m?angle(a,m):a.face)
   a.poised=!a.settle;a.settle=.53
   a.precise=!!a.intent;a.intent=0
   a.combo=a.chain?a.combo%3+1:1;a.swing=.23;a.delay=a.combo===3?.42:.274;a.chain=.83;a.struck=false
   const pin=mooring(s)
   if(pin&&i.aim==null&&reachesPin(a,pin,a.combo===3))a.face=angle(a,pin)
   if(m&&!m.locked&&D(a,m)>Math.max(30,radius(m)+17)&&D(a,m)<63+radius(m)&&Math.cos(angle(a,m)-a.face)>.5)move(a,Math.cos(a.face)*6,Math.sin(a.face)*6,p.tide)
 }
 const speed=115*(a.swing?.78:1)*(a.haste?1.3:1)
 a.move=len
 if(len){
  a.heading=dir
  let [ux,uy]=unit(dx,dy)
  stride(a,ux*len*dt*speed,uy*len*dt*speed,p.tide)
  a.walk+=dt*len;a.step-=dt
  if(a.step<=0){a.step=.28;emit(s,'step',a,{owner:a.id,heading:dir})}
 }
 const z=region(a.x,a.y)
 if(!p.visited.includes(z))p.visited.push(z)
 a.zone=z
}
function setState(m,state,time){
 m.state=state;m.timer=time;m.total=time
}
function wind(s,m,type,time,dir){
 m.action=type;m.face=dir;setState(m,'wind',time)
 emit(s,'danger',m)
}
function enemyStep(s,m,team,dt){
 const boss=m.kind==='warden',wisp=m.kind==='wisp'
 const angler=m.kind==='maw',siren=m.kind==='siren',pack=!boss&&!siren&&!angler
 const rage=(boss||siren||angler)&&m.hp<m.max*.5
 const speed=m.speed*(m.elite?1.13:1)*(rage?1.35:1)
 m.move=0;m.attack=0
 if(boss&&m.state==='listen'){
   decay(m,['flash'],dt)
   listen(s,m,team,dt,hurt,damage,emit)
   return
 }
 let target=null,d=1e5
 for(const a of team){
  if(a.down)continue
  let dist=D(m,a)
  if(dist<d){d=dist;target=a}
 }
 if(d>350&&m.state==='idle')return
 if(pack&&target&&(d<234||m.state!=='idle')){
   target=covered(s,m,team,target,d)
   d=D(m,target)
 }
 const close=team.filter(a=>Math.abs(a.x-m.x)<400&&D(m,a)<420).length
 const max=Math.round(m.base*(1+Math.max(0,close-1)*(angler?1.02:boss?.82:.66)))
 if(max!==m.max){
   m.hp=Math.ceil(m.hp*max/m.max);m.max=max
 }
 decay(m,['flash','slow'],dt)
 if(!singing(m))dt*=chill(m)
 const drift=(dir,v)=>{
   const b=m.x,c=m.y
   move(m,Math.cos(dir)*v*dt,Math.sin(dir)*v*dt,s.p.tide,6)
   if(Math.hypot(b-m.x,c-m.y)<v*dt*.28){
    const a=dir+(m.id%2?1:-1)*1.18
    move(m,Math.cos(a)*v*dt,Math.sin(a)*v*dt,s.p.tide,6)
   }
   m.move=1;m.walk+=dt
 }
 if(Math.abs(m.vx)+Math.abs(m.vy)>.5){
   move(m,m.vx*dt,m.vy*dt,s.p.tide)
   m.vx*=1-10*dt;m.vy*=1-10*dt
 }
 m.timer-=dt
 const home={x:m.homeX,y:m.homeY}
 if(!target||!m.locked&&(d>310||D(m,home)>(boss?252:272))){
  if(D(m,home)>7){m.face=angle(m,home);drift(m.face,speed)}
  if(d>310)m.hp=Math.min(m.max,m.hp+dt*18)
  setState(m,'idle',.4);return
 }
 const dir=angle(m,target)
 if(singing(m)){sing(s,m,target,drift);return}
 if(angler){
   if(m.state==='submerge'){
     if(m.timer<=0){
       m.x=m.landX;m.y=m.landY;m.face=angle(m,target)
       emit(s,'breaker',m)
       for(const a of team)if(D(m,a)<67)hurt(s,a,28)
       s.waves.push({x:m.x,y:m.y,r:7})
       setState(m,'hunt',.14)
     }
     return
   }
   // Dive away from the hunters and force a new angle of approach.
   if(m.state!=='idle'&&m.hp<m.max*(m.dives?.29:.67)&&(m.dives||0)<2){
     m.dives=(m.dives||0)+1
     m.landX=target.x<0?125:-125
     m.landY=m.dives===1?-4702:-4620
     setState(m,'submerge',1.2)
     emit(s,'fish',m)
     m.turn=0
     return
   }
 }
 if(boss){
   if(m.state==='haul'){
     brace(s,m,dt,target,wind,emit)
     return
   }
   // At the phase break Edda dives, then erupts where a keeper stood.
   if(m.state==='submerge'){
     if(m.timer<=0){
       m.x=m.landX;m.y=m.landY
       for(let b of team)if(D(b,m)<67)hurt(s,b,m.power)
       s.waves.push({x:m.x,y:m.y,r:6})
       setState(m,'rest',.84);emit(s,'thunder',m)
     }
     return
   }
   if(rage&&!m.phase){
     m.phase=2;m.turn=0
     m.landX=target.x;m.landY=target.y
     setState(m,'submerge',1.35)
     msg(s,m,'The seabed heaves. Get clear of the undertow!')
     emit(s,'thunder',m)
     return
   }
 }
 if(m.state==='idle'){
   if(pack?d>275||!hear(s,m,d):d>(m.group?275:175)){
    if(m.timer<0){
     m.face=D(m,home)>46?angle(m,home):m.face+2.1
     m.timer=1.7+(m.id%4)*.34
    }
    if(m.timer<.8)drift(m.face,speed*.4)
    return
   }
   if(pack)m.alert=s.t
   setState(m,'hunt',.2)
 }
 if(m.state==='stun'||m.state==='rest'){
   if(m.state==='rest'&&m.total-m.timer<.24)m.attack=.5+(m.total-m.timer)*2
   if(m.timer<=0)setState(m,'hunt',.12)
   return
 }
 if(pack&&incoming(s,m,d,drift))return
 if(m.state==='weave')return
 if(m.state==='brace'){
   if(m.timer<=0)wind(s,m,'claw',.54,m.face)
   return
 }
 if(m.state==='lure'){
   for(let a of team)if(D(m,a)<195&&D(m,a)>37&&!a.dash&&!a.down){
     const pull=angle(a,m)
     move(a,Math.cos(pull)*dt*84,Math.sin(pull)*dt*84,s.p.tide)
   }
   if(m.timer<=0)wind(s,m,'bite',.67,m.face)
   return
 }
 if(m.state==='dive'){
   let progress=clamp(1-m.timer/m.total,0,1)
   m.x=m.departX+(m.landX-m.departX)*progress
   m.y=m.departY+(m.landY-m.departY)*progress
   m.attack=.32+progress*.35
   if(m.timer<=0){
     for(let a of team)if(D(m,a)<diveRadius)hurt(s,a,m.power)
     emit(s,'breaker',m);setState(m,'rest',.82)
   }
   return
 }
 if(m.state==='wind'){
  m.attack=.05+.32*(1-m.timer/m.total)
  if(m.timer>0)return
  if(m.action==='dive'){
    m.departX=m.x;m.departY=m.y;setState(m,'dive',.19);return
  }
  if(m.action==='charge'){
   setState(m,'rush',rushTime(m));return
  }
  if(m.action==='breakers'){
   for(let b of team)if(D(b,m)<260){
     for(let j=-1;j<=1;j++){
       const x=b.x+Math.cos(m.face)*j*66,y=b.y+Math.sin(m.face)*j*66
       s.surges.push({x,y,r:38,time:.76+Math.abs(j)*.34,total:.76+Math.abs(j)*.34})
     }
   }
   emit(s,'shot',m)
  }else if(m.action==='shoot'){
   const spread=volley(m)
   for(let i=-spread;i<=spread;i++)fire(s,m,m.face+i*shotGap,shotSpeed(m),m.power,false)
   emit(s,'shot',m)
  }else if(m.action==='tide'){
   s.waves.push({x:m.x,y:m.y,r:0})
   for(let j=0;j<spokes(m);j++)fire(s,m,m.face+2*Math.PI*j/spokes(m),96,12,false)
   emit(s,'thunder',m)
  }else{
   const range=reach(m)
   let landed=false
   for(const a of team)if(!a.down&&D(a,m)<=range&&(boss||Math.cos(angle(m,a)-m.face)>Math.cos(halfArc(m)))){
     if(!a.inv&&!a.dash)landed=true
     hurt(s,a,m.power)
   }
   emit(s,'swing',m,{heavy:boss||angler,face:m.face,enemy:true})
   if(angler&&!landed){
     setState(m,'stun',2.5);emit(s,'breaker',m)
     return
   }
  }
  setState(m,'rest',boss?(rage?.54:.83):wisp?1:.78)
  return
 }
 if(m.state==='rush'){
   const x=m.x,y=m.y
   m.attack=.56;drift(m.face,rushSpeed(m))
   const forward=(m.x-x)*Math.cos(m.face)+(m.y-y)*Math.sin(m.face)
   if(m.kind==='hound'&&collision(s,m,damage,forward<dt*rushSpeed(m)*.48))return
   for(const a of team)if(D(a,m)<rushRadius(m))hurt(s,a,m.power)
   if(m.timer<=0)setState(m,'rest',boss?.73:.85)
   return
 }
 m.face=dir
 const sign=m.id%2?1:-1
 if(angler){
   if(m.timer<0&&d<200){
     m.turn++
     if(m.turn%4===1){
       setState(m,'lure',1.02);emit(s,'danger',m)
     }else if(m.turn%4===2)wind(s,m,'tide',.86,dir)
     else if(m.turn%4===3&&rage)wind(s,m,'breakers',.48,dir)
     else if(d>60)wind(s,m,'charge',.51,dir)
     else wind(s,m,'bite',.6,dir)
   }else drift(dir,speed)
 }else if(siren){
  if(m.timer<0&&d<234){
   m.turn++
   wind(s,m,m.turn%3===0?'tide':m.turn%3===2?'breakers':'shoot',rage?.65:.85,dir)
  }else if(D(m,features[3])>176)drift(angle(m,features[3]),speed)
  else drift(dir+(d>166?.82:d<102?2.28:1.5)*sign,speed)
 }else if(boss){
  if(m.locked){brace(s,m,dt,target,wind,emit);return}
  if(m.timer<=0&&d<172){
   m.turn++
   if(m.turn%4===0||rage&&m.turn%4===1)wind(s,m,'breakers',.47,dir)
   else if(m.turn%4===3)wind(s,m,'tide',rage?.69:.97,dir)
   else if(d>74)wind(s,m,'charge',.71,dir)
   else wind(s,m,'sweep',rage?.55:.8,dir)
  }else drift(dir,speed)
 }else if(hunt(s,m,target,drift,wind,speed))return
 // Maintain space between members of the pack.
 for(const o of s.mobs){
   if(o===m||Math.abs(o.x-m.x)>60||o.hp<=0)continue
   const l=D(m,o),overlap=radius(m)+radius(o)+(pack?26:4)-l
   if(overlap>0&&l>.1)move(m,(m.x-o.x)/l*overlap*dt*6,(m.y-o.y)/l*overlap*dt*6,s.p.tide)
 }
}
function projectiles(s,team,dt){
 for(const b of s.bolts){
   if(b.time<=0)continue
   b.x+=dt*b.vx;b.y+=dt*b.vy;b.time-=dt
   if(b.side){
    if(b.tune&&attackChime(s,b,21)){b.time=0;continue}
    for(const m of s.mobs){
     if(!active(s,m)||m.hp<=0||m.state==='submerge'||D(b,m)>radius(m)+6)continue
     if(m.state==='listen'){b.time=0;break}
     if(bounce(s,m,b))break
     if(b.lit&&singing(m))fireAnswer(s,m,b.lit,damage)
     if(b.anchor)dropAnchor(s,b)
     emit(s,'burst',b)
     for(const n of s.mobs)if(active(s,n)&&D(b,n)<(b.rune===0?55:31)){
      const bonus=b.rune===0?thaw(s,n,b.source):0
      damage(s,n,b.n+(s.p.west?10:0)+bonus,n===m?Math.atan2(b.vy,b.vx):angle(b,n),b.returned?175:110)
      if(b.rune===1&&!stopped(n,n===m?Math.atan2(b.vy,b.vx):angle(b,n))){n.slow=2.8;n.chiller=b.source}
     }
     b.time=0;break
    }
   }else{
    if(caught(s,b)){b.time=0;continue}
    if(s.west>=2&&s.fires.some(id=>D(features[id],b)<53)){
      emit(s,'block',b);b.time=0;continue
    }
    for(const a of team)if(!a.down&&D(a,b)<shotRadius){hurt(s,a,b.n);b.time=0;break}
   }
 }
 s.bolts=s.bolts.filter(b=>b.time>0)
 for(const w of s.waves){
  w.r+=dt*128
  for(const a of team)if(!w.fade&&Math.abs(D(a,w)-w.r)<6){
    hurt(s,a,w.voice?9:17)
    answerWave(s,w,a,damage)
  }
 }
 s.waves=s.waves.filter(w=>!w.fade&&w.r<220)
 for(let v of s.surges){
   v.time-=dt
   if(v.time<=0){
     for(let a of team)if(D(a,v)<v.r)hurt(s,a,22)
     emit(s,'breaker',v)
   }
 }
 s.surges=s.surges.filter(v=>v.time>0)
}
export function tick(s,inputs,dt){
 const p=s.p,team=party(s)
 s.t+=dt;p.time+=dt
 for(const a of team)if(!a.fence){playerStep(s,a,inputs[a.id]||{},dt);gate(s,a)}
 if(s.bout||s.request!=null)fenceStep(s,inputs,dt)
 if(s.cup)cupStep(s,dt)
 if(p.plot.flow)water(s,dt,team)
 if(p.sky.wind)p.sky.wind=Math.max(0,p.sky.wind-dt)
 if(s.tables?.length)pruneTables(s)
 const onFoot=team.some(a=>a.boat||a.fence)?team.filter(a=>!a.boat&&!a.fence):team
 if(p.tide===2)stepPress(s,onFoot,dt,hurt,damage)
 if(s.watch)watchStep(s,dt,spawn,damage,fire)
 if(s.storm){
   const m=s.mobs.find(m=>m.kind==='ray'&&m.hp>0)
   if(m)stormStep(s,m,dt,fire,hurt)
 }
 for(const m of s.mobs)if(m.hp>0&&m.kind!=='ray'&&m.kind!=='moth'&&active(s,m))enemyStep(s,m,onFoot,dt)
 separate(s,team,onFoot,dt)
 anchorStep(s,dt,active)
 resonate(s,dt,active,damage)
 cutStep(s,dt,active,radius,damage,emit)
 projectiles(s,onFoot,dt)
 undertow(s,team,dt,hurt,emit)
 if(s.reel)turnReel(s,team,dt,hurt,emit)
 if(p.won)reefStep(s,team,dt)
 updateFox(s,team,dt,damage,maxHP(p))
 tetherStep(s,onFoot,damage)
 s.mobs=s.mobs.filter(m=>m.hp>0)
 if(s.chord<12&&s.t-s.ceremony>1.72+s.chord*1.33){
   emit(s,'crystal'+tones[s.chord++%4],lio)
 }
 if(s.east&&s.beat<tones.length&&s.t-s.song>.52+s.beat*.68){
   const tone=tones[s.beat++]
   soundChime(s,features[5+tone])
 }
 if(s.west){
   if(!team.some(a=>!a.down&&D(a,features[3])<310)){
     s.waves=s.waves.filter(w=>!w.voice)
     s.west=0;s.mobs=s.mobs.filter(m=>m.group!=='west')
     for(const key of ['waves','surges','bolts'])s[key]=s[key].filter(v=>D(v,features[3])>306)
     if(p.fires?.length)for(const a of team)if(a.down&&D(a,features[3])<315)a.down=Math.min(a.down,2.2)
     msg(s,features[3],'The bell fell silent. Ring it to try again.')
   }else if(s.waveTime>0){
     if((s.waveTime-=dt)<=0){
       if(s.west===1){
         spawn(s,'h',-977,-800,2,'west')
         spawn(s,'h',-718,-710,2,'west')
         spawn(s,'C',-912,-668,2,'west')
       }else if(s.west===2){
         spawn(s,'r',-871,-648,2,'west')
         spawn(s,'w',-965,-796,2,'west')
         spawn(s,'w',-727,-788,2,'west')
       }else spawn(s,'s',-870,-690,2,'west')
     }
   }else if(!s.mobs.some(m=>m.group==='west')){
     if(s.west===1){
       s.west=p.watch=2;s.waveTime=1.4
       msg(s,features[3],'Relight the two iron bowls. Fire burns nearby creatures.')
     }else if(s.west===2&&s.fires.length===2){
       s.west=p.watch=3;s.waveTime=1.5;emit(s,'thunder',features[3])
       msg(s,features[3],'A siren is drowning out the bell. Dash through her waves!')
     }else if(s.west===3){
       s.waves=s.waves.filter(w=>!w.voice)
       ring(s,features[3],'west')
     }
   }
 }
 if(s.angler&&!team.some(a=>!a.down&&D(a,pool)<392)){
   s.angler=false;s.mobs=s.mobs.filter(m=>m.group!=='angler')
   for(const key of ['surges','waves','bolts'])s[key]=s[key].filter(v=>D(v,pool)>395)
   for(const a of team)if(a.down&&litGate(s.p,a))a.down=Math.min(2.2,a.down)
 }
 updateFerry(s,team,maxHP)
 crossing(s,team,dt)
 if(s.trial&&!team.some(a=>!a.down&&D(a,features[5])<380)){
   calmCourt(s)
   s.mobs=s.mobs.filter(m=>m.group!=='boss')
 }
 if(team.every(a=>a.down)){
   s.loss+=dt
   if(s.loss>2.1){
     for(const a of team)returnToLight(s,a)
     s.loss=0;s.bolts=[];s.waves=[];s.surges=[]
   }
 }else s.loss=0
}
