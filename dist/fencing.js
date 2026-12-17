// Wooden practice swords. Both players declare an intention before
// either strike lands. No seat or network message wins a same-tick tie.
import {D,angle,rack,glade} from './world.js'
const {sin,cos,atan2,max,min,hypot}=Math
const ready=1.25,limit=12
export const fenceCommands=['sparOffer','sparAccept','sparStop','sparEdda','sparCaptain']
export const guarded=s=>s.mobs.some(m=>m.zone===12&&m.hp>0)
export const fighter=(s,id)=>id===4?s.bout?.ai:s.players[id]
export const rival=(s,a)=>fighter(s,s.bout.ids.find(id=>id!==a.id))
export const gold=f=>f.left>0&&f.left<=.2
export const reach=f=>f.long?50+min(.15,f.left)*380:54
export const cone=f=>f.long?.51:1.22
const home=a=>D(a,rack)<64&&!a.boat&&!a.down
const fx=(s,a,type,ext)=>s.events.push({type,x:a.x,y:a.y,...ext})
const say=(s,text)=>fx(s,glade,'message',{text})
const name=id=>id===4?'Edda':['Rowan','Briar','Finn','Sol'][id]
export const tally=b=>name(b.ids[0])+' '+b.score[0]+'  •  '+b.score[1]+' '+name(b.ids[1])
export function lessonTask(s,a){
 const b=s.bout
 if(!b)return guarded(s)?'Clear the practice circle':s.request===a.id?'Waiting for a challenger':s.request!=null?name(s.request)+' offers a duel':'Cross blades under the plum tree'
 if(!a.fence)return tally(b)
 if(b.result)return b.result
 if(b.time<0)return 'First to three · Ready…'
 if(b.ai?.patient&&D(a,glade)>47&&b.time<limit-5)return 'Edda waits · Contest the centre'
 if(b.time>=limit-5)return 'Hold the centre · '+Math.ceil(limit-b.time)
 return a.fence.rest?'Recovering…':gold(rival(s,a).fence)&&!a.fence.left&&threatens(rival(s,a),a,reach(rival(s,a).fence))?'Strike on gold!':'Cut · Thrust · Dash'
}
function reset(s){
 const b=s.bout
 b.result='';b.time=-ready
 for(let i=0;i<2;i++){
   const a=fighter(s,b.ids[i])
   Object.assign(a,{x:glade.x+(i?64:-64),y:glade.y,face:i?Math.PI:0,walk:0,move:0,zone:12,
     swing:0,combo:0,roll:0,dash:0,delay:0,cast:0,inv:1,landing:null,chain:0,intent:0,repel:0,flash:0,holding:false,
     fence:{left:0,rest:0,hold:false,seen:0,dodge:0,think:0,side:b.round%2?1:-1,back:0,serial:0}})
 }
}
export function endBout(s,a){
 if(s.request===a.id)s.request=null
 if(!s.bout?.ids.includes(a.id))return
 for(const id of s.bout.ids){
   const p=s.players[id]
   if(!p)continue
   Object.assign(p,{inv:.5,roll:0,dash:0,flash:0,swing:0,move:0,holding:false})
   delete p.fence
 }
 s.bout=null
}
export function fenceAction(s,a,cmd){
 if(cmd==='sparStop'){
   if(a.fence)say(s,name(a.id)+' offers a salute. The bout ends.')
   endBout(s,a)
   return
 }
 if(s.bout||s.p.tide<2||!home(a)||guarded(s))return
 const opponent=s.players[s.request]
 if(cmd==='sparOffer'){
   if(!opponent&&s.players.some(p=>p&&p!==a)){
     s.request=a.id
     say(s,name(a.id)+' offers a duel. Meet at the swords in East Narrows.')
   }
   return
 }
 let ids,ai
 if(cmd==='sparAccept'){
   if(!opponent||opponent===a||!home(opponent))return
   ids=[opponent.id,a.id]
 }else{
   if(opponent&&opponent!==a||!['sparCaptain','sparEdda'].includes(cmd))return
   ids=[a.id,4]
   ai={kind:'keeper',id:4,captain:cmd==='sparCaptain'}
 }
 s.request=null
 s.bout={ids,ai,score:[0,0],round:1}
 reset(s)
 fx(s,glade,'crystal1')
}
// The captain will bait a cut and sidestep, or time a riposte.
// A practice echo plays a slower game, allowing the same response
// window as the Warden. Select a defence only once per incoming blow.
function lesson(a,b,dt){
 const f=a.fence,e=b.fence,d=D(a,b),v=angle(a,b)
 const hard=a.captain
 f.think-=dt;f.back-=dt
 if(e.left&&f.seen!==e.serial){
   f.seen=e.serial;f.answer=Math.random()
 }
 const bait=f.left&&f.feint&&f.left<.3&&f.left>.2
 if(hard&&bait&&!a.roll&&d<80){
   f.back=.31
   return {dash:true,x:-cos(v),y:-sin(v)}
 }
 if(!f.left&&!f.rest&&!a.dash&&e.left&&e.left<.14&&d<reach(e)+4){
   if(f.answer<(hard?.47:.075))return {hit:true}
   if(f.answer<(hard?.82:.21)&&!a.roll)return {dash:true,x:sin(v)*f.side,y:-cos(v)*f.side}
 }
 if(f.think<=0){
   f.think=.29+Math.random()*.31
   if(Math.random()<.29)f.side*=-1
   f.press=Math.random()
   if(hard&&d<89&&Math.random()<.23)f.back=.21
 }
 // After being countered, take the plum crest. An opponent who
 // passively waits outside sword reach now risks losing on time.
 if(a.patient&&!e.rest&&D(b,glade)>47&&d>42){
   const r=D(a,glade),u=angle(a,glade)
   if(r<2)return {}
   return {x:cos(u),y:sin(u)}
 }
 const inReach=d<43,opening=e.rest>.09
 const forward=f.back>0?-1:inReach?.04:1,side=f.side*(inReach?.73:hard&&!opening?.55:.21)
 const speed=hard?1:.76
 const input={x:speed*(cos(v)*forward-sin(v)*side),y:speed*(sin(v)*forward+cos(v)*side)}
 if(!f.rest&&!f.left&&!a.dash&&(!e.left||e.left>.3||f.answer>.82)){
   if(inReach||d<55&&opening)input.hit=true
   else if(d<99&&(opening||f.press<(hard?.46:.28)))input.flare=true
 }
 return input
}
function slide(a,d,u){
 a.x+=cos(u)*d;a.y+=sin(u)*d
 const r=D(a,glade)
 if(r>105){
   a.x=glade.x+(a.x-glade.x)*105/r
   a.y=glade.y+(a.y-glade.y)*105/r
 }
}
function threatens(a,b,r){
 return D(a,b)<=r&&cos(angle(a,b)-a.face)>=cos(cone(a.fence))
}
function declares(a,b,i){
 const f=a.fence,e=b.fence
 return i.hit&&!f.hold&&!a.dash&&!f.left&&!f.rest&&gold(e)&&threatens(b,a,reach(e))
}
function advance(s,a,b,i,dt){
 const f=a.fence
 const x=i.x||0,y=i.y||0,len=min(1,hypot(x,y))
 f.hold=!!i.hit
 a.inv=1
 for(const key of ['roll','swing','dash'])a[key]=max(0,a[key]-dt)
 f.dodge=max(0,f.dodge-dt);f.rest=max(0,f.rest-dt)
 if(i.dash&&!a.roll&&(!f.left||!gold(f))&&f.rest<=.33){
   a.roll=.92;a.dash=.145;f.dodge=.2
   a.face=len?atan2(y,x):angle(b,a)
   f.left=0;f.rest=0;a.swing=0
   fx(s,a,'dash',{owner:a.id})
 }
 if(a.dash){slide(a,dt*392,a.face);return}
 if(!f.left&&!f.rest){
   a.face=i.aim??angle(a,b)
   if(i.hit||i.flare){
     f.long=!!i.flare&&!i.hit
     f.left=f.full=(f.long?.595:.355)+(a.id===4&&!a.captain?.13:0)
     f.serial++
     if(a.captain)f.feint=Math.random()<.26
     a.swing=0
   }
 }
 a.move=len
 if(len){
   slide(a,dt*len*(f.left?28:f.rest?63:115),atan2(y,x))
   a.walk+=dt*len
 }
 if(!f.left)return
 const before=f.left
 f.left=max(0,f.left-dt)
 if(before>.2&&f.left<=.2)fx(s,a,'glint',{owner:a.id})
 if(f.long&&before<=.15)slide(a,dt*380,a.face)
 if(f.left)return
 f.rest=f.long?.62:.48
 a.swing=.185
 fx(s,a,'swing',{face:a.face,owner:a.id,reverse:f.long})
 return true
}
function point(s,winner,why){
 const b=s.bout
 if(winner==null){
   b.result='Blades meet · Draw'
   fx(s,glade,'block')
 }else{
   const i=b.ids.indexOf(winner.id)
   b.score[i]++
   b.over=b.score[i]===3
   b.result=name(winner.id)+(b.over?' wins!':' · '+why)
   const loser=rival(s,winner)
   loser.flash=.14
   if(why!=='Centre'){
     loser.fence.push=.139
     loser.fence.from=angle(winner,loser)
   }
   winner.swing=.19
   winner.face=angle(winner,loser)
   fx(s,loser,'parry',{player:winner.id,call:why==='Counter'?'RIPOSTE':why==='Centre'?'CENTRE':'TOUCH'})
   if(b.ai?.captain&&loser===b.ai&&why==='Counter')b.ai.patient=true
   winner.fence.rest=loser.fence.rest=0
   if(b.over&&b.ai&&winner!==b.ai){
     b.prize=!s.p.lesson
     s.p.lesson=max(s.p.lesson||0,b.ai.captain?2:1)
   }
 }
 b.wait=b.over?2.05:.98
 for(const id of b.ids){
   const a=fighter(s,id)
   a.move=0;a.dash=0;a.fence.left=0
 }
}
export function predictBout(s,a,input){
 const events=[]
 if(s.bout&&!s.bout.result&&s.bout.time>=0)advance({...s,events},a,rival(s,a),input,1/120)
 return events
}
export function fenceStep(s,inputs,dt){
 const pending=s.players[s.request]
 if(s.request!=null&&(!pending||!home(pending)))s.request=null
 const b=s.bout
 if(!b)return
 const [one,two]=b.ids.map(id=>fighter(s,id))
 for(const a of [one,two])if(inputs[a.id]?.use)fx(s,a,'spar',{player:a.id})
 if(b.result){
   for(const a of [one,two]){
     if(a.fence.push>0){
       slide(a,dt*a.fence.push*1630,a.fence.from)
       a.fence.push-=dt
     }
     a.flash=max(0,a.flash-dt)
     a.swing=max(0,a.swing-dt)
   }
   if((b.wait-=dt)>0)return
   if(b.over){
     say(s,tally(b)+(b.prize?' · Edda’s lesson widens the lights at the Court.':' · '+b.result))
     endBout(s,one)
   }else{b.round++;reset(s)}
   return
 }
 const old=b.time
 b.time+=dt
 if(b.time<0)return
 if(old<0)fx(s,glade,'crystal3')
 const i=inputs[one.id]||{},j=b.ai?lesson(two,one,dt):inputs[two.id]||{}
 if(declares(one,two,i))return point(s,one,'Counter')
 if(declares(two,one,j))return point(s,two,'Counter')
 const cut=advance(s,one,two,i,dt),retort=advance(s,two,one,j,dt)
 const hit=cut&&!two.fence.dodge&&threatens(one,two,one.fence.long?50:54)
 const taken=retort&&!one.fence.dodge&&threatens(two,one,two.fence.long?50:54)
 if(hit||taken)return point(s,hit&&taken?null:hit?one:two,'Touch')
 const distance=D(one,two)
 if(distance<23&&!one.dash&&!two.dash){
   const dir=angle(one,two)
   slide(one,(distance-23)/2,dir);slide(two,(23-distance)/2,dir)
 }
 if(b.time>=limit){
   const gap=D(one,glade)-D(two,glade)
   point(s,Math.abs(gap)<2?null:gap<0?one:two,'Centre')
 }
}
export function boutStatus(s){
 const b=s.bout
 return {lesson:s.p.lesson,offer:s.request??null,rack:{x:rack.x,y:rack.y},active:b?{
    score:b.score,round:b.round,elapsed:b.time,result:b.result,
    fencers:b.ids.map(id=>{
      const a=fighter(s,id),f=a.fence
      return {name:name(id),id,x:a.x,y:a.y,face:a.face,rest:f.rest,roll:a.roll,dodging:!!f.dodge,
        move:f.left?f.long?'thrust':'cut':'',remaining:f.left,reach:f.left?reach(f):0,gold:gold(f)}
    })}:null}
}
